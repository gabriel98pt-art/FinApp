// Gravar na nativa as operações sobre as parcelas (P5c): pagar um mês, pagar tudo (e desfazê-lo), estornar, acertar
// o valor de um mês, editar, apagar, os serviços de prestações e o cartão de um pagamento. Cada
// uma é UM pacote (um só `gravarPatch`, ou `gravarValor` na edição), com UM ponto de desfazer (o
// `snapshotHistorico` que o serviço já faz), e passa pela caixa de saída pelo mesmo caminho do
// registo (`gravar`, com o limite de espera de 2 s). Os ids nascem no telemóvel antes de gravar, por
// isso reenviar nunca duplica. A lógica pura (o que se oferece, a validação da edição) está em
// `utils/cartoes-e-parcelas/`; os serviços são os da web, sem alterações.
//
// Reenviar um pagamento é seguro: o lançamento tem o seu id e a marca de pago é um valor absoluto.
// Dois toques seguidos em «Pagar» criariam dois lançamentos com ids diferentes: quem chama garante
// um só pedido por toque.
import type {
  Cents,
  Currency,
  DespesaCorrente,
  IsoDate,
  Parcela,
  YearMonth,
} from "@partilhado/types";
import { atualizarDespesa, atualizarParcela } from "@partilhado/services/lancamentosService";
import {
  definirValorDoMes,
  estornarMesParcela,
  estornarQuitacao,
  excluirParcela,
  limparValorDoMes,
  pagarMesParcela,
  quitarParcela,
} from "@partilhado/services/parcelasService";
import { adicionarItemLista, removerItemLista } from "@partilhado/services/cfgService";
import type { ConfigConta } from "@partilhado/types";
import {
  montarEdicaoParcela,
  type EntradaEdicaoParcela,
} from "@partilhado/utils/cartoes-e-parcelas/montarEdicaoParcela";
import { valorQuitacao } from "@partilhado/utils/cartoes-e-parcelas/parcelas";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { push, ref } from "firebase/database";
import { db } from "@partilhado/services/firebase";
import { gravarPatch } from "@partilhado/services/outbox";
import { snapshotHistorico } from "@partilhado/stores/historicoStore";
import {
  montarApagarFatia,
  montarDesfazerDivisao,
  montarDivisao,
  type ContaDaDivisao,
  type EntradaDivisao,
} from "./divisaoParcela";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

export const MSG_PARCELA_JA_NAO_EXISTE = "Esta parcela já não existe.";
export const MSG_VALOR_MUDOU = "O valor mudou entretanto. Veja os valores e tente de novo.";

/** Paga um mês: marca-o pago e cria o lançamento dele, no mesmo pacote. `contaCartao` é o cartão
 *  ou conta escolhido na folha (pode não ser o da compra); sem ele, o de sempre. */
export function pagarMes(
  uid: string,
  p: Parcela,
  mes: YearMonth,
  avisar?: Avisar,
  contaCartao?: string,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => pagarMesParcela(uid, p, mes, contaCartao),
    `${p.descricao} · ${rotuloMes(mes)} paga`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Quita a compra: todos os meses em aberto num lançamento só. O valor do aviso é o que o serviço
 *  grava (as mesmas contas, com o mesmo mês de referência e o mesmo dia). Se a parcela é de uma
 *  conta de débito, o pagamento sai dela (para o saldo descer); de crédito, fica sem conta. */
export function pagarTudo(
  uid: string,
  p: Parcela,
  mesRef: YearMonth,
  hoje: IsoDate,
  moeda: Currency,
  tipoCartao: ConfigConta["tipoCartao"],
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const conta = p.cartao && tipoCartao[p.cartao] === "debit" ? p.cartao : undefined;
  return gravar(
    uid,
    () => quitarParcela(uid, p, mesRef, hoje, conta),
    `${p.descricao} liquidada: ${formatMoney(valorQuitacao(p, mesRef, hoje), moeda)}`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Desfaz o «Pagar tudo»: apaga a despesa da liquidação e desmarca só os meses que ela marcou. */
export function desfazerPagarTudo(
  uid: string,
  p: Parcela,
  despesas: DespesaCorrente[],
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => estornarQuitacao(uid, p, despesas),
    `${p.descricao}: pagar tudo desfeito`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Desfaz o pagamento de um mês e apaga o lançamento dele. */
export function estornarMes(
  uid: string,
  p: Parcela,
  mes: YearMonth,
  despesas: DespesaCorrente[],
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    // Os espelhos de um pagamento parcial de fatura (`fatPagId`) saem com esse pagamento, nunca aqui.
    () =>
      estornarMesParcela(
        uid,
        p,
        mes,
        despesas.filter((d) => !d.fatPagId),
      ),
    `${p.descricao} · ${rotuloMes(mes)} estornada`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Acerta o valor de UM mês; se o mês está pago, o lançamento corrige-se no mesmo pacote. */
export function definirValor(
  uid: string,
  p: Parcela,
  mes: YearMonth,
  valor: Cents,
  despesas: DespesaCorrente[],
  moeda: Currency,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => definirValorDoMes(uid, p, mes, valor, despesas),
    `${rotuloMes(mes)}: ${formatMoney(valor, moeda)}`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Volta ao valor da divisão automática de um mês (e o lançamento, se o mês está pago). */
export function usarValorAutomatico(
  uid: string,
  p: Parcela,
  mes: YearMonth,
  despesas: DespesaCorrente[],
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => limparValorDoMes(uid, p, mes, despesas),
    `${rotuloMes(mes)} volta ao valor automático`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Grava a parcela editada, inteira, no mesmo caminho (ver `montarEdicaoParcela`). */
export function editarParcela(
  uid: string,
  editando: Parcela,
  entrada: EntradaEdicaoParcela,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarEdicaoParcela(editando, entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => atualizarParcela(uid, r.parcela),
    "Parcela atualizada",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga a parcela; os lançamentos dos meses pagos ficam, soltos da parcela (no mesmo pacote). Com
 *  as parcelas da conta, o lançamento de um mês dividido no cartão fica ligado (ver `excluirParcela`). */
export function apagarParcela(
  uid: string,
  p: Parcela,
  despesas: DespesaCorrente[],
  avisar?: Avisar,
  parcelas?: Parcela[],
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => excluirParcela(uid, p, despesas, parcelas),
    "Parcela apagada",
    avisar,
    MSG_ERRO_APAGAR,
  );
}

/** Regista um serviço de prestações (Klarna...) na lista da configuração. O nome entra aparado; vazio
 *  ou repetido nem chega a gravar (a lista grava-se inteira). */
export function registarServico(
  uid: string,
  cfg: ConfigConta,
  nome: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const limpo = nome.trim();
  if (!limpo) return Promise.resolve({ estado: "invalido", erro: "Escreva um nome primeiro." });
  if (cfg.intermediadoresParcelamento.includes(limpo)) {
    return Promise.resolve({ estado: "invalido", erro: "Já existe um item com esse nome." });
  }
  return gravar(
    uid,
    () => adicionarItemLista(uid, cfg, "intermediadoresParcelamento", limpo),
    `${limpo} registado`,
    avisar,
    "Não foi possível registar.",
  );
}

/** Tira um serviço da lista. As parcelas já criadas não mudam (guardam o nome). */
export function apagarServico(
  uid: string,
  cfg: ConfigConta,
  nome: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => removerItemLista(uid, cfg, "intermediadoresParcelamento", nome),
    `${nome} apagado`,
    avisar,
    MSG_ERRO_APAGAR,
  );
}

/** Muda só o cartão do lançamento de um pagamento de parcela (valor, data e descrição ficam
 *  travados: têm de bater com o cronograma). Vazio tira o cartão; o resto do registo mantém-se. */
export function mudarCartaoDoPagamento(
  uid: string,
  despesa: DespesaCorrente,
  cartao: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  return gravar(
    uid,
    () => atualizarDespesa(uid, { ...despesa, contaCartao: cartao || undefined }),
    "Cartão atualizado",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Divide no cartão um mês pago (`montarDivisao`): cria a fatia e tira o cartão ao lançamento do
 *  mês, num só pacote e com um só ponto de desfazer. */
export function dividirMes(
  uid: string,
  entrada: EntradaDivisao,
  conta: ContaDaDivisao,
  moeda: Currency,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  // O id nasce no telemóvel, sem rede: reenviar o pacote nunca duplica a fatia.
  const idNovo = push(ref(db, `users/${uid}/fin_v5/parcelas`)).key!;
  const r = montarDivisao(entrada, conta, idNovo);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => {
      snapshotHistorico();
      return gravarPatch(uid, r.patch);
    },
    `${entrada.original.descricao} · ${rotuloMes(entrada.mes)} dividida em ${r.fatia.numParcelas} × ${formatMoney(r.fatia.total / r.fatia.numParcelas, moeda)}`,
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Desfaz a divisão (`montarDesfazerDivisao`): apaga a fatia e devolve o cartão ao lançamento. */
export function desfazerDivisao(
  uid: string,
  fatia: Parcela,
  conta: { parcelas: Parcela[]; despesas: DespesaCorrente[] },
  mesRef: YearMonth,
  hoje: IsoDate,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarDesfazerDivisao(fatia, conta, mesRef, hoje);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(
    uid,
    () => {
      snapshotHistorico();
      return gravarPatch(uid, r.patch);
    },
    "Divisão desfeita",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga uma parcela que é fatia (`montarApagarFatia`): sem meses pagos, ou sem a original, o
 *  lançamento do mês dividido volta ao cartão no mesmo pacote; com meses pagos e a original na
 *  conta, apaga-se como qualquer parcela e a original volta a contar esse mês. */
export function apagarFatia(
  uid: string,
  fatia: Parcela,
  conta: { parcelas: Parcela[]; despesas: DespesaCorrente[] },
  mesRef: YearMonth,
  hoje: IsoDate,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarApagarFatia(fatia, conta, mesRef, hoje);
  if (!r?.patch) return apagarParcela(uid, fatia, conta.despesas, avisar, conta.parcelas);
  const patch = r.patch;
  return gravar(
    uid,
    () => {
      snapshotHistorico();
      return gravarPatch(uid, patch);
    },
    "Parcela apagada",
    avisar,
    MSG_ERRO_APAGAR,
  );
}
