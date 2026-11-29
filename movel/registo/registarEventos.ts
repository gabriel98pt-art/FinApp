// Gravar na nativa os eventos do Calendário (Planear): registar e apagar, como `pages/Calendario.tsx`.
// Grava pelos serviços da web SEM os mudar (`criarEvento`, `removerEvento`), pelo mesmo caminho do
// registo (`gravar`: caixa de saída e limite de 2 s): cada operação é UM pacote em `eventos/{id}`,
// com UM ponto de desfazer, e o id nasce no telemóvel (reenviar nunca duplica). O valor vazio grava
// sem valor (o serviço tira os `undefined`). Diferença de propósito para a web: a descrição grava-se
// aparada (a web grava-a como foi escrita).
//
// Apagar lê o evento da store NESTE instante: se outro aparelho já o apagou, diz-se.
import { criarEvento, removerEvento } from "@partilhado/services/eventosService";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import {
  gravar,
  MSG_ERRO_APAGAR,
  MSG_ERRO_GRAVAR,
  type ResultadoRegisto,
} from "./registarLancamento";

type Avisar = ((mensagem: string) => void) | undefined;

export const MSG_EVENTO_JA_NAO_EXISTE = "Este evento já não existe.";

export interface EntradaEvento {
  titulo: string;
  data: IsoDate;
  /** Opcional: `null` grava o evento sem valor. */
  valor: Cents | null;
}

export function registarEvento(
  uid: string,
  e: EntradaEvento,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const titulo = e.titulo.trim();
  if (!titulo) return Promise.resolve({ estado: "invalido", erro: "Descrição obrigatória." });
  return gravar(
    uid,
    () => criarEvento(uid, { titulo, data: e.data, valor: e.valor ?? undefined }),
    "Evento registado",
    avisar,
    MSG_ERRO_GRAVAR,
  );
}

/** Apaga o evento. A confirmação é de quem chama. */
export function apagarEvento(uid: string, id: Id, avisar?: Avisar): Promise<ResultadoRegisto> {
  if (!useEventosStore.getState().itens.some((e) => e.id === id)) {
    return Promise.resolve({ estado: "invalido", erro: MSG_EVENTO_JA_NAO_EXISTE });
  }
  return gravar(uid, () => removerEvento(uid, id), "Evento apagado", avisar, MSG_ERRO_APAGAR);
}
