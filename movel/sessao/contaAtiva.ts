// A que conta pertencem os espelhos guardados no MMKV. Sem esta marca, os dados de A
// ficariam no aparelho se a sessão de A acabasse fora da app (token revogado, reinstalação
// parcial) e B os veria até a sua própria sincronização chegar.
import { mmkvAuth } from "../armazenamento/adaptadorMmkv";
import {
  esvaziarArmazemMantendo,
  flushPersistencia,
  storageDosEspelhos,
} from "../substitutos/persistenciaAdiada.native";
import { limparEspelhos } from "./espelhos";

const CHAVE = "finapp-conta-uid";
/** Preferências do aparelho que ficam no mesmo armazém e sobrevivem à saída da conta. */
const DO_APARELHO = ["finapp-tema", "finapp-cartoes-vista"];

/** Limpa as stores e esvazia o armazém MMKV (com `removeItem` as chaves só ficavam marcadas). */
function limparTudoDaConta(): void {
  limparEspelhos();
  esvaziarArmazemMantendo(DO_APARELHO);
}

export function contaGuardada(): string | null {
  return storageDosEspelhos.getItem(CHAVE);
}

/** Antes de sincronizar `uid`: se os espelhos são de outra conta (ou de ninguém conhecido),
 *  apaga-os. Devolve se apagou. */
export function prepararConta(uid: string): boolean {
  if (contaGuardada() === uid) return false;
  limparTudoDaConta();
  storageDosEspelhos.setItem(CHAVE, uid);
  flushPersistencia();
  return true;
}

/** Sessão terminada: não fica nada da conta no aparelho. */
export function esquecerConta(): void {
  limparTudoDaConta();
  // Também a sessão do Firebase (garante que nada dela fica no armazém depois do `signOut`).
  mmkvAuth.clearAll();
}
