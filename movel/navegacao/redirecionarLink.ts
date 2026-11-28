// A parte de `app/+native-intent.ts` (que não pode ter testes ao lado): o expo-router chama-a com cada
// URL que abre a app. Um link do registo NÃO vira uma rota (não há ecrã `registo`): guarda-se o pedido
// e a app fica onde está; quem tem a folha abre-a (`useAbrirRegistoPorLink`). Qualquer outro URL
// segue para o router tal como veio (inclui o arranque do dev client).
import { lerLinkRegisto } from "./linkRegisto";
import { usePedidoRegistoStore } from "./pedidoRegisto";
import { pedirDemo } from "../sessao/modoDemo";

/** `finapp-dev://demo` e `finapp-dev://sair-demo` (ver `sessao/modoDemo.ts`). */
const LINK_DEMO = /^(?:[a-z][a-z0-9+.-]*:)?\/*(demo|sair-demo)\/?$/i;

export function redirecionarLink({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}): string | null {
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
