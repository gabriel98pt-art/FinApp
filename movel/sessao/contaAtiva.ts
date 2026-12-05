// A que conta pertencem os espelhos guardados no MMKV. Sem esta marca, os dados de A
// ficariam no aparelho se a sessão de A acabasse fora da app (token revogado, reinstalação
// parcial) e B os veria até a sua própria sincronização chegar.
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import { CHAVE_IDIOMA } from "../idioma/idioma";
import { CHAVE_TEMA_ESCOLHIDO } from "../temaEscolhido";
import { mmkvAuth } from "../armazenamento/adaptadorMmkv";
import { useFicheiroRecebidoStore } from "../navegacao/ficheiroRecebido";
import { usePedidoRegistoStore } from "../navegacao/pedidoRegisto";
import {
  esvaziarArmazemMantendo,
  flushPersistencia,
  storageDosEspelhos,
} from "../substitutos/persistenciaAdiada.native";
import { limparEspelhos } from "./espelhos";

const CHAVE = "finapp-conta-uid";
/** Preferências do aparelho que ficam no mesmo armazém e sobrevivem à saída da conta. */
const DO_APARELHO = ["finapp-tema", CHAVE_TEMA_ESCOLHIDO, "finapp-cartoes-vista", CHAVE_IDIOMA];

/** Limpa as stores e esvazia o armazém MMKV (com `removeItem` as chaves só ficavam marcadas). */
function limparTudoDaConta(): void {
  limparEspelhos();
  esvaziarArmazemMantendo(DO_APARELHO);
}

// A última conta com sessão NESTA execução da app. Serve para o link do registo (P4g): um link aberto
// no ecrã de login espera pela primeira pessoa que entrar (arranque a frio: ninguém teve sessão ainda),
// mas não pode abrir na conta B depois de A ter saído: o pedido de A não atravessa a troca.
let ultimaConta: string | null = null;
/** Só para os testes: esquece as contas desta execução. */
export function reiniciarMemoriaDeContas(): void {
  ultimaConta = null;
}

/** O link do registo, o ficheiro recebido (que se apaga) e o toque num aviso não atravessam a
 *  troca de conta. */
function descartarPedidos(): void {
  usePedidoRegistoStore.getState().descartar();
  useFicheiroRecebidoStore.getState().descartar();
  usePedidoLembretesStore.getState().limpar();
}

export function contaGuardada(): string | null {
  return storageDosEspelhos.getItem(CHAVE);
}

/** Antes de sincronizar `uid`: se os espelhos são de outra conta (ou de ninguém conhecido),
 *  apaga-os. Devolve se apagou. */
export function prepararConta(uid: string): boolean {
  if (ultimaConta !== null && ultimaConta !== uid) descartarPedidos();
  ultimaConta = uid;
  if (contaGuardada() === uid) return false;
  limparTudoDaConta();
  storageDosEspelhos.setItem(CHAVE, uid);
  flushPersistencia();
  return true;
}

/** Sessão terminada: não fica nada da conta no aparelho. */
export function esquecerConta(): void {
  // Sair de uma conta com sessão leva consigo o pedido de link que esperava. (Sem sessão desde o
  // arranque não há nada a esquecer e o pedido do link, a frio, espera pelo login.)
  if (ultimaConta !== null) descartarPedidos();
  limparTudoDaConta();
  // Também a sessão do Firebase (garante que nada dela fica no armazém depois do `signOut`).
  mmkvAuth.clearAll();
}
