// Persistência de eventos do calendário em users/{uid}/fin_v5/eventos.

import { onValue, push, ref } from "firebase/database";
import { db } from "./firebase";
import { semIndefinidos } from "./lancamentosService";
import { gravarValor } from "./outbox";
import { snapshotHistorico } from "../stores/historicoStore";
import type { EventoCalendario, Id } from "../types";

const caminho = (uid: string, id?: Id) => `users/${uid}/fin_v5/eventos${id ? `/${id}` : ""}`;

function paraLista(val: Record<string, Omit<EventoCalendario, "id">> | null): EventoCalendario[] {
  if (!val) return [];
  return Object.entries(val).map(([id, dados]) => ({ ...dados, id }));
}

export function observarEventos(
  uid: string,
  cb: (itens: EventoCalendario[]) => void,
  aoErro: (erro: Error) => void,
): () => void {
  return onValue(ref(db, caminho(uid)), (snap) => cb(paraLista(snap.val())), aoErro);
}

export async function criarEvento(uid: string, dados: Omit<EventoCalendario, "id">) {
  snapshotHistorico();
  // O id nasce aqui, sem rede: reenviar o pacote nunca duplica o evento.
  const id = push(ref(db, caminho(uid))).key!;
  await gravarValor(uid, `eventos/${id}`, semIndefinidos(dados));
  return id;
}

export async function removerEvento(uid: string, id: Id) {
  snapshotHistorico();
  await gravarValor(uid, `eventos/${id}`, null);
}
