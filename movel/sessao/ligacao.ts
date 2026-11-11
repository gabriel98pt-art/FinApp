// Estado da ligação do Realtime Database (`.info/connected`): só leitura, não grava nada.
import { onValue, ref } from "firebase/database";
import { db } from "@partilhado/services/firebase";

/** Atraso antes de dizer que a ligação caiu: no arranque o banco demora um instante a ligar
 *  e um aviso de «sem ligação» a piscar seria falso. */
export const ATRASO_SEM_LIGACAO_MS = 2500;

/** Avisa `aoMudar(true)` logo que há ligação e `aoMudar(false)` só se continuar sem ela
 *  passado o atraso. Devolve quem pára de observar. */
export function observarLigacao(
  aoMudar: (ligado: boolean) => void,
  atrasoMs = ATRASO_SEM_LIGACAO_MS,
): () => void {
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const reagir = (ligado: boolean) => {
    clearTimeout(temporizador);
    temporizador = undefined;
    if (ligado) aoMudar(true);
    else temporizador = setTimeout(() => aoMudar(false), atrasoMs);
  };
  const parar = onValue(
    ref(db, ".info/connected"),
    (snap) => reagir(snap.val() === true),
    () => reagir(false),
  );
  return () => {
    clearTimeout(temporizador);
    parar();
  };
}
