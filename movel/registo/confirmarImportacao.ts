// Confirmar a importação de um extrato na nativa (P6c e P6d): UM pacote e UM ponto de desfazer. O
// pacote vem de `montarPacoteImportacao` (lógica pura, igual à da web); aqui só se decide a ordem
// das coisas para o pacote nunca ficar a meio nem duplicar.
//
// SEM pagamentos de fatura (P6c), pela caixa de saída:
//   1. montar o pacote, pedindo os ids novos (`push().key`, sem rede) pela ordem de sempre;
//   2. SELAR o rascunho com esses ids, com os existentes a apagar e com as chaves do pacote
//      (`selarConfirmacao`): as linhas ficam só de leitura e um novo «Importar» volta a montar
//      EXATAMENTE o mesmo pacote;
//   3. o ponto de desfazer UMA vez por importação (`snapshotTirado` no selo) e `flushPersistencia()`
//      (a cópia do rascunho é adiada: sem isto, fechar a app perdia os ids);
//   4. `gravarPatch` dentro do limite de 2 s (`gravar`): a caixa guarda o pacote no telemóvel antes
//      de o enviar; fechar a app a meio reenvia o mesmo pacote (valores absolutos, idempotente);
//   5. `marcarImportado`.
// Se o `gravarPatch` lançar logo (pacote inválido) nada ficou na caixa: tira-se o selo. Uma recusa
// do servidor pôs o pacote INTEIRO na quarentena da caixa; o rascunho fica selado e a pessoa pode
// ver a Caixa de saída. Repetir o «Importar» com o rascunho selado reenvia o mesmo pacote.
//
// COM pagamentos de fatura (P6d), SÓ COM REDE e NUNCA pela caixa: a lista
// `cfg/faturasPagas/{cartão}/{mês}` grava-se inteira (a app Capacitor lê `Array.isArray`), por isso
// um pacote guardado e reenviado tarde apagaria um pagamento feito noutro aparelho. Uma escrita
// direta na raiz, pela ordem: (1) `exigirRede`; (2) `lerConta()` nesse instante; (3) conferir cada
// fatura com o que a folha «Rever antes de importar» mostrava (o devido e os pagamentos); (4) montar
// o pacote; (5) selar e `flushPersistencia`; (6) ponto de desfazer; (7) o `update`, com o limite de
// 15 s. A escrita é atómica: se o servidor a recusa nada entrou e tira-se o selo. Um rascunho selado
// com pagamentos NUNCA se reenvia (a lista de agora já podia ter os pagamentos): ou os ids estão nas
// stores (importado) ou a pessoa confere em Cartões, limpa e importa de novo.
//
// `importacaoJaEnviada` diz em que estado está o envio de um rascunho selado: «recusada» (na
// quarentena), «espera» (na fila), «chegou» (nas stores) ou nenhum.
import { registrarErro } from "@partilhado/services/erroService";
import { novoIdDeImportacao } from "@partilhado/services/importacaoService";
import { localAtual } from "@partilhado/services/localAtual";
import { gravarPacoteDireto } from "@partilhado/services/importacaoService";
import {
  exigirRede,
  gravarPatch,
  lerFila,
  lerQuarentena,
  type Patch,
} from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { snapshotHistorico, useHistoricoStore } from "@partilhado/stores/historicoStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { ExistenteParaDedup, LinhaAnalisada } from "@partilhado/types";
import { calcularFaturaAutomatica } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { mensagemDeErroDados, MSG_RECUSADO } from "@partilhado/utils/dados/erroDados";
import {
  ErroImportacao,
  montarPacoteImportacao,
  vistasDasFaturas,
  type DominioNovoId,
  type VistaDeFatura,
} from "@partilhado/utils/importacao/confirmacaoImportacao";
import { PREFIXO_TVDE } from "../importacao/carregamentosTvde";
import { flushPersistencia } from "../substitutos/persistenciaAdiada.native";
import {
  MSG_FATURA_MUDOU,
  MSG_SEM_SINCRONIZAR,
  conferirFaturas,
  esperarResposta,
  lerConta,
} from "./registarFaturas";
import { gravar } from "./registarLancamento";

export const MSG_ERRO_IMPORTAR = "Não foi possível importar. Tente de novo.";
export const MSG_SEM_RESPOSTA_IMPORTACAO =
  "Sem resposta do servidor. Confira em Cartões antes de importar outra vez.";
export const MSG_ENVIO_INCERTO =
  "Não sabemos se esta importação chegou. Confira em Cartões; se não estiver lá, limpe e importe de novo.";
export const MSG_ENVIO_RECUSADO =
  "O servidor recusou esta importação. Veja Definições, Caixa de saída.";
export const MSG_ENVIO_NA_FILA = "Guardado no telemóvel, segue quando houver rede.";
export const MSG_SELO_INCOERENTE =
  "O rascunho guardado já não bate certo com a importação. Limpe-o e analise o extrato de novo.";

export type ResultadoImportacao =
  /** O pacote está na caixa de saída (e já foi pedido ao servidor, ou fica para quando houver rede). */
  | { estado: "pedido"; total: number }
  /** Falha passageira: o pacote ficou na caixa e segue sozinho. */
  | { estado: "guardado"; total: number }
  /** Nada saiu: faltou ou está errado algum dado. */
  | { estado: "invalido"; erro: string }
  /** O servidor recusou o pacote inteiro: está na quarentena (Caixa de saída). O rascunho fica selado. */
  | { estado: "recusado"; erro: string }
  /** Só com pagamentos: o servidor não respondeu em 15 s. A escrita continua; `fim` resolve (nunca
   *  rejeita) quando houver resposta, com `true` se foi aceite (então a importação já ficou marcada)
   *  ou `false` (nada entrou e o selo saiu). Até lá quem chama não deixa repetir. */
  | { estado: "semResposta"; total: number; erro: string; fim: Promise<boolean> };

function registar(uid: string, e: unknown) {
  void registrarErro(uid, {
    mensagem: e instanceof Error ? e.message : String(e),
    pilha: e instanceof Error ? e.stack : undefined,
    url: localAtual(),
    timestamp: Date.now(),
  });
}

const temPagamentos = (linhas: LinhaAnalisada[]) =>
  linhas.some((l) => l.acao === "import" && l.destino === "pagamento_fatura");

/** Confirma a importação das linhas marcadas. `apagar` são os registos existentes que a pessoa
 *  mandou apagar na folha de duplicatas; com o rascunho já selado vale o que ficou guardado.
 *  `vistas` são as faturas como a folha «Rever antes de importar» as mostrava (só com pagamentos). */
export async function confirmarImportacaoNativa(
  uid: string,
  linhas: LinhaAnalisada[],
  apagar: ExistenteParaDedup[],
  avisar?: (mensagem: string) => void,
  vistas?: VistaDeFatura[],
): Promise<ResultadoImportacao> {
  const importacao = useImportacaoStore.getState();
  const idsSelados = importacao.idsDaConfirmacao;
  const selado = idsSelados !== null;
  const apagarFinal = selado ? (importacao.apagarDaConfirmacao ?? []) : apagar;
  const comPagamentos = temPagamentos(linhas);

  // Com pagamentos um rascunho selado nunca se reenvia: a lista de pagamentos de agora podia já ter
  // os desta importação e o pacote duplicá-los.
  if (comPagamentos && selado) return { estado: "invalido", erro: MSG_ENVIO_INCERTO };

  // Com pagamentos: a rede primeiro, depois a conta nesse instante, depois a prova de que as
  // faturas são as que a pessoa viu. Sem rede, nada se sela e não há ponto de desfazer.
  let conta: NonNullable<ReturnType<typeof lerConta>> | null = null;
  if (comPagamentos) {
    try {
      await exigirRede(uid);
    } catch (e) {
      return { estado: "invalido", erro: mensagemDeErroDados(e, MSG_ERRO_IMPORTAR) };
    }
    conta = lerConta();
    if (conta === null) return { estado: "invalido", erro: MSG_SEM_SINCRONIZAR };
    const agora = conta;
    const devidoAgora = (cartao: string, mes: string) =>
      calcularFaturaAutomatica(
        cartao,
        mes,
        agora.dados,
        agora.cfg.diaFechamentoFatura?.[cartao],
        agora.cfg.diaVencimentoFatura?.[cartao],
        agora.cfg.faturasPagas?.[cartao],
      );
    const esperadas = vistasDasFaturas(linhas, faturasDaConta(agora));
    // Cada fatura dos pagamentos tem de ter sido vista, e igual.
    const cobertas = esperadas.every((e) =>
      (vistas ?? []).some((v) => v.cartao === e.cartao && v.mes === e.mes),
    );
    if (!vistas || !cobertas || !conferirFaturas(agora, vistas, devidoAgora)) {
      return { estado: "invalido", erro: MSG_FATURA_MUDOU };
    }
  }

  // Apagar um registo depende dos lançamentos e das fixas que a app vê agora (os espelhos de uma
  // fixa): com um deles por carregar ou com erro, faltariam espelhos no pacote.
  if (apagarFinal.length > 0) {
    const fixas = useDespesasFixasStore.getState();
    const despesas = useDespesasStore.getState();
    if (!fixas.carregado || !despesas.carregado || fixas.erro || despesas.erro) {
      return { estado: "invalido", erro: MSG_SEM_SINCRONIZAR };
    }
  }

  const novos: string[] = [];
  let lidos = 0;
  // Os carregamentos da Meu TVDE gravam-se em `tvde_{id}` (chave fixa: importar o mesmo ficheiro
  // outra vez não duplica). As cargas pedem o id pela ordem das linhas marcadas, a mesma de
  // `montarPacoteImportacao`. O selo guarda-o como aos outros: reenviar dá o mesmo pacote.
  const externosDasCargas = linhas
    .filter((l) => l.acao === "import" && l.destino === "carga")
    .map((l) => l.idExterno);
  let cargasPedidas = 0;
  const novoId = (dominio: DominioNovoId): string => {
    if (selado) {
      const id = idsSelados[lidos++];
      if (id === undefined) throw new ErroImportacao("incompleta", MSG_SELO_INCOERENTE);
      return id;
    }
    const externo = dominio === "veiculo/cargas" ? externosDasCargas[cargasPedidas++] : undefined;
    const id = externo ? `${PREFIXO_TVDE}${externo}` : novoIdDeImportacao(uid, dominio);
    novos.push(id);
    return id;
  };

  let montado: ReturnType<typeof montarPacoteImportacao>;
  try {
    montado = montarPacoteImportacao({
      linhas,
      apagar: apagarFinal,
      despesasFixas: useDespesasFixasStore.getState().itens,
      despesas: useDespesasStore.getState().itens,
      temContas: useCfgStore.getState().cfg.contasCartoes.length > 0,
      novoId,
      faturas: conta ? faturasDaConta(conta) : undefined,
    });
  } catch (e) {
    if (e instanceof ErroImportacao) return { estado: "invalido", erro: e.message };
    registar(uid, e);
    return { estado: "invalido", erro: MSG_ERRO_IMPORTAR };
  }
  const { pacote, total } = montado;
  // Um selo com ids a mais já não é o mesmo pacote.
  if (selado && lidos !== idsSelados.length) {
    return { estado: "invalido", erro: MSG_SELO_INCOERENTE };
  }

  if (!selado) importacao.selarConfirmacao(novos, apagarFinal, Object.keys(pacote));
  // A cópia do rascunho é adiada: sem isto, fechar a app agora perdia os ids.
  flushPersistencia();
  // Um só ponto de desfazer por importação: repetir o «Importar» de um rascunho selado não tira outro.
  if (!useImportacaoStore.getState().snapshotTirado) {
    snapshotHistorico();
    useImportacaoStore.getState().marcarSnapshotTirado();
    flushPersistencia();
  }

  if (comPagamentos) return escreverComPagamentos(uid, pacote, total, avisar);

  let escrita: Promise<void>;
  try {
    escrita = gravarPatch(uid, pacote);
  } catch (e) {
    // Lançou logo (pacote inválido): nada foi para a caixa, o selo não serve.
    useImportacaoStore.getState().tirarSelo();
    flushPersistencia();
    registar(uid, e);
    return { estado: "invalido", erro: mensagemDeErroDados(e, MSG_ERRO_IMPORTAR) };
  }

  const r = await gravar(
    uid,
    () => escrita,
    `${total} lançamento(s) importado(s)`,
    avisar,
    MSG_RECUSADO,
  );
  if (r.estado === "invalido" || r.estado === "recusado") return r;
  useImportacaoStore.getState().marcarImportado(total, useHistoricoStore.getState().pilha.indice);
  flushPersistencia();
  return { estado: r.estado, total };
}

/** O contexto das faturas a partir da conta lida agora. */
export function faturasDaConta(conta: NonNullable<ReturnType<typeof lerConta>>) {
  return {
    faturasPagas: conta.cfg.faturasPagas,
    diaFechamentoFatura: conta.cfg.diaFechamentoFatura,
    diaVencimentoFatura: conta.cfg.diaVencimentoFatura,
    parcelas: conta.parcelas,
    dados: conta.dados,
  };
}

/** A escrita única de uma importação com pagamentos, direta na raiz. Atómica: aceite entra tudo,
 *  recusada não entra nada (e então o selo sai). Sem resposta em 15 s, o selo fica até haver uma. */
async function escreverComPagamentos(
  uid: string,
  pacote: Record<string, unknown>,
  total: number,
  avisar?: (mensagem: string) => void,
): Promise<ResultadoImportacao> {
  const dizer = avisar ?? mostrarToast;
  const aceite = () => {
    useImportacaoStore.getState().marcarImportado(total, useHistoricoStore.getState().pilha.indice);
    flushPersistencia();
  };
  const recusada = () => {
    useImportacaoStore.getState().tirarSelo();
    flushPersistencia();
  };
  let escrita: Promise<void>;
  try {
    escrita = gravarPacoteDireto(uid, pacote);
  } catch (e) {
    recusada();
    registar(uid, e);
    return { estado: "invalido", erro: mensagemDeErroDados(e, MSG_ERRO_IMPORTAR) };
  }
  const r = await esperarResposta(
    uid,
    escrita,
    MSG_ERRO_IMPORTAR,
    `${total} lançamento(s) importado(s)`,
    dizer,
  );
  if (r.estado === "feito") {
    aceite();
    return { estado: "pedido", total };
  }
  if (r.estado === "semResposta") {
    // A escrita continua pendente: quando houver resposta marca-se (ou tira-se o selo).
    const fim = r.fim.then((ok) => {
      if (ok) aceite();
      else recusada();
      return ok;
    });
    return { estado: "semResposta", total, erro: MSG_SEM_RESPOSTA_IMPORTACAO, fim };
  }
  recusada();
  return { estado: "invalido", erro: r.estado === "recusado" ? r.erro : MSG_ERRO_IMPORTAR };
}

/** Em que estado está o envio de uma importação selada: «recusada» (o pacote está na quarentena e
 *  vê-se primeiro), «espera» (na fila, a seguir quando houver rede), «chegou» (os ids já estão nas
 *  stores) ou nenhum. A criação de cada registo termina no seu id. */
export type EstadoEnvio = "recusada" | "espera" | "chegou" | null;

export function importacaoJaEnviada(uid: string, ids: string[]): EstadoEnvio {
  const conjunto = new Set(ids);
  const tocaIds = (patch: Patch) =>
    Object.entries(patch).some(
      ([caminho, valor]) => valor !== null && conjunto.has(caminho.split("/").pop() ?? ""),
    );
  if (lerQuarentena(uid).some((e) => tocaIds(e.patch))) return "recusada";
  if (lerFila(uid).some((e) => tocaIds(e.patch))) return "espera";
  const temId = (lista: { id: string }[]) => lista.some((x) => conjunto.has(x.id));
  return temId(useReceitasStore.getState().itens) ||
    temId(useDespesasStore.getState().itens) ||
    temId(useTransferenciasStore.getState().itens) ||
    temId(useVeiculoStore.getState().dados.cargas)
    ? "chegou"
    : null;
}
