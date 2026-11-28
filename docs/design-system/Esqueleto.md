# Esqueleto

**Para que serve:** formas suaves no lugar do que ainda não chegou, com a mesma altura do conteúdo final. Três peças: `EsqueletoBloco` (uma forma), `EsqueletoRegiao` (um só aviso A carregar para o leitor de ecrã) e `EsqueletoLista` (linhas de lista de 54, como as reais).

**Props principais** (`movel/componentes/Esqueleto.tsx`): `EsqueletoBloco`: `largura`, `altura`, `canto`, `testID`. `EsqueletoRegiao`: `rotulo`, `children`. `EsqueletoLista`: `linhas` (4 por omissão).

**Estados:** invisível nos primeiros 150 ms (dados rápidos não piscam); a pulsar devagar, só na opacidade (`duracao.pulso`); com movimento reduzido surge e não pulsa.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa, Regras 2 e 6). O ecrã inteiro de arranque é o [EsqueletoArranque](EsqueletoArranque.md).

**Exemplo** (`movel/componentes/ListaLancamentos.tsx`):

```tsx
<EsqueletoRegiao rotulo="lançamentos">
  <EsqueletoLista />
</EsqueletoRegiao>
```
