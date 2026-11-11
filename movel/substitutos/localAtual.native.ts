// Substitui `src/services/localAtual.ts` no Metro: não há URL, usa-se a rota atual do expo-router,
// que o `app/_layout.tsx` guarda aqui. Serve para os relatórios de erro (`erros_app`).
let rota = "";

export function definirLocalAtual(nova: string): void {
  rota = nova;
}

export function localAtual(): string {
  return rota;
}
