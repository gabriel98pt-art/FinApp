import { router, type Href } from "expo-router";

/** Vai para um ecrã de `app/(conta)/(abas)/` pelo nome da rota (`index` é o Início). Quem chama não
 *  sabe nada de caminhos: os mesmos nomes da barra de abas. `params` (opcional) vai como
 *  parâmetros de rota, que a rota lê e passa ao ecrã. */
export function irPara(rota: string, params?: Record<string, string>): void {
  const caminho = rota === "index" ? "/" : `/${rota}`;
  router.navigate((params ? { pathname: caminho, params } : caminho) as Href);
}
