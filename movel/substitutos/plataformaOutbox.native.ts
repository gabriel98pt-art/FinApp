// Substitui `src/services/plataformaOutbox.ts` no Metro (na web não há caixa de saída). É AQUI que
// a caixa de saída se liga: MMKV próprio, separado do dos espelhos (`finapp-stores`), porque
// sair da conta limpa os espelhos mas NÃO pode apagar registos ainda por enviar. Ver
// `armazenamento/armazemOutbox.ts`.
import { AppState } from "react-native";
import { createMMKV } from "react-native-mmkv";
import { armazemOutbox, retomarAoAtivar, type ArmazemOutbox } from "../armazenamento/armazemOutbox";
import { demoLigado } from "../sessao/modoDemo";

const mmkv = createMMKV({ id: "finapp-outbox" });
const armazemUnico = armazemOutbox(mmkv);

export type { ArmazemOutbox };

/** No modo demo não há caixa: o que se gravar fica só no banco desligado e nunca no aparelho. */
export function armazem(): ArmazemOutbox | null {
  return demoLigado() ? null : armazemUnico;
}

/** Sem rede-evento no nativo (sem NetInfo): a ligação vem do `.info/connected` do banco e o
 *  reenvio parte do arranque da sessão e do regresso ao primeiro plano. */
export function aoRetomar(cb: () => void): () => void {
  return retomarAoAtivar((tipo, f) => AppState.addEventListener(tipo, f), cb);
}
