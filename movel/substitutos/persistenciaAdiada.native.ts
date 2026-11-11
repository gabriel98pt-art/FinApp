// Substitui `src/stores/persistenciaAdiada.ts` no Metro. A API que a web usa é só
// `persistenciaAdiada`. A fila é esvaziada ao ir para segundo plano (`AppState`),
// o equivalente do `visibilitychange` da web. Guarda os stores persistidos em MMKV.

import { AppState } from "react-native";
import { createJSONStorage } from "zustand/middleware";
import { createMMKV } from "react-native-mmkv";
import { criarStorageAdiado } from "../armazenamento/storageAdiado";

const { storage, flush } = criarStorageAdiado(createMMKV({ id: "finapp-stores" }));

// Extras só da nativa, ainda sem uso (a P2 decide se ficam): o armazém e o `flush` da
// fila. Quem apagar um espelho deve usar este mesmo armazém, porque o `removeItem`
// limpa a fila e o disco e assim nenhum espelho ressuscita depois de apagado.
export const storageDosEspelhos = storage;
export const flushPersistencia = flush;

AppState.addEventListener("change", (estado) => {
  if (estado !== "active") flush();
});

export const persistenciaAdiada = createJSONStorage(() => storage);
