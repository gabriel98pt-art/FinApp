// As ações do sino sobre os agendados (F5): Confirmar, Editar e confirmar, Não aconteceu, Editar e
// Apagar. Não há componente: o sino chama estas funções com o agendado. As que abrem uma folha
// (editar) deixam o pedido em `pedidoAgendada` e a barra de abas abre-a; as que gravam avisam
// pelo toast (a recusa e o «já não existe» também, nunca em silêncio).
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import type { Agendada } from "../agendadas/agendadas";
import { usePedidoAgendadaStore } from "../agendadas/pedidoAgendada";
import { fraseComDado } from "../idioma/idioma";
import { confirmarAgendada, removerAgendada } from "./registarAgendadas";
import { MSG_SEM_SESSAO, type ResultadoRegisto } from "./registarLancamento";

/** `recusado` mostra o porquê; `guardado` diz que seguirá sozinho. O resto já avisou. */
function avisarResultado(r: ResultadoRegisto): void {
  if (r.estado === "recusado") mostrarToast(r.erro);
  else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
}

/** Abre «Editar» (guarda por cima do agendado) ou «Editar e confirmar» (cria o lançamento). */
export function abrirAgendada(a: Agendada, modo: "editar" | "confirmar", aviso?: string): void {
  usePedidoAgendadaStore.getState().abrir({ agendada: a, modo, aviso });
}

/** «Confirmar»: grava tal como está. Se não puder (cartão apagado…) devolve o porquê, e o sino
 *  abre «Editar e confirmar» com ele (depois de a sua folha sair). `null` = tratado. */
export async function confirmarDoSino(a: Agendada): Promise<string | null> {
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) {
    mostrarToast(MSG_SEM_SESSAO);
    return null;
  }
  const r = await confirmarAgendada(uid, a, useCfgStore.getState().cfg);
  if (r.estado === "invalido") return r.erro;
  avisarResultado(r);
  return null;
}

/** «Não aconteceu»: descarta sem perguntar (o toast diz «Descartado»). */
export async function descartarDoSino(a: Agendada): Promise<void> {
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) {
    mostrarToast(MSG_SEM_SESSAO);
    return;
  }
  avisarResultado(await removerAgendada(uid, a.id, "Descartado"));
}

/** Apagar um agendado futuro, depois de confirmar. */
export async function apagarDoSino(a: Agendada): Promise<void> {
  if (!(await confirmarAcao(fraseComDado("Apagar {}?", a.descricao)))) return;
  const uid = useAuthStore.getState().sessao?.uid;
  if (!uid) {
    mostrarToast(MSG_SEM_SESSAO);
    return;
  }
  avisarResultado(await removerAgendada(uid, a.id, "Agendado apagado"));
}
