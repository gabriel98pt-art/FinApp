// Substitui `src/services/firebase.ts` no Metro (ver metro.config.js). Mesma
// API (`firebaseApp`, `auth`, `db`); muda só a persistência da sessão: MMKV em
// vez de IndexedDB/localStorage.

import { initializeApp } from "firebase/app";
import { getReactNativePersistence, inMemoryPersistence, initializeAuth } from "firebase/auth";
import { connectDatabaseEmulator, getDatabase } from "firebase/database";
import { firebaseConfig } from "@partilhado/services/firebaseConfig";
import { adaptadorMmkv, mmkvAuth } from "../armazenamento/adaptadorMmkv";
import { idiomaEfetivoAgora, useIdiomaStore } from "../idioma/idioma";
import { demoLigado } from "../sessao/modoDemo";

export const firebaseApp = initializeApp(firebaseConfig);

// Modo demo: sessão só em memória, para a sessão real guardada não aparecer nem ser apagada.
export const auth = initializeAuth(firebaseApp, {
  persistence: demoLigado()
    ? inMemoryPersistence
    : getReactNativePersistence(adaptadorMmkv(mmkvAuth)),
});
// E-mails do Firebase (recuperar a senha) no idioma da app; segue a escolha em Definições.
const seguirIdioma = () => {
  auth.languageCode = idiomaEfetivoAgora();
};
seguirIdioma();
useIdiomaStore.subscribe(seguirIdioma);
export const db = getDatabase(firebaseApp);
// Modo demo: o banco aponta para uma porta do próprio aparelho onde nada responde. Qualquer escrita,
// venha de que serviço vier, fica presa ali e nunca chega ao Firebase.
if (demoLigado()) connectDatabaseEmulator(db, "127.0.0.1", 9);
