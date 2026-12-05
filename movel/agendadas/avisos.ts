// Os avisos locais dos agendados (F5): uma notificação do sistema às 9h do dia, escrita no
// próprio telemóvel (nada passa por servidor nem por push). O que se agenda vem de
// `planoDeAvisos` (puro, testado); aqui só se fala com o `expo-notifications`.
//
// O módulo carrega-se só quando uma função daqui corre (`import()`): ecrãs e testes que apenas
// importam o registo não puxam o módulo nativo.
//
// Sem a licença do sistema (recusada ou ainda por decidir) tudo funciona só com o sino: nada
// aqui falha nem avisa. A licença pede-se uma vez, depois do 1.º «Agendar» gravado, nunca no
// arranque.
import { Platform } from "react-native";
import type { NotificationResponse } from "expo-notifications";
import type { Currency } from "@partilhado/types";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { planoDeAvisos, type Agendada } from "./agendadas";

const notificacoes = () => import("expo-notifications");

export type Licenca = "concedida" | "recusada" | "por-decidir";

const PREFIXO = "agendada-";
/** Só Android: os avisos precisam de um canal (no iOS não existe e é ignorado). */
const CANAL_ANDROID = "agendadas";

export async function lerLicenca(): Promise<Licenca> {
  const N = await notificacoes();
  const p = await N.getPermissionsAsync();
  if (p.granted) return "concedida";
  // `canAskAgain` falso depois de recusar: só se muda nos Ajustes do sistema.
  return p.canAskAgain ? "por-decidir" : "recusada";
}

let preparado = false;

/** Mostra o aviso mesmo com a app aberta (por omissão o iOS cala-o) e cria o canal no Android.
 *  Corre uma vez por execução da app. */
export async function prepararAvisos(): Promise<void> {
  if (preparado) return;
  preparado = true;
  const N = await notificacoes();
  N.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === "android") {
    await N.setNotificationChannelAsync(CANAL_ANDROID, {
      name: "Lançamentos agendados",
      importance: N.AndroidImportance.DEFAULT,
    });
  }
}

/** Pede a licença se ainda não foi decidida (o diálogo do sistema só aparece uma vez). */
export async function pedirLicencaSePorDecidir(): Promise<void> {
  if ((await lerLicenca()) !== "por-decidir") return;
  const N = await notificacoes();
  await N.requestPermissionsAsync();
}

async function reconciliar(lista: Agendada[], moeda: Currency): Promise<void> {
  if ((await lerLicenca()) !== "concedida") return;
  const N = await notificacoes();
  const antigos = await N.getAllScheduledNotificationsAsync();
  await Promise.all(
    antigos
      .filter((a) => a.identifier.startsWith(PREFIXO))
      .map((a) => N.cancelScheduledNotificationAsync(a.identifier)),
  );
  for (const aviso of planoDeAvisos(lista, hojeIso(), new Date(), moeda)) {
    await N.scheduleNotificationAsync({
      identifier: aviso.identificador,
      content: { title: aviso.titulo, body: aviso.corpo },
      trigger: {
        type: N.SchedulableTriggerInputTypes.DATE,
        date: aviso.quando,
        ...(Platform.OS === "android" ? { channelId: CANAL_ANDROID } : {}),
      },
    });
  }
}

// Um pedido de cada vez: duas reconciliações a cruzar-se agendavam o mesmo aviso duas vezes.
let fila: Promise<void> = Promise.resolve();

/** Põe os avisos do sistema iguais à lista (as 60 futuras mais próximas). Corre a cada mudança da
 *  lista. `aoErro` recebe o que falhar (nunca lança). */
export function reconciliarAvisos(
  lista: Agendada[],
  moeda: Currency,
  aoErro: (erro: unknown) => void,
): Promise<void> {
  fila = fila.then(() => reconciliar(lista, moeda)).catch(aoErro);
  return fila;
}

// O toque já atendido: o sistema pode entregar o mesmo pelo ouvinte e pela última resposta.
let ultimoToque = "";

/** Chama `aoTocar` quando a pessoa toca no aviso de um agendado, também no toque que abriu a app
 *  a frio (a última resposta do sistema, que se consome para não voltar a abrir). Toques noutros
 *  avisos são ignorados. Devolve quem deixa de ouvir; `aoErro` recebe o que falhar. */
export function ouvirToques(aoTocar: () => void, aoErro: (erro: unknown) => void): () => void {
  let parado = false;
  let parar: (() => void) | undefined;
  // Espera pela fila: uma limpeza de conta (`cancelarAvisos`) pedida antes acaba primeiro, senão
  // este ouvinte lia a resposta da conta anterior.
  fila
    .then(notificacoes)
    .then((N) => {
      if (parado) return;
      const tratar = ({ notification }: NotificationResponse) => {
        const { identifier } = notification.request;
        if (!identifier.startsWith(PREFIXO)) return;
        const toque = `${identifier}@${notification.date}`;
        if (toque !== ultimoToque) {
          ultimoToque = toque;
          aoTocar();
        }
        N.clearLastNotificationResponse();
      };
      const ouvinte = N.addNotificationResponseReceivedListener(tratar);
      parar = () => ouvinte.remove();
      const ultima = N.getLastNotificationResponse();
      if (ultima) tratar(ultima);
    })
    .catch(aoErro);
  return () => {
    parado = true;
    parar?.();
  };
}

/** Sair ou trocar de conta: nenhum aviso da conta anterior fica no sistema, nem um toque por
 *  atender. */
export function cancelarAvisos(aoErro: (erro: unknown) => void): Promise<void> {
  fila = fila
    .then(async () => {
      const N = await notificacoes();
      await N.cancelAllScheduledNotificationsAsync();
      // Os já entregues saem do Centro de Notificações: tocá-los depois abria na conta seguinte.
      await N.dismissAllNotificationsAsync();
      N.clearLastNotificationResponse();
    })
    .catch(aoErro);
  return fila;
}
