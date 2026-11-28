# QuadroResumo

**Para que serve:** o quadro de resumo do topo das páginas. Quatro peças no mesmo ficheiro: `QuadroResumo` (a moldura: cartão de vidro com o rótulo, ou o cartão terracota sólido com `destaque`), `ValorGrande` (o número grande), `NotaDoQuadro` (linha pequena por baixo) e `Kpis` (um KPI em destaque em número grande e os outros em linhas de [KpiCard](KpiCard.md)).

**Props principais** (`movel/componentes/QuadroResumo.tsx`): `QuadroResumo`: `rotulo`, `destaque`, `children`. `ValorGrande`: `texto`, `cor`, `discreto`, `sobreDestaque`. `NotaDoQuadro`: `children`, `sobreDestaque`. `Kpis`: `kpis`, `recolher` (os outros atrás de Ver detalhe), `pagina` (qual vai em destaque é escolha da pessoa por página), `carregando`.

**Estados:** vidro ou destaque; a carregar ([Esqueleto](Esqueleto.md)); modo discreto (lido como valor oculto); detalhe recolhido ou aberto.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2, 9 e 11): os tamanhos do número grande ficam fora da escala de 6 de propósito, como em `src/components/QuadroResumo.module.css` (comentado no ficheiro).

**Exemplo** (`movel/ecras/inicio/ResultadoDoMes.tsx`):

```tsx
<QuadroResumo rotulo="Resultado do mês" destaque>
  <ValorGrande texto={texto} discreto={discreto} sobreDestaque />
  <NotaDoQuadro sobreDestaque>Receitas menos despesas · não é o saldo das contas</NotaDoQuadro>
</QuadroResumo>
```
