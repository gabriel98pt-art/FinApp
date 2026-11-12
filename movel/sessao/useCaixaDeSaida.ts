// A caixa de saída para a interface (P3): quantos pacotes esperam para ser enviados e o que o
// servidor recusou (quarentena), sempre da conta com sessão. A fila avisa quando muda.
import { useEffect, useMemo, useReducer } from "react";
import {
  aoMudarFila,
  lerCopiasBrutas,
  lerFila,
  lerQuarentena,
  type EntradaOutbox,
} from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";

export interface EstadoCaixa {
  uid: string;
  pendentes: number;
  quarentena: EntradaOutbox[];
  /** Quantas cópias brutas há (textos que a caixa não conseguiu ler); contam para a exportação. */
  copias: number;
}

/** Sem sessão não há caixa a mostrar (a fila de outra conta nunca se vê). */
export function useCaixaDeSaida(): EstadoCaixa {
  const uid = useAuthStore((s) => s.sessao?.uid) ?? "";
  const [versao, atualizar] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!uid) return;
    return aoMudarFila(uid, atualizar);
  }, [uid]);
  const pendentes = uid ? lerFila(uid).length : 0;
  const quarentena = uid ? lerQuarentena(uid) : [];
  // Depois da fila e da quarentena: é ler uma caixa ilegível que cria a cópia. Só se relê quando a
  // fila avisa (uma chave de cópias estragada registaria um erro a cada desenho).
  const copias = useMemo(() => {
    void versao; // a mudança da fila é o que pede a releitura
    return uid ? lerCopiasBrutas(uid).length : 0;
  }, [uid, versao]);
  return { uid, pendentes, quarentena, copias };
}
