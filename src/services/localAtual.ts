/** Onde o utilizador está, para os relatórios de erro. Sem `window.location` (testes em node e
 *  nativa) devolve "": o Metro troca este ficheiro pela rota guardada
 *  (`movel/substitutos/localAtual.native.ts`). */
export function localAtual(): string {
  return typeof window === "undefined" || !window.location ? "" : window.location.href;
}
