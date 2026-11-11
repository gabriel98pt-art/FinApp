// Substitui `src/services/firebase.ts` no Metro (ver metro.config.js). Mesma
// API (`firebaseApp`, `auth`, `db`); muda só a persistência da sessão: MMKV em
// vez de IndexedDB/localStorage.

import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getDatabase } from "firebase/database";
import { firebaseConfig } from "@partilhado/services/firebaseConfig";
import { adaptadorMmkv, mmkvAuth } from "../armazenamento/adaptadorMmkv";

export const firebaseApp = initializeApp(firebaseConfig);

export const auth = initializeAuth(firebaseApp, {
  persistence: getReactNativePersistence(adaptadorMmkv(mmkvAuth)),
});
export const db = getDatabase(firebaseApp);
