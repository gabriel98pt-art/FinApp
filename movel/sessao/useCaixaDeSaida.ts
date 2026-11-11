// A caixa de saída para a interface (P3): quantos pacotes esperam para ser enviados e o que o
// servidor recusou (quarentena), sempre da conta com sessão. A fila avisa quando muda.
import { useEffect, useReducer } from "react";
import {
  aoMudarFila,
  lerFila,
  lerQuarentena,
  type EntradaOutbox,
} from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";

export interface EstadoCaixa {
  uid: string;
  pendentes: number;
  quarentena: EntradaOutbox[];
}

/** Sem sessão não há caixa a mostrar (a fila de outra conta nunca se vê). */
export function useCaixaDeSaida(): EstadoCaixa {
  const uid = useAuthStore((s) => s.sessao?.uid) ?? "";
  const [, atualizar] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!uid) return;
    return aoMudarFila(uid, atualizar);
  }, [uid]);
  if (!uid) return { uid, pendentes: 0, quarentena: [] };
  return { uid, pendentes: lerFila(uid).length, quarentena: lerQuarentena(uid) };
}
