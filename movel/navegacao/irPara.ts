import { router, type Href } from "expo-router";

/** Vai para um ecrã de `app/(abas)/` pelo nome da rota (`index` é o Início). Quem chama não
 *  sabe nada de caminhos: os mesmos nomes da barra de abas. */
export function irPara(rota: string): void {
  router.navigate((rota === "index" ? "/" : `/${rota}`) as Href);
}
