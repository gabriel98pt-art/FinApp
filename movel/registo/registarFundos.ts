// Gravar na nativa os Fundos do Planeamento (P7d): criar, apagar e contribuir. Valida e confronta
// com a conta NESTE instante (`montarFundo` e `montarContribuicao`, a lógica pura) e grava pelos
// serviços da web, sem alterações (`criarFundo`, `removerFundo`, `contribuirFundo`).
//
// Criar e apagar são UM valor por fundo (`fundos/{id}`, `null` apaga; o id nasce no telemóvel):
// vão pela caixa de saída e pelo limite de 2 s (`gravar`), com UM ponto de desfazer cada.
//
// CONTRIBUIR NÃO VAI PELA CAIXA: `contribuirFundo` soma ao valor que está no servidor
// (`runTransaction` em `fundos/{id}/atual`) e reenviar uma soma guardada somaria duas vezes. Por
// isso é uma escrita direta, só com rede (e fila vazia), pela mesma regra das faturas (P5d), por
// esta ordem: (1) `exigirRede` (a frase passa tal e qual e não vai para `erros_app`); (2) a lista
// de fundos lida da store AGORA: se não sincronizou ou o fundo já não existe, recusa sem gravar;
// (3) a soma, com o limite de 15 s (`esperarResposta`); (4) se o servidor não responder, diz-se e
// quem chama mantém os botões desligados até a resposta chegar. Nunca há um segundo pedido em
// paralelo: um só pedido por toque, para todos os fundos.
//
// Limite aceite: se o fundo foi apagado noutro aparelho depois de a lista ser lida aqui, a soma
// ressuscita um fundo só com `atual` e sem nome (também na web). A janela é só a da transação, por
// isso curta. Desfazer repõe o valor antigo e perde uma contribuição feita entretanto noutro
// aparelho (limite aceite; não há botão de desfazer nas duas apps).
import { create } from "zustand";
import { criarFundo, contribuirFundo, removerFundo } from "@partilhado/services/fundosService";
import { exigirRede } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id } from "@partilhado/types";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import {
  MSG_FUNDO_JA_NAO_EXISTE,
  montarContribuicao,
  montarFundo,
} from "@partilhado/utils/planeamento/montarFundo";
import { esperarResposta, MSG_SEM_SINCRONIZAR, type ResultadoFatura } from "./registarFaturas";
import { gravar, type ResultadoRegisto } from "./registarLancamento";

export const MSG_ERRO_CRIAR_FUNDO = "Não foi possível criar.";
export const MSG_ERRO_APAGAR_FUNDO = "Não foi possível apagar.";
export const MSG_ERRO_CONTRIBUIR = "Não foi possível contribuir.";
export const MSG_SEM_RESPOSTA_FUNDO =
  "Sem resposta do servidor. Confira o fundo antes de contribuir outra vez.";
export const MSG_CONTRIBUICAO_EM_CURSO = "Há uma contribuição em curso. Aguarde.";

type Avisar = ((mensagem: string) => void) | undefined;

/** Há uma contribuição por acabar (inclui «sem resposta»)? Vive aqui, e não num ecrã, para valer
 *  para todos os botões «Contribuir» e para sobreviver a fechar a aba. */
const useEstadoContribuicao = create<{ ativa: boolean }>(() => ({ ativa: false }));
export const useContribuicaoEmCurso = () => useEstadoContribuicao((s) => s.ativa);

/** Os fundos como estão agora, ou `null` se ainda não carregaram ou algum não sincronizou. */
function fundosAgora() {
  const { itens, carregado, erro } = useFundosStore.getState();
  return carregado && !erro ? itens : null;
}

/** Cria um fundo. */
export function criarFundoNativo(
  uid: string,
  entrada: { nome: string; alvo: Cents | null; prazo: string },
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const r = montarFundo(entrada);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return gravar(uid, () => criarFundo(uid, r.dados), "Fundo criado", avisar, MSG_ERRO_CRIAR_FUNDO);
}

/** Apaga um fundo (grava `null`). A confirmação é de quem chama. */
export function apagarFundoNativo(uid: string, id: Id, avisar?: Avisar): Promise<ResultadoRegisto> {
  const { carregado, itens } = useFundosStore.getState();
  if (!carregado) return Promise.resolve({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
  if (!itens.some((f) => f.id === id)) {
    return Promise.resolve({ estado: "invalido", erro: MSG_FUNDO_JA_NAO_EXISTE });
  }
  return gravar(uid, () => removerFundo(uid, id), "Fundo apagado", avisar, MSG_ERRO_APAGAR_FUNDO);
}

async function somar(
  uid: string,
  fundoId: Id,
  valor: Cents | null,
  avisar: Avisar,
): Promise<ResultadoFatura> {
  const v = montarContribuicao(valor);
  if (!v.ok) return { estado: "recusado", erro: v.erro };
  try {
    // Sem rede ou com envios por enviar: a frase do `exigirRede` passa tal e qual.
    await exigirRede(uid);
  } catch (e) {
    return { estado: "recusado", erro: mensagemDeErroDados(e, MSG_ERRO_CONTRIBUIR) };
  }
  // Só DEPOIS da rede se lê a lista: é o que confirma que o fundo ainda existe.
  const fundos = fundosAgora();
  if (fundos === null) return { estado: "recusado", erro: MSG_SEM_SINCRONIZAR };
  const fundo = fundos.find((f) => f.id === fundoId);
  if (!fundo) return { estado: "recusado", erro: MSG_FUNDO_JA_NAO_EXISTE };

  const { currency, modoDiscreto } = useCfgStore.getState().cfg;
  const ok = modoDiscreto
    ? `Contribuição registada em ${fundo.nome}`
    : `Contribuição de ${formatMoney(v.valor, currency)} registada em ${fundo.nome}`;
  const r = await esperarResposta(
    uid,
    contribuirFundo(uid, fundo, v.valor),
    MSG_ERRO_CONTRIBUIR,
    ok,
    avisar ?? mostrarToast,
  );
  if (r.estado === "semResposta") mostrarToast(MSG_SEM_RESPOSTA_FUNDO);
  return r;
}

/** Soma `valor` ao fundo `fundoId`. Só com rede, uma escrita direta, um pedido de cada vez. */
export async function contribuirParaFundo(
  uid: string,
  fundoId: Id,
  valor: Cents | null,
  avisar?: Avisar,
): Promise<ResultadoFatura> {
  if (useEstadoContribuicao.getState().ativa) {
    return { estado: "recusado", erro: MSG_CONTRIBUICAO_EM_CURSO };
  }
  useEstadoContribuicao.setState({ ativa: true });
  const libertar = () => useEstadoContribuicao.setState({ ativa: false });
  let r: ResultadoFatura | undefined;
  try {
    r = await somar(uid, fundoId, valor, avisar);
    return r;
  } finally {
    // Sem resposta a soma continua pendente: só se liberta quando o servidor responder.
    if (r?.estado === "semResposta") void r.fim.then(libertar);
    else libertar();
  }
}
