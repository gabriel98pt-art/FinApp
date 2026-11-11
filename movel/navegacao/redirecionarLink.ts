// A parte de `app/+native-intent.ts` (que não pode ter testes ao lado): o expo-router chama-a com cada
// URL que abre a app. Um link do registo NÃO vira uma rota (não há ecrã `registo`): guarda-se o pedido
// e a app fica onde está; quem tem a folha abre-a (`useAbrirRegistoPorLink`). Qualquer outro URL
// segue para o router tal como veio (inclui o arranque do dev client).
import { lerLinkRegisto } from "./linkRegisto";
import { usePedidoRegistoStore } from "./pedidoRegisto";

export function redirecionarLink({
  path,
  initial,
}: {
  path: string;
  initial: boolean;
}): string | null {
  const leitura = lerLinkRegisto(path);
  if (!leitura.ehRegisto) return path;
  if (leitura.pedido) usePedidoRegistoStore.getState().guardar(leitura.pedido, Date.now());
  // Falsy = "não navegar": com a app já aberta o link não mexe no ecrã atual. No arranque a frio
  // começa-se na raiz (o router decide entre a conta e o login).
  return initial ? "/" : null;
}
