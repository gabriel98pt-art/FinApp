// «Apagar» do menu de um evento do Calendário: pergunta «Apagar {título}?» (a frase da web) e apaga.
// O ecrã chama-a DEPOIS de o menu sair (um alerta por cima de uma folha a sair falha no iOS).
import { fraseComDado } from "../idioma/idioma";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Id } from "@partilhado/types";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { dizer, uidAtual } from "./acoesVeiculo";
import { apagarEvento, MSG_EVENTO_JA_NAO_EXISTE } from "./registarEventos";

export async function excluirEvento(id: Id): Promise<void> {
  const evento = useEventosStore.getState().itens.find((e) => e.id === id);
  if (!evento) {
    mostrarToast(MSG_EVENTO_JA_NAO_EXISTE);
    return;
  }
  if (!(await confirmarAcao(fraseComDado("Apagar {}?", evento.titulo)))) return;
  const uid = uidAtual();
  if (uid) dizer(await apagarEvento(uid, id));
}
