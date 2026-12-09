// A parte de `app/+native-intent.ts` (que não pode ter testes ao lado): o expo-router chama-a com cada
// URL que abre a app. Um link do registo NÃO vira uma rota (não há ecrã `registo`): guarda-se o pedido
// e a app fica onde está; quem tem a folha abre-a (`useAbrirRegistoPorLink`). Qualquer outro URL
// segue para o router tal como veio (inclui o arranque do dev client), menos um `file://`.
import { lerFicheiroRecebido, useFicheiroRecebidoStore } from "./ficheiroRecebido";
import { lerLinkRegisto } from "./linkRegisto";
import { usePedidoRegistoStore } from "./pedidoRegisto";
import { pedirDemo } from "../sessao/modoDemo";
import { mostrarToast } from "@partilhado/stores/toastStore";

export const MSG_FICHEIRO_RECUSADO = "Não foi possível abrir este ficheiro.";

/** `finapp-dev://demo` e `finapp-dev://sair-demo` (ver `sessao/modoDemo.ts`). */
const LINK_DEMO = /^(?:[a-z][a-z0-9+.-]*:)?\/*(demo|sair-demo)\/?$/i;

export function redirecionarLink({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}): string | null {
  // Um ficheiro aberto na FinApp (Partilhar, app Ficheiros): fica à espera e vai-se ao Importar,
  // que o lê quando a conta estiver carregada (sem sessão, o login vem primeiro).
  if (/^file:/i.test(path)) {
    const recebido = lerFicheiroRecebido(path);
    if (!recebido) {
      // O Toast vive na raiz da app: vê-se antes do login. Sem isto a pessoa não sabia porquê.
      mostrarToast(MSG_FICHEIRO_RECUSADO);
      return initial ? "/" : null;
    }
    useFicheiroRecebidoStore.getState().guardar(recebido, Date.now());
    return "/importar";
  }
  const demo = LINK_DEMO.exec(path)?.[1]?.toLowerCase();
  // Fora da FinApp Dev o link do demo não faz nada e segue como qualquer outro.
  if (demo && pedirDemo(demo === "demo")) return "/";
  const leitura = lerLinkRegisto(path);
  if (!leitura.ehRegisto) return path;
  if (leitura.pedido) usePedidoRegistoStore.getState().guardar(leitura.pedido, Date.now());
  // Falsy = "não navegar": com a app já aberta o link não mexe no ecrã atual. No arranque a frio
  // começa-se na raiz (o router decide entre a conta e o login).
  return initial ? "/" : null;
}
