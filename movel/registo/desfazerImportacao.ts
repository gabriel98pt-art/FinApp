// «Desfazer importação» na nativa (P6d): desfaz UM passo, o da importação, pelo `useHistorico`. O
// ponto de desfazer foi tirado uma vez, antes de gravar (ver `confirmarImportacao.ts`), e vive só na
// memória da sessão: depois de fechar a app já não há o que desfazer por aqui.
//
// Condições (as do `podeDesfazer` da web): a importação está marcada como feita, o índice guardado
// ainda é o último da pilha e a pilha ainda está nele (nenhuma ação depois). A nativa acrescenta:
//  - sem pagamentos de fatura nas linhas: os pagamentos escrevem a lista `cfg/faturasPagas` inteira
//    e desfazê-los pelo ponto de desfazer apagaria um pagamento feito noutro aparelho. Para desfazer,
//    apagam-se em Cartões;
//  - o envio tem de estar «à espera» ou «chegou» (decide o ecrã: na quarentena não há Desfazer);
//  - a diferença entre a conta de agora e o ponto de desfazer tem de caber toda nas chaves do pacote
//    da importação (`caminhosDaConfirmacao`, guardadas no selo). Se outro aparelho mexeu entretanto
//    em qualquer outra coisa, recusa: desfazer repunha o que ele apagou.
// Se o desfazer sair, o selo e o estado «importado» saem no mesmo `set` e as linhas voltam a ser
// editáveis. Só se dá por desfeito quando a conta ficou IGUAL ao ponto de desfazer: se o servidor
// recusar, a conta volta ao que era e o rascunho continua como estava (senão importar outra vez
// duplicava tudo).
import { capturarEstadoAtual } from "@partilhado/services/historicoService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { diferencaDeEstados } from "@partilhado/utils/dados/diferencaEstados";
import type { HistoricoStack } from "@partilhado/utils/planeamento/historico";
import { flushPersistencia } from "../substitutos/persistenciaAdiada.native";
import { MSG_ENVIO_RECUSADO, importacaoJaEnviada } from "./confirmarImportacao";

export const MSG_CONTA_MUDOU = "A conta mudou depois da importação. Desfaça à mão.";
export const MSG_DESFAZER_COM_PAGAMENTOS =
  "Esta importação tem pagamentos de fatura: para desfazer, apague-os em Cartões.";
export const MSG_NAO_DESFEITO = "Não foi possível desfazer.";

/** As condições da web: o passo da importação é o último da pilha de desfazer. */
export function importacaoNoTopoDaPilha(
  importadoEm: number | null,
  indiceAoImportar: number | null,
  pilha: HistoricoStack,
): boolean {
  return (
    importadoEm !== null &&
    indiceAoImportar !== null &&
    indiceAoImportar >= 0 &&
    indiceAoImportar === pilha.pilha.length - 1 &&
    pilha.indice === indiceAoImportar
  );
}

export type ResultadoDesfazer = { estado: "feito" } | { estado: "recusado"; erro: string };

/** Desfaz a importação. `passo` é o `desfazer()` do `useHistorico` (um só passo, com o toque duplo
 *  ignorado). */
export async function desfazerImportacaoNativa(
  uid: string,
  passo: () => Promise<void>,
  comPagamentos: boolean,
): Promise<ResultadoDesfazer> {
  if (comPagamentos) return recusar(MSG_DESFAZER_COM_PAGAMENTOS);
  const imp = useImportacaoStore.getState();
  // Na quarentena o servidor recusou a importação: não há nada a desfazer por aqui.
  if (importacaoJaEnviada(uid, imp.idsDaConfirmacao ?? []) === "recusada") {
    return recusar(MSG_ENVIO_RECUSADO);
  }
  const { pilha } = useHistoricoStore.getState();
  if (
    !importacaoNoTopoDaPilha(imp.importadoEm, imp.indiceAoImportar, pilha) ||
    imp.caminhosDaConfirmacao === null
  ) {
    return recusar(MSG_NAO_DESFEITO);
  }

  // O ponto de desfazer desta importação e a conta de agora.
  const snapshot = pilha.pilha[imp.indiceAoImportar as number];
  const agora = capturarEstadoAtual();
  // Um ponto igual à conta de agora não desfaz nada: o desfazer iria ao passo anterior.
  if (snapshot === agora) return recusar(MSG_CONTA_MUDOU);
  const alvo = JSON.parse(snapshot) as Record<string, unknown>;
  const dentro = new Set(imp.caminhosDaConfirmacao);
  const mudancas = Object.keys(diferencaDeEstados(JSON.parse(agora), alvo));
  if (mudancas.length === 0 || mudancas.some((c) => !dentro.has(c))) {
    return recusar(MSG_CONTA_MUDOU);
  }

  await passo();

  // Só está desfeito se a conta ficou igual ao ponto de desfazer (a escrita local já conta, mesmo
  // sem rede); uma recusa do servidor repõe a conta e deixa o rascunho como estava.
  if (Object.keys(diferencaDeEstados(JSON.parse(capturarEstadoAtual()), alvo)).length > 0) {
    return { estado: "recusado", erro: MSG_NAO_DESFEITO };
  }
  useImportacaoStore.getState().desfeita();
  flushPersistencia();
  return { estado: "feito" };
}

function recusar(erro: string): ResultadoDesfazer {
  mostrarToast(erro);
  return { estado: "recusado", erro };
}
