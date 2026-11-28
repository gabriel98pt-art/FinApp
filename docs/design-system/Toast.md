# Toast

**Para que serve:** aviso curto, numa linha, que desce do topo por baixo do entalhe (no topo e não em baixo porque o teclado o tapava). Uma mensagem de cada vez; some sozinho.

**Props principais** (`movel/componentes/Toast.tsx`): nenhuma. Monta-se uma vez na raiz (`movel/app/_layout.tsx`). Para mostrar, chama-se `mostrarToast(mensagem)` de `src/stores/toastStore.ts`, que decide quando some.

**Estados:** escondido; visível (entra com mola, ou com um esbater curto se o movimento estiver reduzido); a sair. O leitor de ecrã anuncia a mensagem, porque o aviso não recebe foco.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2, 6 e 7): altura mínima de 44 e cápsula do tema; movimento só por `duracao` e `mola` de `movel/tema.ts`; texto curto, sem aspas, passa pelo idioma. Erros de gravação usam `mensagemDeErroDados` (`src/utils/dados/erroDados.ts`) e este aviso.

**Exemplo** (`movel/ecras/FolhaTransferencia.tsx`):

```tsx
mostrarToast(mensagem);
```
