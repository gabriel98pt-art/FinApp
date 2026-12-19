// Gravar na nativa as operações das faturas (P5d): pagar (total e parcial), apagar um pagamento,
// reabrir, acertar o valor à mão e ajustar o saldo de uma conta de débito.
//
// DESENHO (parecer do advisor): a lista `cfg/faturasPagas/{cartão}/{mês}` grava-se INTEIRA a partir
// do que o ecrã vê, e a app Capacitor lê `Array.isArray(entrada.pagamentos)`, por isso:
//  - pagar, apagar um pagamento e reabrir NUNCA passam pela caixa de saída nem por
//    `gravar`/`gravarComLimite` (o limite de 2 s diria «Guardado» sem ter chegado ao servidor; um
//    pacote reenviado tarde apagaria um pagamento feito noutro aparelho). Cada um é UMA escrita
//    direta, só com rede (`exigirRede`, que pode esperar até 5,5 s);
//  - SÓ DEPOIS da rede é que se lê a conta (nas stores, nesse instante: o `get()` do Firebase
//    devolveria a cópia do ouvinte e não iria ao servidor) e se confere que a fatura é a que a pessoa
//    viu (mesma lista de pagamentos e mesmo valor devido). Se não for, recusa-se sem gravar;
//  - se o servidor não responder em 15 s o resultado é `semResposta`: a escrita continua pendente
//    e quem chama mantém os botões desligados até `fim` resolver, para não pagar duas vezes.
//  Sem rede ou com envios pendentes a recusa vem do `exigirRede` e passa tal e qual; não fica
//  nada na caixa nem ponto de desfazer novo (o serviço pede a rede antes do ponto).
// O valor manual e o saldo são UM valor absoluto cada: vão pela caixa (`gravar`), como na P5c.
import type {
  Cents,
  DespesaCorrente,
  IsoDate,
  PagamentoFatura,
  Parcela,
  YearMonth,
} from "@partilhado/types";
import { definirFaturaManual, definirSaldoInicial } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import {
  corrigirPagamentoFatura,
  pagarFatura,
  reabrirFatura,
  removerPagamentoFatura,
} from "@partilhado/services/faturaService";
import { localAtual } from "@partilhado/services/localAtual";
import { exigirRede } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { saldoInicialParaAlvo } from "@partilhado/utils/cartoes-e-parcelas/contas";
import {
  calcularFatura,
  montarDadosFatura,
  pagamentosDaFatura,
} from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { mesmosPagamentos } from "@partilhado/utils/cartoes-e-parcelas/pagamentosFatura";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { demoLigado } from "../sessao/modoDemo";
import { gravar, MSG_DEMO, type ResultadoRegisto } from "./registarLancamento";

/** Quanto se espera pelo servidor antes de dizer «sem resposta» (a escrita continua pendente). Num
 *  objeto só para os testes o poderem encurtar; o ecrã nunca o muda. */
export const LIMITE_RESPOSTA_MS = 15_000;
export const limiteDaResposta = { ms: LIMITE_RESPOSTA_MS };

export const MSG_SEM_SINCRONIZAR = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
export const MSG_FATURA_MUDOU = "A fatura mudou entretanto. Veja os valores e tente de novo.";
export const MSG_SEM_RESPOSTA =
  "Sem resposta do servidor. Confira a fatura antes de pagar outra vez.";

type Avisar = ((mensagem: string) => void) | undefined;

/** O que a pessoa via quando decidiu: a lista de pagamentos e o valor devido da fatura. */
export interface FaturaVista {
  cartao: string;
  mes: YearMonth;
  devido: Cents;
  pagamentos: PagamentoFatura[];
}

export type ResultadoFatura =
  /** Confirmado pelo servidor (ou, no valor manual e no saldo, pedido; o aviso já foi dado). */
  | { estado: "feito" }
  /** Nada se gravou (ou o servidor recusou dentro do limite): a frase para mostrar. */
  | { estado: "recusado"; erro: string }
  /** Falha passageira de uma gravação pela caixa: o pacote ficou lá e segue sozinho. */
  | { estado: "guardado" }
  /** O servidor não respondeu em 15 s. A escrita continua; `fim` resolve (nunca rejeita) quando
   *  houver resposta, com `true` se a escrita foi aceite. Até lá quem chama não deixa repetir. */
  | { estado: "semResposta"; fim: Promise<boolean> };

/** A conta, lida das stores NESTE instante; `null` se falta carregar um domínio ou algum não
 *  sincronizou (os números podiam estar curtos). */
export function lerConta() {
  const cfg = useCfgStore.getState();
  const despesas = useDespesasStore.getState();
  const fixas = useDespesasFixasStore.getState();
  const transferencias = useTransferenciasStore.getState();
  const parcelas = useParcelasStore.getState();
  const veiculo = useVeiculoStore.getState();
  const receitas = useReceitasStore.getState();
  const todas = [cfg, despesas, fixas, transferencias, parcelas, veiculo, receitas];
  if (todas.some((s) => !s.carregado || s.erro)) return null;
  return {
    cfg: cfg.cfg,
    despesas: despesas.itens,
    parcelas: parcelas.itens,
    dados: montarDadosFatura({
      despesas: despesas.itens,
      despesasFixas: fixas.itens,
      transferencias: transferencias.itens,
      parcelas: parcelas.itens,
      veiculo: veiculo.dados,
      receitas: receitas.itens,
    }),
  };
}

export function registarFalha(uid: string, e: unknown) {
  void registrarErro(uid, {
    mensagem: e instanceof Error ? e.message : String(e),
    pilha: e instanceof Error ? e.stack : undefined,
    url: localAtual(),
    timestamp: Date.now(),
  });
}

export type ContaLida = NonNullable<ReturnType<typeof lerConta>>;

/** O que a pessoa via de cada fatura (a lista de pagamentos e o valor devido) é o que a conta tem
 *  agora? `devidoAgora` diz como se calcula o devido (o automático na importação, o da fatura
 *  inteira, com o valor acertado à mão, nas operações da folha do cartão). Serve a todas as
 *  escritas diretas: a lista grava-se inteira, por isso gravá-la a partir de uma lista velha apagaria
 *  um pagamento feito entretanto noutro aparelho. */
export function conferirFaturas(
  conta: ContaLida,
  vistas: readonly Pick<FaturaVista, "cartao" | "mes" | "devido" | "pagamentos">[],
  devidoAgora: (cartao: string, mes: YearMonth) => Cents,
): boolean {
  return vistas.every(
    (v) =>
      devidoAgora(v.cartao, v.mes) === v.devido &&
      mesmosPagamentos(
        pagamentosDaFatura(conta.cfg.faturasPagas?.[v.cartao]?.[v.mes]),
        v.pagamentos,
      ),
  );
}

/** Espera pela resposta do servidor a UMA escrita direta, com o limite de 15 s. Dentro do limite: o
 *  resultado é o do servidor. Passado o limite: `semResposta`, a escrita continua e `fim` diz (sem
 *  nunca rejeitar) se foi aceite; o aviso de sucesso ou a frase de erro tardios dizem-se aqui. */
export function esperarResposta(
  uid: string,
  escrita: Promise<void>,
  mensagemErro: string,
  ok: string,
  dizer: (mensagem: string) => void,
): Promise<ResultadoFatura> {
  // Modo demo: o banco nunca responde, por isso nem se espera (a trava de quem chama ficava presa
  // para sempre). A mudança fica só em memória, como em `gravar`.
  if (demoLigado()) {
    escrita.catch((e: unknown) => mostrarToast(mensagemDeErroDados(e, mensagemErro)));
    dizer(MSG_DEMO);
    return Promise.resolve({ estado: "feito" });
  }
  let tempoAcabou = false;
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  return new Promise<ResultadoFatura>((resolver) => {
    // `fim` não rejeita: trata o erro tardio (já sem folha à espera) com registo e aviso.
    const fim = escrita.then(
      () => {
        clearTimeout(temporizador);
        // Resposta tardia: ninguém espera por `resolver`, por isso o sucesso diz-se aqui.
        dizer(ok);
        if (!tempoAcabou) resolver({ estado: "feito" });
        return true;
      },
      (e: unknown) => {
        clearTimeout(temporizador);
        registarFalha(uid, e);
        const erro = mensagemDeErroDados(e, mensagemErro);
        if (tempoAcabou) mostrarToast(erro);
        else resolver({ estado: "recusado", erro });
        return false;
      },
    );
    temporizador = setTimeout(() => {
      tempoAcabou = true;
      resolver({ estado: "semResposta", fim });
    }, limiteDaResposta.ms);
  });
}

/** O esqueleto das três operações diretas: rede, depois a conta de agora, depois a prova de que a
 *  fatura é a vista, depois UMA escrita (com o limite de 15 s). */
async function direto(
  uid: string,
  vista: FaturaVista,
  mensagemErro: string,
  ok: (restante: Cents) => string,
  escrever: (conta: {
    pagamentos: PagamentoFatura[];
    devido: Cents;
    parcelas: Parcela[];
    despesas: DespesaCorrente[];
    /** Fecho e vencimento do cartão: decidem o ciclo que a fatura cobra. */
    diaFechamento?: number;
    diaVencimento?: number;
  }) => Promise<void>,
  avisar: Avisar,
): Promise<ResultadoFatura> {
  const dizer = avisar ?? mostrarToast;
  try {
    // Sem rede ou com envios por enviar: a frase do `exigirRede` passa tal e qual.
    await exigirRede(uid);
  } catch (e) {
    return { estado: "recusado", erro: mensagemDeErroDados(e, mensagemErro) };
  }
  const conta = lerConta();
  if (conta === null) return { estado: "recusado", erro: MSG_SEM_SINCRONIZAR };
  const agora = calcularFatura(vista.cartao, vista.mes, conta.dados, conta.cfg);
  if (!conferirFaturas(conta, [vista], () => agora.devido)) {
    return { estado: "recusado", erro: MSG_FATURA_MUDOU };
  }

  const escrita = escrever({
    pagamentos: pagamentosDaFatura(conta.cfg.faturasPagas?.[vista.cartao]?.[vista.mes]),
    devido: agora.devido,
    parcelas: conta.parcelas,
    despesas: conta.despesas,
    diaFechamento: conta.cfg.diaFechamentoFatura?.[vista.cartao],
    diaVencimento: conta.cfg.diaVencimentoFatura?.[vista.cartao],
  });
  return esperarResposta(uid, escrita, mensagemErro, ok(agora.restante), dizer);
}

/** Valor e origem do dinheiro; a frase é a da web. */
function validarPagamento(valor: Cents | null, de: string): string | null {
  if (valor === null || !Number.isSafeInteger(valor) || valor <= 0) return "Valor inválido.";
  if (!de) return "Escolha de onde sai o dinheiro.";
  return null;
}

/** Paga a fatura (total ou em parte). Só com rede, uma escrita direta. */
export async function pagarFaturaNativa(
  uid: string,
  pedido: {
    vista: FaturaVista;
    valor: Cents | null;
    de: string;
    data: IsoDate;
    /** Parte de `valor` que são juros ou encargos identificados: não abate o saldo. */
    juros?: Cents | null;
  },
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  const { vista, valor, de, data } = pedido;
  const juros = pedido.juros ?? 0;
  const erro = validarPagamento(valor, de);
  if (erro !== null || valor === null)
    return { estado: "recusado", erro: erro ?? "Valor inválido." };
  if (!Number.isSafeInteger(juros) || juros < 0 || juros > valor) {
    return { estado: "recusado", erro: "Os juros não podem passar o valor pago." };
  }
  return direto(
    uid,
    vista,
    "Não foi possível registar o pagamento.",
    (restante) => (valor - juros >= restante ? "Fatura paga" : "Pagamento parcial registado"),
    (c) =>
      pagarFatura(uid, {
        cartao: vista.cartao,
        mes: vista.mes,
        valor,
        de,
        data,
        ...(juros > 0 ? { juros } : {}),
        pagamentosAtuais: c.pagamentos,
        devido: c.devido,
        parcelas: c.parcelas,
        despesas: c.despesas,
        diaFechamento: c.diaFechamento,
        diaVencimento: c.diaVencimento,
      }),
    avisar,
  );
}

/** Apaga um pagamento (e o lançamento dele). Só com rede, uma escrita direta. */
export function removerPagamento(
  uid: string,
  vista: FaturaVista,
  pagamento: PagamentoFatura,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  return direto(
    uid,
    vista,
    "Não foi possível apagar.",
    () => "↩ Pagamento apagado",
    (c) =>
      removerPagamentoFatura(
        uid,
        vista.cartao,
        vista.mes,
        pagamento,
        c.pagamentos,
        c.devido,
        c.parcelas,
        c.despesas,
        c.diaFechamento,
        c.diaVencimento,
      ),
    avisar,
  );
}

/** Corrige a data ou o valor de um pagamento. Só com rede, uma escrita direta. */
export async function corrigirPagamento(
  uid: string,
  vista: FaturaVista,
  id: string,
  novo: { data: IsoDate; valor: Cents | null },
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  const { valor, data } = novo;
  if (valor === null || !Number.isSafeInteger(valor) || valor <= 0) {
    return { estado: "recusado", erro: "Valor inválido." };
  }
  return direto(
    uid,
    vista,
    "Não foi possível corrigir o pagamento.",
    () => "Pagamento corrigido",
    (c) =>
      corrigirPagamentoFatura(
        uid,
        vista.cartao,
        vista.mes,
        id,
        { data, valor },
        c.pagamentos,
        c.despesas,
      ),
    avisar,
  );
}

/** Reabre a fatura: apaga todos os pagamentos. Só com rede, uma escrita direta. */
export function reabrir(
  uid: string,
  vista: FaturaVista,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  return direto(
    uid,
    vista,
    "Não foi possível reabrir.",
    () => "↩ Fatura reaberta",
    (c) =>
      reabrirFatura(
        uid,
        vista.cartao,
        vista.mes,
        c.pagamentos,
        c.parcelas,
        c.despesas,
        c.diaFechamento,
        c.diaVencimento,
      ),
    avisar,
  );
}

/** Um `ResultadoRegisto` (pela caixa) na forma dos outros. */
function deRegisto(r: ResultadoRegisto): ResultadoFatura {
  if (r.estado === "pedido") return { estado: "feito" };
  if (r.estado === "guardado") return { estado: "guardado" };
  return { estado: "recusado", erro: r.erro };
}

/** Acerta à mão o valor da fatura; `null` volta ao cálculo automático. Um valor absoluto, pela
 *  caixa de saída. */
export async function definirValorManual(
  uid: string,
  cartao: string,
  mes: YearMonth,
  valor: Cents | null,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  if (valor !== null && (!Number.isSafeInteger(valor) || valor < 0)) {
    return { estado: "recusado", erro: "Valor inválido." };
  }
  const moeda = useCfgStore.getState().cfg.currency;
  return deRegisto(
    await gravar(
      uid,
      () => definirFaturaManual(uid, cartao, mes, valor),
      valor === null
        ? "Reposto para cálculo automático"
        : `Fatura manual: ${formatMoney(valor, moeda)}`,
      avisar,
      "Não foi possível ajustar.",
    ),
  );
}

/** Ajusta o saldo de uma conta de débito: o que se guarda é o saldo inicial de onde a conta teria
 *  de partir para o saldo de hoje bater com `alvo`, com os movimentos já lançados. `saldoAtual` e
 *  `saldoInicial` são o que a folha mostrava; um valor absoluto, pela caixa de saída. */
export async function ajustarSaldo(
  uid: string,
  conta: { id: string; saldoAtual: Cents; despesasMes: number; receitasMes: number },
  saldoInicial: Cents,
  alvo: Cents | null,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  if (alvo === null || !Number.isSafeInteger(alvo)) {
    return { estado: "recusado", erro: "Informe o saldo da conta." };
  }
  const novo = saldoInicialParaAlvo(
    {
      conta: conta.id,
      tipo: "debit",
      gastoMes: 0,
      transacoesMes: conta.despesasMes + conta.receitasMes,
      despesasMes: conta.despesasMes,
      receitasMes: conta.receitasMes,
      saldoAtual: conta.saldoAtual,
    },
    saldoInicial,
    alvo,
  );
  return deRegisto(
    await gravar(
      uid,
      () => definirSaldoInicial(uid, conta.id, novo),
      "Saldo ajustado",
      avisar,
      "Não foi possível ajustar.",
    ),
  );
}
