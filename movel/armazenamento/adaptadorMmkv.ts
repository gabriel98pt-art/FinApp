import type { ReactNativeAsyncStorage } from "firebase/auth";
import { createMMKV, type MMKV } from "react-native-mmkv";

/** Parte do MMKV que o adaptador usa (facilita o teste). */
export type ArmazemMmkv = Pick<MMKV, "set" | "getString" | "remove">;

/** Dá ao `getReactNativePersistence` do Firebase Auth a interface assíncrona
 *  que ele espera, sobre um MMKV (síncrono). A sessão fica no armazém do
 *  aparelho, na pasta privada da app. */
export function adaptadorMmkv(armazem: ArmazemMmkv): ReactNativeAsyncStorage {
  return {
    setItem: async (chave, valor) => {
      armazem.set(chave, valor);
    },
    getItem: async (chave) => armazem.getString(chave) ?? null,
    removeItem: async (chave) => {
      armazem.remove(chave);
    },
  };
}

/** Armazém só da sessão do Auth (as stores usam outro, em `persistenciaAdiada`). */
export const mmkvAuth = createMMKV({ id: "finapp-auth" });
