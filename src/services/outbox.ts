// Caixa de saída das gravações de registo (lançamentos, parcelas, faturas, veículo, TVDE,
// fundos, eventos, configuração, desfazer e importação). O RTDB web não tem persistência em
// disco: a fila do SDK vive só em memória, e um registo feito sem rede perdia-se se a app
// fechasse. Na app nativa, cada gravação escreve-se PRIMEIRO no aparelho (MMKV, por uid) e só
// depois vai ao servidor; sai da caixa quando o servidor confirma.
//
// Só a nativa a liga: na web e na app Capacitor `armazem()` é null e `gravarPatch` faz um
// `update` direto, igual ao que os serviços faziam antes (ver `plataformaOutbox.ts`).
//
// Todas as escritas são `update` multi-caminho com os ids gerados no cliente ANTES de gravar
// (`push().key`, sem rede): reenviar o mesmo pacote dá sempre o mesmo resultado, nunca duplica.
// Remoções e Desfazer passam por aqui (como `null`/valores), na mesma fila: sem isso, apagar ou
// desfazer um registo pendente ressuscitava-o no reenvio.
//
// «Última escrita ganha»: um pendente velho, reenviado horas depois, pisa o que outro aparelho
// tenha escrito entretanto nos mesmos caminhos. É o preço de poder registar sem rede; os pacotes
// são pequenos e por registo (o desfazer envia só as folhas que mudaram, ver
// `utils/dados/diferencaEstados.ts`). Um pacote que edita um registo que foi apagado entretanto
// noutro aparelho RESSUSCITA o registo inteiro (o pacote reescreve-o por completo); é um limite
// conhecido, igual ao da fila do SDK mas com uma janela maior.
//
// Contas: a fila e a quarentena são POR UID e sobrevivem a sair da conta (nada se perde). Só se
// reenvia a fila do uid que tem a sessão ativa: a conta B nunca envia nem vê os pacotes da A, e
// ao entrar outra vez na A seguem. Apagar a conta limpa-as (`descartarCaixa`).
//
// A caixa nunca se apaga em silêncio. Uma recusa definitiva não apaga a entrada: move-a para a
// quarentena (sem limite: só entram recusas, que são raras e pequenas). `permission_denied` só é
// definitivo com a sessão do dono: token expirado ou escrita depois de sair da conta também
// chegam assim, e essas entradas ficam para a próxima sessão.

import { goOffline, goOnline, onValue, ref, remove, set, update } from "firebase/database";
import { auth, db } from "./firebase";
import { localAtual } from "./localAtual";
import { aoRetomar, armazem } from "./plataformaOutbox";
import { registrarErro } from "./erroService";
import { mostrarToast } from "../stores/toastStore";
import {
  MSG_RECUSADO,
  MSG_SEM_REDE,
  mensagemDeErroDados,
  recusaDefinitiva,
} from "../utils/dados/erroDados";
import { esperarAte } from "../utils/dados/esperarAte";
import { semIndefinidos } from "../utils/dados/semIndefinidos";

/** Caminhos relativos a `users/{uid}/fin_v5`; `null` apaga. */
export type Patch = Record<string, unknown>;

export interface EntradaOutbox {
  id: string;
  criadoEm: number;
  patch: Patch;
}

/** A app tem caixa de saída durável (só a nativa). */
export const filaDuravelAtiva = () => armazem() !== null;

export const raizConta = (uid: string) => `users/${uid}/fin_v5`;

const chaveDe = (uid: string) => `finapp_outbox_${uid}`;
const chaveQuarentena = (uid: string) => `finapp_outbox_quarentena_${uid}`;
/** Cópias do conteúdo bruto de uma chave que não se conseguiu ler por inteiro (ver `ler`). */
const chaveCopias = (uid: string) => `finapp_outbox_copias_${uid}`;

/** Aviso quando uma operação que não pode ir para a fila (ver `exigirRede`) é pedida sem ligação. */
export const MSG_FILA_PENDENTE = "Ainda há registos por enviar. Tente de novo daqui a pouco.";
const MSG_SEM_ARMAZEM =
  "Não foi possível guardar no telemóvel. Mantenha a app aberta até o registo ser enviado.";
const MSG_SEM_ARMAZEM_QUARENTENA =
  "Um registo foi recusado pelo servidor e o telemóvel não conseguiu pô-lo de parte. Libertar espaço e voltar a abrir a app.";
const MSG_SEM_ARMAZEM_DESCARTE =
  "Não foi possível guardar a alteração no telemóvel. O registo continua na caixa de saída.";
const MSG_PATCH_INVALIDO = "Dados inválidos: não foi possível guardar.";
export const MSG_CONTA_A_APAGAR = "A conta está a ser apagada. Nada mais é gravado.";

/** Contas a apagar neste processo (só memória). Depois de `descartarCaixa` e até o `deleteUser`
 *  responder, um registo novo entraria na caixa e o seu `update` seria pedido DEPOIS do `remove`:
 *  o servidor recriava parte de `users/{uid}` e, sem login, ficava órfã. Reabrir a app limpa o
 *  conjunto, que é o certo: se a conta já foi apagada não há nada a gravar, e se não, volta a gravar. */
const contasAApagar = new Set<string>();
const recusarSeAApagar = (uid: string) => {
  if (contasAApagar.has(uid)) throw new Error(MSG_CONTA_A_APAGAR);
};

/** Volta a deixar gravar a conta (o `remove` falhou: os dados ficaram). */
export function libertarEscritas(uid: string) {
  contasAApagar.delete(uid);
}

/** Entradas com um envio em curso nesta sessão, com a promessa desse envio: o reenvio não as
 *  repete (o envio original já está na fila do SDK). */
const emVoo = new Map<string, Promise<void>>();
let contador = 0;

function registarFalhaLocal(uid: string, err: unknown) {
  void registrarErro(uid, {
    mensagem: `Caixa de saída: ${err instanceof Error ? err.message : String(err)}`,
    url: localAtual(),
    timestamp: Date.now(),
  });
}

function ehEntrada(x: unknown): x is EntradaOutbox {
  const e = x as Partial<EntradaOutbox> | null;
  return (
    !!e &&
    typeof e.id === "string" &&
    typeof e.criadoEm === "number" &&
    typeof e.patch === "object" &&
    e.patch !== null &&
    !Array.isArray(e.patch)
  );
}

/** Guarda uma cópia do texto bruto de uma chave ilegível ou com entradas inválidas ANTES de a
 *  gravação seguinte a sobrescrever: assim nada do que lá estava se perde em silêncio. Nunca se
 *  apaga (só `descartarCaixa`). */
function guardarCopiaBruta(uid: string, chave: string, bruto: string): boolean {
  const a = armazem();
  if (!a) return false;
  try {
    const parsed: unknown = JSON.parse(a.getItem(chaveCopias(uid)) ?? "[]");
    const copias = Array.isArray(parsed) ? parsed : [];
    if (copias.some((c) => c?.chave === chave && c?.bruto === bruto)) return false;
    a.setItem(
      chaveCopias(uid),
      JSON.stringify([...copias, { chave, bruto, guardadoEm: Date.now() }]),
    );
    return true;
  } catch (err) {
    registarFalhaLocal(uid, err);
    return false;
  }
}

/** As cópias brutas guardadas por `guardarCopiaBruta` (para diagnóstico e recuperação à mão). */
export function lerCopiasBrutas(uid: string): { chave: string; bruto: string }[] {
  try {
    const parsed: unknown = JSON.parse(armazem()?.getItem(chaveCopias(uid)) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    registarFalhaLocal(uid, err);
    return [];
  }
}

function ler(uid: string, chave: string): EntradaOutbox[] {
  const a = armazem();
  if (!a) return [];
  let bruto: string | null = null;
  try {
    bruto = a.getItem(chave);
    if (!bruto) return [];
    const lista: unknown = JSON.parse(bruto);
    if (!Array.isArray(lista)) throw new Error("a caixa não tem uma lista");
    const validas = lista.filter(ehEntrada);
    // Entradas que não são entradas: ficam fora da lista, mas o texto original guarda-se antes de a
    // próxima gravação o substituir.
    if (validas.length !== lista.length && guardarCopiaBruta(uid, chave, bruto)) {
      registarFalhaLocal(uid, new Error("a caixa tinha entradas inválidas (cópia guardada)"));
    }
    return validas;
  } catch (err) {
    // Só regista na primeira vez que vê este texto (lê-se a caixa muitas vezes).
    if (!bruto || guardarCopiaBruta(uid, chave, bruto)) registarFalhaLocal(uid, err);
    return [];
  }
}

/** A fila do uid, por ordem de chegada. */
export const lerFila = (uid: string) => ler(uid, chaveDe(uid));
/** As entradas recusadas em definitivo, guardadas em vez de apagadas. */
export const lerQuarentena = (uid: string) => ler(uid, chaveQuarentena(uid));
/** Quantos pacotes do uid ainda não foram confirmados pelo servidor. */
export const contarPendentes = (uid: string) => lerFila(uid).length;

/** Quem quer saber quando a fila de um uid muda (ver `aoMudarFila`). */
const ouvintes = new Set<{ uid: string; cb: () => void }>();

/** Avisa `cb` sempre que a fila do uid muda: grava, confirma, tira ou põe em quarentena.
 *  Devolve a função que desliga. */
export function aoMudarFila(uid: string, cb: () => void): () => void {
  const ouvinte = { uid, cb };
  ouvintes.add(ouvinte);
  return () => {
    ouvintes.delete(ouvinte);
  };
}

/** Um ouvinte que lança nunca pode estragar a gravação nem o envio: regista-se. */
function avisarOuvintes(uid: string) {
  for (const o of [...ouvintes]) {
    if (o.uid !== uid) continue;
    try {
      o.cb();
    } catch (err) {
      registarFalhaLocal(uid, err);
    }
  }
}

/** Escreve a lista; devolve false se o aparelho recusou (cheio, bloqueado). */
function guardar(uid: string, chave: string, lista: EntradaOutbox[]): boolean {
  const a = armazem();
  if (!a) return true;
  try {
    if (lista.length === 0) a.removeItem(chave);
    else a.setItem(chave, JSON.stringify(lista));
    return true;
  } catch (err) {
    registarFalhaLocal(uid, err);
    return false;
  } finally {
    if (chave === chaveDe(uid)) avisarOuvintes(uid);
  }
}

function tirar(uid: string, id: string) {
  guardar(
    uid,
    chaveDe(uid),
    lerFila(uid).filter((e) => e.id !== id),
  );
}

/** Recusa definitiva: sai da fila mas guarda-se, para nunca haver perda em silêncio. */
function poremQuarentena(uid: string, entrada: EntradaOutbox) {
  // Já tratada por outro envio da mesma entrada (reenvios repetidos).
  if (!lerFila(uid).some((e) => e.id === entrada.id)) return;
  // Só sai da fila depois de a quarentena estar guardada. Se o aparelho recusar (cheio), a entrada
  // fica na fila, o erro vai para `erros_app` (em `guardar`) e o utilizador é avisado.
  if (!guardar(uid, chaveQuarentena(uid), [...lerQuarentena(uid), entrada])) {
    mostrarToast(MSG_SEM_ARMAZEM_QUARENTENA);
    return;
  }
  tirar(uid, entrada.id);
}

/** O utilizador desistiu de uma entrada recusada: só aqui (e em `descartarCaixa`) é que a
 *  quarentena perde coisas, e só por ação explícita. Devolve false (e avisa) se o aparelho não
 *  conseguir guardar a alteração: a entrada continua na quarentena. */
export function descartarDaQuarentena(uid: string, id: string): boolean {
  const ok = guardar(
    uid,
    chaveQuarentena(uid),
    lerQuarentena(uid).filter((e) => e.id !== id),
  );
  if (!ok) mostrarToast(MSG_SEM_ARMAZEM_DESCARTE);
  avisarOuvintes(uid);
  return ok;
}

/** «Tentar de novo» numa entrada recusada: volta ao FIM da fila (é uma escrita nova, não pisa as
 *  que entraram depois) e reenvia logo. Primeiro entra na fila e só depois sai da quarentena:
 *  se o aparelho recusar guardar, a entrada continua onde estava. Se sair da quarentena falhar,
 *  desfaz-se a entrada na fila (nunca fica nas duas) e avisa. Se o servidor a recusar outra vez,
 *  `poremQuarentena` devolve-a à quarentena e o aviso do costume aparece. Devolve false quando
 *  não chegou a reenviar. */
export async function recolocarDaQuarentena(uid: string, id: string): Promise<boolean> {
  const entrada = lerQuarentena(uid).find((e) => e.id === id);
  if (!entrada) return false;
  if (!guardar(uid, chaveDe(uid), [...lerFila(uid), entrada])) {
    mostrarToast(MSG_SEM_ARMAZEM);
    return false;
  }
  // Já avisa por si; se falhar, a entrada está na fila E na quarentena: tira-se da fila.
  if (!descartarDaQuarentena(uid, id)) {
    tirar(uid, id);
    return false;
  }
  await reenviarPendentes(uid);
  return true;
}

/** Apagar a conta: some a fila e a quarentena do uid (dados financeiros não ficam no aparelho e
 *  nenhum pendente recria `users/{uid}`). */
export function descartarCaixa(uid: string) {
  contasAApagar.add(uid);
  guardar(uid, chaveDe(uid), []);
  guardar(uid, chaveQuarentena(uid), []);
  armazem()?.removeItem(chaveCopias(uid));
}

const sessaoDoDono = (uid: string) => auth.currentUser?.uid === uid;

function enviar(uid: string, entrada: EntradaOutbox): Promise<void> {
  const envio = (async () => {
    try {
      await update(ref(db, raizConta(uid)), entrada.patch);
      tirar(uid, entrada.id);
    } catch (err) {
      if (recusaDefinitiva(err, sessaoDoDono(uid))) poremQuarentena(uid, entrada);
      throw err;
    }
  })();
  emVoo.set(entrada.id, envio);
  // Terminado (bem ou mal) deixa de estar em curso, salvo se um reenvio o substituiu.
  const solto = () => {
    if (emVoo.get(entrada.id) === envio) emVoo.delete(entrada.id);
  };
  envio.then(solto, solto);
  return envio;
}

/** Os envios saem pela ordem da fila. Se alguma entrada ficou para trás (falha de rede, app
 *  reaberta), reenvia-se dela em diante, incluindo as que já estão em curso: assim um pendente
 *  velho nunca fica a pisar uma escrita mais nova (a última a chegar ao servidor é sempre a mais
 *  recente). É idempotente. */
function aEnviar(fila: EntradaOutbox[]): EntradaOutbox[] {
  const primeira = fila.findIndex((e) => !emVoo.has(e.id));
  return primeira < 0 ? [] : fila.slice(primeira);
}

/** Despacha o lote. Sem chamador à espera (`excepto`), uma recusa definitiva é registada e
 *  avisada; uma falha de rede deixa a entrada na caixa. */
function despachar(
  uid: string,
  lote: EntradaOutbox[],
  excepto?: string,
): Map<string, Promise<void>> {
  const envios = new Map<string, Promise<void>>();
  for (const e of lote) {
    // Uma entrada já em curso tem quem trate o seu erro (o chamador original ou um reenvio
    // anterior): reenviá-la não avisa uma segunda vez.
    const jaEmCurso = emVoo.has(e.id);
    const envio = enviar(uid, e);
    envios.set(e.id, envio);
    if (e.id === excepto || jaEmCurso) continue;
    envio.catch((err: unknown) => {
      if (!recusaDefinitiva(err, sessaoDoDono(uid))) return;
      registarFalhaLocal(uid, err);
      mostrarToast(mensagemDeErroDados(err, MSG_RECUSADO));
    });
  }
  return envios;
}

/** Só JSON: sem `undefined`, `NaN`, datas nem funções. O que o SDK rejeitaria (e, pior, o que o
 *  JSON deformaria: `NaN` vira `null`, que no RTDB APAGA) não entra na caixa. */
function ehJsonValido(v: unknown): boolean {
  if (v === null || typeof v === "string" || typeof v === "boolean") return true;
  if (typeof v === "number") return Number.isFinite(v);
  if (Array.isArray(v)) return v.every(ehJsonValido);
  if (Object.prototype.toString.call(v) === "[object Object]")
    return Object.values(v as object).every(ehJsonValido);
  return false;
}

/** O ponto de escrita dos registos. Na nativa guarda o pacote no aparelho antes de o enviar e
 *  devolve a promessa do envio (quem chama trata os erros: ver `gravarComLimite`). Na web (sem
 *  caixa) é um `update` direto, igual ao que os serviços sempre fizeram.
 *
 *  `sub` é o ramo da conta a que as chaves do pacote são relativas (ex.: `cfg`, `tvde/cfg`); sem
 *  ele são relativas a `fin_v5`. A caixa guarda sempre as chaves já completas. */
export function gravarPatch(uid: string, patch: Patch, sub = ""): Promise<void> {
  if (contasAApagar.has(uid)) return Promise.reject(new Error(MSG_CONTA_A_APAGAR));
  if (!armazem()) return update(ref(db, sub ? `${raizConta(uid)}/${sub}` : raizConta(uid)), patch);

  const limpo = semIndefinidos(patch);
  if (Object.keys(limpo).length === 0) return Promise.resolve();
  if (!ehJsonValido(limpo)) throw new Error(MSG_PATCH_INVALIDO);
  const completo = sub
    ? Object.fromEntries(Object.entries(limpo).map(([k, v]) => [`${sub}/${k}`, v]))
    : limpo;
  const entrada: EntradaOutbox = {
    id: `${Date.now().toString(36)}-${++contador}-${Math.random().toString(36).slice(2, 6)}`,
    criadoEm: Date.now(),
    // Cópia profunda: o chamador pode mexer no objeto depois sem alterar o que ficou guardado.
    patch: JSON.parse(JSON.stringify(completo)) as Patch,
  };
  const fila = [...lerFila(uid), entrada];
  // Se o aparelho não guardar, o envio segue só em memória e o utilizador é avisado.
  if (!guardar(uid, chaveDe(uid), fila)) mostrarToast(MSG_SEM_ARMAZEM);
  return despachar(uid, aEnviar(fila), entrada.id).get(entrada.id) ?? Promise.resolve();
}

/** Grava (ou, com `null`, apaga) UM valor num caminho relativo a `fin_v5`. Na nativa é um pacote
 *  como qualquer outro; na web mantém o `set`/`remove` que os serviços sempre usaram. */
export function gravarValor(uid: string, caminho: string, valor: unknown): Promise<void> {
  if (contasAApagar.has(uid)) return Promise.reject(new Error(MSG_CONTA_A_APAGAR));
  if (armazem()) return gravarPatch(uid, { [caminho]: valor });
  const r = ref(db, `${raizConta(uid)}/${caminho}`);
  return valor === null ? remove(r) : set(r, valor);
}

/** Reenvia, por ordem, o que ficou na caixa do uid (ver `aEnviar`). Só com a sessão do dono. */
export async function reenviarPendentes(uid: string): Promise<void> {
  if (contasAApagar.has(uid) || !sessaoDoDono(uid)) return;
  await Promise.allSettled(despachar(uid, aEnviar(lerFila(uid))).values());
}

/** Quanto `reconectarAgora` espera pelo reenvio. Uma entrada que o servidor não confirma fica
 *  pendurada; quem espera não pode ficar preso nela. */
export const LIMITE_RECONEXAO_MS = 1000;

/** Reinicia a ligação do RTDB (`goOffline` + `goOnline`) para saltar a espera do backoff (as
 *  escritas em fila do SDK mantêm-se e seguem logo) e reenvia a caixa do uid, esperando até
 *  `LIMITE_RECONEXAO_MS`. Passado o limite o reenvio continua em segundo plano e as falhas ficam
 *  tratadas em `despachar`. */
export async function reconectarAgora(uid: string): Promise<void> {
  goOffline(db);
  goOnline(db);
  await esperarAte(reenviarPendentes(uid), LIMITE_RECONEXAO_MS);
}

// ---- Ligação ao banco (`.info/connected`) ----
// Só a nativa a observa (em `iniciarReenvio`). Serve para dizer «guardado no telemóvel» em vez
// de «registado» e para recusar, com aviso, o que não pode esperar na fila.

let ligado: boolean | null = null;
const ouvintesLigacao = new Set<() => void>();

function definirLigado(valor: boolean) {
  ligado = valor;
  for (const cb of [...ouvintesLigacao]) cb();
}

/** true/false quando se sabe; null enquanto a ligação não foi observada (ou na web). */
export const estaLigado = () => ligado;

/** Quanto `exigirRede` espera por uma ligação que acabou de arrancar ou por a fila esvaziar. */
export const LIMITE_LIGACAO_MS = 1500;
export const LIMITE_FILA_MS = 4000;

function aguardar(pronto: () => boolean, subscrever: (cb: () => void) => () => void, ms: number) {
  if (pronto()) return Promise.resolve(true);
  return new Promise<boolean>((resolver) => {
    let desligar = () => {};
    const fim = (r: boolean) => {
      clearTimeout(temporizador);
      desligar();
      resolver(r);
    };
    const temporizador = setTimeout(() => fim(false), ms);
    desligar = subscrever(() => {
      if (pronto()) fim(true);
    });
  });
}

/** Operações que NÃO podem ir para a fila durável: as que dependem do valor que está no servidor
 *  (somar a um fundo: repetir somaria duas vezes), reescrevem muita coisa a partir do que o
 *  ecrã vê (mudar nomes em todos os lançamentos, restaurar cópias) ou são perigosas de repetir
 *  mais tarde. Pedem rede e a fila vazia (um fundo criado sem rede ainda não existe no servidor);
 *  sem isso recusam com uma mensagem clara em vez de ficarem presas. Na web é um não-fazer-nada. */
export async function exigirRede(uid: string): Promise<void> {
  recusarSeAApagar(uid);
  if (!armazem()) return;
  const comLigacao = await aguardar(
    () => ligado === true,
    (cb) => {
      ouvintesLigacao.add(cb);
      return () => ouvintesLigacao.delete(cb);
    },
    LIMITE_LIGACAO_MS,
  );
  if (!comLigacao) throw new Error(MSG_SEM_REDE);
  const semPendentes = await aguardar(
    () => lerFila(uid).length === 0,
    (cb) => aoMudarFila(uid, cb),
    LIMITE_FILA_MS,
  );
  if (!semPendentes) throw new Error(MSG_FILA_PENDENTE);
}

/** Reenvio no arranque da sessão, quando a ligação ao banco volta e quando a app volta ao
 *  primeiro plano. Neste último caso, e só
 *  se há pendentes, reinicia a ligação do RTDB para saltar a espera do backoff. Também observa a
 *  ligação ao banco. Devolve a função que desliga tudo. */
export function iniciarReenvio(uid: string): () => void {
  const retomar = () => {
    if (lerFila(uid).length === 0) return;
    void reconectarAgora(uid);
  };
  void reenviarPendentes(uid);
  const pararLigacao = onValue(
    ref(db, ".info/connected"),
    (snap) => {
      const comLigacao = snap.val() === true;
      definirLigado(comLigacao);
      // A ligação (re)apareceu: o que ficou para trás por uma falha passageira segue agora.
      if (comLigacao && lerFila(uid).length > 0) void reenviarPendentes(uid);
    },
    () => definirLigado(false),
  );
  const pararRetomar = aoRetomar(retomar, (err) => registarFalhaLocal(uid, err));
  return () => {
    pararLigacao();
    pararRetomar();
    ligado = null;
  };
}
