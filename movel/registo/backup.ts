// Backup da conta na nativa (P9h): exportar o JSON e partilhá-lo, ler um ficheiro escolhido e
// restaurá-lo, e repor os dados de antes da última restauração. Os serviços da web
// (`backupService`) NÃO mudam: a validação, a cópia de segurança e o `set` são deles.
//
// ZONA FRÁGIL: restaurar substitui a conta inteira. As defesas, por ordem:
//  - o ficheiro valida-se POR INTEIRO antes de qualquer pergunta (`validarArquivoBackup`) e o
//    serviço volta a validá-lo;
//  - duas confirmações (o resumo na folha e o alerta a vermelho daqui);
//  - rede primeiro; escrita direta, nunca pela caixa de saída (um pacote antigo reenviado depois do
//    `set` misturava duas contas); o serviço pede `exigirRede` e grava a cópia de segurança ANTES do
//    `set` (se ela falhar, nada muda);
//  - depois de restaurar ou repor, a pilha do desfazer recomeça: sem isso «Desfazer» calculava a
//    diferença entre a conta nova e o estado antigo e metia na caixa um pacote que desfazia metade;
//  - o rascunho da importação também recomeça (as linhas voltam ao início, o texto colado fica):
//    guarda duplicatas calculadas contra a conta ANTIGA e contas e ids que o backup pode não ter.
//
// O `get` da raiz (`fin_v5`) vai ao SERVIDOR, tanto ao exportar como na cópia de segurança: o SDK só
// devolve a cópia guardada quando há um ouvinte no próprio caminho ou acima (conferido em
// `repoGetValue` e `syncTreeGetServerValue` de `@firebase/database`, versões 1.1.3 e 1.1.5).
// NUNCA pôr um ouvinte em `fin_v5` ou `users/{uid}`: o `get` do backup passaria a devolver a cópia do
// ouvinte. E sem ligação o `get` NÃO falha: fica à espera para sempre. Por isso a exportação, tal
// como a restauração, espera no máximo 15 s (`limiteDaResposta`).
//
// O ficheiro do backup tem todos os dados da conta: vive só em `cache/backup/`, apaga-se ANTES de
// escrever (sobras de uma partilha interrompida) e DEPOIS de partilhar, e nem o conteúdo nem o nome
// vão para logs ou `erros_app` (só o tipo do erro).
import { adaptarAoIdioma } from "../idioma/idioma";
import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { registrarErro } from "@partilhado/services/erroService";
import { lerQuarentena } from "@partilhado/services/outbox";
import {
  exportarBackup,
  importarBackup,
  restaurarSnapshotDeSeguranca,
  validarArquivoBackup,
  type ResumoBackup,
} from "@partilhado/services/backupService";
import { restaurarCopiaAntesDaContagem } from "@partilhado/services/contagemService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { esperarAte } from "@partilhado/utils/dados/esperarAte";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { flushPersistencia } from "../substitutos/persistenciaAdiada.native";
import { esperarResposta, limiteDaResposta } from "./registarFaturas";
import { semRede } from "./registarVeiculo";

/** shortcut: 20 MB, uma estimativa. Uma conta com anos de lançamentos e a foto (até 42 000
 *  caracteres) fica muito abaixo; o limite do RTDB para uma escrita do SDK (256 MB) não pesa. Subir
 *  se um backup real passar de 10 MB. */
export const BACKUP_MAX_BYTES = 20 * 1024 * 1024;

export const MSG_BACKUP_EM_CURSO = "Há um pedido de backup em curso. Aguarde.";
export const MSG_BACKUP_GRANDE = "O ficheiro é grande demais para um backup (máximo 20 MB).";
export const MSG_ERRO_LER_BACKUP = "Não foi possível ler o ficheiro.";
export const MSG_ERRO_EXPORTAR = "Não foi possível exportar.";
export const MSG_SEM_PARTILHA = "Não é possível partilhar neste aparelho.";
export const MSG_SEM_RESPOSTA_EXPORTAR = "Sem resposta do servidor. Tente exportar outra vez.";
export const MSG_SEM_RESPOSTA_RESTAURAR =
  "Sem resposta do servidor. Confira os dados antes de restaurar outra vez.";
export const MSG_SEM_RESPOSTA_REPOR =
  "Sem resposta do servidor. Confira os dados antes de repor outra vez.";
export const MSG_ERRO_RESTAURAR = "Não foi possível restaurar o backup.";
export const MSG_ERRO_REPOR = "Não foi possível repor os dados de antes.";
export const MSG_ERRO_COPIA_CONTAGEM = "Não foi possível restaurar a cópia.";
export const MSG_SEM_RESPOSTA_COPIA_CONTAGEM =
  "Sem resposta do servidor. Confira os dados antes de restaurar outra vez.";
export const PERGUNTA_COPIA_CONTAGEM =
  "Voltar aos dados de antes da contagem nova do cartão?\nSó pode fazer isto uma vez. Os dados atuais ficam guardados e recuperam-se com «Repor os dados de antes», enquanto não restaurar outra cópia.";

export const PERGUNTA_RESTAURAR =
  "Restaurar este backup?\nOs dados atuais desta conta são substituídos. Fica uma cópia de segurança dos dados atuais, que pode repor a seguir.";
export const PERGUNTA_REPOR =
  "Repor os dados de antes da última restauração?\nOs dados atuais desta conta são substituídos pelos que havia antes de restaurar.";

/** O estado da restauração dentro da folha (o da web): lido e validado LOGO que se escolhe o
 *  ficheiro; a confirmação só aparece depois, já com o resumo. */
export type EtapaRestauracao =
  | { tipo: "ocioso" }
  | { tipo: "verificando" }
  | { tipo: "invalido"; erro: string }
  | { tipo: "valido"; json: string; resumo: ResumoBackup };

/** Só o TIPO do erro vai para `erros_app`: o que se exporta ou restaura é a conta inteira, e a
 *  mensagem de um erro pode trazer um caminho ou um valor. */
function registarFalha(uid: string | undefined, o_que: string, e: unknown) {
  if (!uid) return;
  void registrarErro(uid, {
    mensagem: `Backup: ${o_que} falhou (${e instanceof Error ? e.name : typeof e})`,
    url: "backup",
    timestamp: Date.now(),
  });
}

/** Um pedido de backup de cada vez (exportar, restaurar, repor), também enquanto uma resposta
 *  tardia não chega. `corpo` recebe `adiar(fim)`: a trava só sai quando `fim` resolver. */
let emCurso = false;
async function umPedidoDeBackup<T>(
  vazio: T,
  corpo: (adiar: (fim: Promise<unknown>) => void) => Promise<T>,
): Promise<T> {
  if (emCurso) {
    mostrarToast(MSG_BACKUP_EM_CURSO);
    return vazio;
  }
  emCurso = true;
  let adiado = false;
  try {
    return await corpo((fim) => {
      adiado = true;
      void fim.then(() => {
        emCurso = false;
      });
    });
  } finally {
    if (!adiado) emCurso = false;
  }
}

// ------------------------------------------------------------------------------------------
// Exportar
// ------------------------------------------------------------------------------------------

const pastaDoBackup = () => new Directory(Paths.cache, "backup");

/** Apaga a pasta do backup. Falhar não impede nada (a cache é do sistema): avisa sem nome nem
 *  conteúdo. */
export function apagarPastaDoBackup() {
  try {
    const pasta = pastaDoBackup();
    if (pasta.exists) pasta.delete();
  } catch {
    console.warn("Não foi possível apagar a cópia temporária do backup.");
  }
}

/** Escreve o backup em `cache/backup/control-fin-backup-{hoje}.json` (a data é a local, não a de UTC da
 *  web). Limpa antes a pasta inteira: sobras de uma partilha interrompida. Separado de `partilhar`
 *  para a prova poder ler o ficheiro sem abrir a folha de partilha. */
export function escreverBackup(json: string): File {
  apagarPastaDoBackup();
  const pasta = pastaDoBackup();
  pasta.create({ intermediates: true, idempotent: true });
  const ficheiro = new File(pasta, `control-fin-backup-${hojeIso()}.json`);
  ficheiro.create({ overwrite: true });
  ficheiro.writeSync(json);
  return ficheiro;
}

/** Abre a folha de partilha do sistema (iOS e Android) com o ficheiro. Resolve quando ela fecha.
 *  Devolve `false` se o aparelho não partilha. */
export async function partilhar(ficheiro: File): Promise<boolean> {
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(ficheiro.uri, {
    mimeType: "application/json",
    UTI: "public.json",
    dialogTitle: "Backup da Control Fin",
  });
  return true;
}

/** Exporta a conta para um ficheiro temporário e partilha-o. Tudo se diz por aviso; fechar a folha
 *  de partilha não é um erro. */
export function exportarEPartilhar(uid: string): Promise<void> {
  return umPedidoDeBackup(undefined, async () => {
    const recusa = await semRede(uid);
    if (recusa) {
      if (recusa.estado === "recusado") mostrarToast(recusa.erro);
      return;
    }
    try {
      const leitura = exportarBackup(uid);
      if ((await esperarAte(leitura, limiteDaResposta.ms)) === "pendente") {
        // A leitura fica na fila do SDK; se chegar tarde, ninguém a espera (e, se falhar, fica sem
        // dono: tratar aqui evita um erro solto).
        leitura.catch((e: unknown) => registarFalha(uid, "exportar", e));
        mostrarToast(MSG_SEM_RESPOSTA_EXPORTAR);
        return;
      }
      const ficheiro = escreverBackup(await leitura);
      if (!(await partilhar(ficheiro))) mostrarToast(MSG_SEM_PARTILHA);
    } catch (e) {
      registarFalha(uid, "exportar", e);
      mostrarToast(MSG_ERRO_EXPORTAR);
    } finally {
      apagarPastaDoBackup();
    }
  });
}

// ------------------------------------------------------------------------------------------
// Ler o ficheiro escolhido
// ------------------------------------------------------------------------------------------

/** Lê e valida o ficheiro que o seletor pôs na cache. O tamanho vê-se ANTES de ler; a cópia apaga-se
 *  no fim, qualquer que seja o resultado. Nada grava. */
export async function lerBackupEscolhido(escolhido: { uri: string }): Promise<EtapaRestauracao> {
  const ficheiro = new File(escolhido.uri);
  try {
    if (ficheiro.size > BACKUP_MAX_BYTES) return { tipo: "invalido", erro: MSG_BACKUP_GRANDE };
    const texto = await ficheiro.text();
    const resultado = validarArquivoBackup(texto);
    return resultado.ok
      ? { tipo: "valido", json: texto, resumo: resultado.resumo }
      : { tipo: "invalido", erro: resultado.erro };
  } catch (e) {
    registarFalha(useAuthStore.getState().sessao?.uid, "ler", e);
    return { tipo: "invalido", erro: MSG_ERRO_LER_BACKUP };
  } finally {
    try {
      ficheiro.delete();
    } catch {
      // A cópia fica na cache do sistema, que a limpa sozinho; não há conteúdo a registar.
      console.warn("Não foi possível apagar a cópia temporária do backup.");
    }
  }
}

// ------------------------------------------------------------------------------------------
// Restaurar e repor
// ------------------------------------------------------------------------------------------

/** Os registos recusados que já estavam na Caixa de saída são da conta de ANTES: «Tentar de novo»
 *  depois de restaurar gravá-los-ia por cima da conta restaurada. Por agora só se avisa (pergunta 59
 *  do Gabriel: bloquear o «Tentar de novo»). */
export function comAvisoDeQuarentena(pergunta: string, recusados: number): string {
  if (recusados === 0) return pergunta;
  const registos = recusados === 1 ? "1 registo recusado" : `${recusados} registos recusados`;
  return `${pergunta}\nHá ${registos} na Caixa de saída, de antes: descarte-os depois de restaurar.`;
}

/** A conta foi substituída: a pilha do desfazer recomeça e o rascunho da importação volta ao início
 *  (sem linhas nem selo; o texto colado fica e basta «Analisar» outra vez). Sem isto, confirmar o
 *  rascunho antigo importava sem ver as duplicatas da conta nova e com contas que podem já não
 *  existir. O `flush` põe-no logo no disco: a app pode fechar a seguir. */
function contaSubstituida(uid: string) {
  useHistoricoStore.getState().iniciar(uid);
  const rascunho = useImportacaoStore.getState();
  rascunho.setLinhas(null);
  rascunho.setImportadoEm(null);
  flushPersistencia();
}

/** O esqueleto das duas operações que substituem a conta: a pergunta, a rede, UMA escrita direta com
 *  o limite de 15 s e, se foi aceite, a pilha do desfazer a recomeçar. Devolve `true` só se a
 *  conta ficou substituída agora. */
function substituirConta(
  uid: string,
  pergunta: string,
  verbo: string,
  escrita: () => Promise<void>,
  mensagens: { erro: string; ok: string; semResposta: string },
): Promise<boolean> {
  return umPedidoDeBackup(false, async (adiar) => {
    const aviso = comAvisoDeQuarentena(pergunta, lerQuarentena(uid).length);
    if (!(await confirmarAcao(adaptarAoIdioma(aviso), { verbo, perigo: true }))) return false;
    const recusa = await semRede(uid);
    if (recusa) {
      if (recusa.estado === "recusado") mostrarToast(recusa.erro);
      return false;
    }
    const r = await esperarResposta(uid, escrita(), mensagens.erro, mensagens.ok, mostrarToast);
    if (r.estado === "semResposta") {
      // A trava só sai quando a resposta chegar; se chegar, a pilha do desfazer recomeça também.
      adiar(r.fim);
      void r.fim.then((aceite) => {
        if (aceite) contaSubstituida(uid);
      });
      mostrarToast(mensagens.semResposta);
      return false;
    }
    if (r.estado === "recusado") {
      mostrarToast(r.erro);
      return false;
    }
    contaSubstituida(uid);
    return true;
  });
}

/** Restaura o backup (já validado e mostrado à pessoa). Devolve `true` se a conta foi substituída. */
export function restaurar(uid: string, json: string): Promise<boolean> {
  return substituirConta(uid, PERGUNTA_RESTAURAR, "Restaurar", () => importarBackup(uid, json), {
    erro: MSG_ERRO_RESTAURAR,
    ok: "Backup restaurado",
    semResposta: MSG_SEM_RESPOSTA_RESTAURAR,
  });
}

/** Repõe os dados que havia antes da última restauração (a cópia de segurança). */
export function reporDadosDeAntes(uid: string): Promise<boolean> {
  return substituirConta(uid, PERGUNTA_REPOR, "Repor", () => restaurarSnapshotDeSeguranca(uid), {
    erro: MSG_ERRO_REPOR,
    ok: "Dados de antes repostos",
    semResposta: MSG_SEM_RESPOSTA_REPOR,
  });
}

/** Volta aos dados de antes da contagem nova do cartão (a cópia da v1.2.0). Os dados de agora ficam
 *  na cópia de segurança, a mesma que `reporDadosDeAntes` repõe. */
export function restaurarAntesDaContagem(uid: string): Promise<boolean> {
  return substituirConta(
    uid,
    PERGUNTA_COPIA_CONTAGEM,
    "Restaurar",
    () => restaurarCopiaAntesDaContagem(uid),
    {
      erro: MSG_ERRO_COPIA_CONTAGEM,
      ok: "Cópia restaurada",
      semResposta: MSG_SEM_RESPOSTA_COPIA_CONTAGEM,
    },
  );
}
