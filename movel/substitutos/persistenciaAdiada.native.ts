// Substitui `src/stores/persistenciaAdiada.ts` no Metro. Mesma API
// (`persistenciaAdiada`, `flushPersistencia`). A fila é esvaziada ao ir para
// segundo plano (`AppState`), o equivalente do `visibilitychange` da web.
// Guarda os stores persistidos em MMKV e partilha a fila com `donoDosEspelhos.native.ts`.

import { AppState } from "react-native";
import { createJSONStorage } from "zustand/middleware";
import { createMMKV } from "react-native-mmkv";
import { criarStorageAdiado } from "../armazenamento/storageAdiado";

const { storage, flush } = criarStorageAdiado(createMMKV({ id: "finapp-stores" }));

// Exportado para `donoDosEspelhos.native.ts` usar a MESMA fila: o `removeItem`
// limpa a fila e o disco, por isso nenhum espelho ressuscita depois de apagado.
export const storageDosEspelhos = storage;
export const flushPersistencia = flush;

AppState.addEventListener("change", (estado) => {
  if (estado !== "active") flush();
});

export const persistenciaAdiada = createJSONStorage(() => storage);
