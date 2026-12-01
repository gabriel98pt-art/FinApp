// Estado da sincronização para a interface: ligação, conta preparada e o pedido de «Tentar
// novamente». Só o hook `useSessaoConta` o altera.
import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { useAuthStore } from "@partilhado/stores/authStore";
import { estadoDosEspelhos, guardarEspelhos, observarEspelhos } from "./espelhos";

export type EstadoSync = "a-carregar" | "ok" | "offline" | "erro";

/** Erro manda; depois a ligação (mesmo com dados guardados, avisa que são os do último acesso);
 *  por fim carregar ou estar tudo certo. */
export function estadoSync(
  espelhos: "a-carregar" | "carregados" | "erro",
  ligado: boolean,
): EstadoSync {
  if (espelhos === "erro") return "erro";
  if (!ligado) return "offline";
  return espelhos === "carregados" ? "ok" : "a-carregar";
}

interface SyncEstadoState {
  /** Falso só depois de uns segundos sem ligação (ver `observarLigacao`). */
  ligado: boolean;
  /** Verdadeiro só depois de o banco dizer que está ligado (o `ligado` começa otimista). */
  ligacaoConfirmada: boolean;
  /** Uid cujos espelhos já foram verificados contra a marca da conta (ver `contaAtiva`). */
  contaPreparada: string | null;
  tentativa: number;
  /** Volta a ligar as subscrições sem esvaziar o que está no ecrã. */
  tentarNovamente: () => void;
}

/** O estado dos espelhos antes do reinício: o reinício esvazia-os (limpeza do `syncService`)
 *  e, sem rede, não voltavam a encher. */
let aRepor: (() => void) | null = null;

export function consumirReposicao(): (() => void) | null {
  const repor = aRepor;
  aRepor = null;
  return repor;
}

export const useSyncEstadoStore = create<SyncEstadoState>((set) => ({
  ligado: true,
  ligacaoConfirmada: false,
  contaPreparada: null,
  tentativa: 0,
  tentarNovamente: () => {
    aRepor = guardarEspelhos();
    set((s) => ({ tentativa: s.tentativa + 1 }));
  },
}));

export function useEstadoSync(): EstadoSync {
  const espelhos = useSyncExternalStore(observarEspelhos, estadoDosEspelhos);
  const ligado = useSyncEstadoStore((s) => s.ligado);
  return estadoSync(espelhos, ligado);
}

/** Se o ecrã já pode mostrar a conta: sessão resolvida e, estando autenticado, os espelhos já
 *  verificados. Antes disso um espelho de outra conta podia aparecer por um instante. */
export function useContaPronta(): boolean {
  const status = useAuthStore((s) => s.status);
  const uid = useAuthStore((s) => s.sessao?.uid);
  const contaPreparada = useSyncEstadoStore((s) => s.contaPreparada);
  if (status === "carregando") return false;
  return status === "deslogado" || contaPreparada === uid;
}
