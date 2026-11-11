import type { MMKV } from "react-native-mmkv";

/** Mesma forma do `ArmazemOutbox` de `src/services/plataformaOutbox.ts`. */
export interface ArmazemOutbox {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

/** A caixa de saída escreve DIRETO no disco (MMKV é síncrono): nunca pela fila adiada das
 *  stores, porque um registo pendente não pode perder-se se a app fechar antes de a fila ser
 *  esvaziada. */
export function armazemOutbox(mmkv: Pick<MMKV, "set" | "getString" | "remove">): ArmazemOutbox {
  return {
    getItem: (chave) => mmkv.getString(chave) ?? null,
    setItem: (chave, valor) => mmkv.set(chave, valor),
    removeItem: (chave) => void mmkv.remove(chave),
  };
}

type Estado = "active" | "background" | "inactive" | "unknown" | "extension";

/** Liga `cb` ao regresso ao primeiro plano. `ouvir` é o `AppState.addEventListener`. */
export function retomarAoAtivar(
  ouvir: (tipo: "change", f: (estado: Estado) => void) => { remove(): void },
  cb: () => void,
): () => void {
  const sub = ouvir("change", (estado) => {
    if (estado === "active") cb();
  });
  return () => sub.remove();
}
