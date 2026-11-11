// O que a caixa de saída (`outbox.ts`) precisa da plataforma: onde guardar e quando retomar o
// reenvio. A web e a app Capacitor (congelada) NÃO têm caixa: `armazem()` devolve null e
// `gravarPatch` escreve direto no banco, como sempre. Só a app nativa a liga: no Metro este
// ficheiro é trocado por `movel/substitutos/plataformaOutbox.native.ts` (MMKV + AppState).

/** Parte do `Storage` que a caixa usa. */
export interface ArmazemOutbox {
  getItem(chave: string): string | null;
  setItem(chave: string, valor: string): void;
  removeItem(chave: string): void;
}

/** null = sem caixa de saída (web e Capacitor). */
export function armazem(): ArmazemOutbox | null {
  return null;
}

/** Chama `cb` quando a app volta ao primeiro plano. `aoFalhar` recebe o erro de ligar o ouvinte.
 *  Devolve a função que desliga tudo. Sem caixa não há nada a retomar. */
export const aoRetomar: (cb: () => void, aoFalhar: (err: unknown) => void) => () => void =
  () => () => {};
