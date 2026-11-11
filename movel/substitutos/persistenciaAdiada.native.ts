// Substitui `src/stores/persistenciaAdiada.ts` no Metro. A API que a web usa é só
// `persistenciaAdiada`. A fila é esvaziada ao ir para segundo plano (`AppState`),
// o equivalente do `visibilitychange` da web. Guarda os stores persistidos em MMKV.

import { AppState } from "react-native";
import { createJSONStorage } from "zustand/middleware";
import { createMMKV } from "react-native-mmkv";
import { criarStorageAdiado } from "../armazenamento/storageAdiado";

const mmkv = createMMKV({ id: "finapp-stores" });
const { storage, flush } = criarStorageAdiado(mmkv);

// Extras só da nativa, usados por `sessao/`: o armazém e o `flush` da fila. Quem apagar um
// espelho tem de usar este mesmo armazém, porque o `removeItem` limpa a fila e o disco e
// assim nenhum espelho ressuscita depois de apagado.
export const storageDosEspelhos = storage;
export const flushPersistencia = flush;

/** Esvazia o armazém e repõe só as chaves indicadas (as preferências do aparelho, como o tema).
 *  O `clearAll` põe o tamanho lógico a zero (verificado no simulador); os bytes antigos ficam no
 *  ficheiro, dentro da pasta privada da app, até serem reescritos. */
export function esvaziarArmazemMantendo(chaves: string[]): void {
  flush();
  const guardadas = chaves.flatMap((c) => {
    const valor = mmkv.getString(c);
    return valor === undefined ? [] : [[c, valor] as const];
  });
  mmkv.clearAll();
  for (const [chave, valor] of guardadas) mmkv.set(chave, valor);
}

AppState.addEventListener("change", (estado) => {
  if (estado !== "active") flush();
});

export const persistenciaAdiada = createJSONStorage(() => storage);
