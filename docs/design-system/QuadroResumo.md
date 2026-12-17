# QuadroResumo

**Para que serve:** o quadro de resumo do topo das páginas. Quatro peças no mesmo ficheiro: `QuadroResumo` (a moldura: cartão de vidro com o rótulo, ou o cartão terracota sólido com `destaque`), `ValorGrande` (o número grande), `NotaDoQuadro` (linha pequena por baixo) e `Kpis` (um KPI em destaque em número grande e os outros em linhas de [KpiCard](KpiCard.md)).

**Props principais** (`movel/componentes/QuadroResumo.tsx`): `QuadroResumo`: `rotulo`, `destaque`, `children`. `ValorGrande`: `texto`, `cor`, `discreto`, `sobreDestaque`. `NotaDoQuadro`: `children`, `sobreDestaque`. `Kpis`: `kpis`, `recolher` (o cartão inteiro é um só toque e gira no eixo horizontal: a frente é o resumo, o verso os outros números numa só coluna, um por linha, largura toda, separados por um fio), `pagina` (qual vai em destaque é escolha da pessoa por página), `carregando`.

**Estados:** vidro ou destaque; a carregar ([Esqueleto](Esqueleto.md)); modo discreto (lido como valor oculto); virado ou não (o cartão tem sempre a altura da face à vista e anima entre as duas com a mola do giro; movimento reduzido troca o giro por desvanecimento de 150 ms; a face escondida fica calada para o leitor de ecrã).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2, 9 e 11): os tamanhos do número grande ficam fora da escala de 6 de propósito, como em `src/components/QuadroResumo.module.css` (comentado no ficheiro).

**Exemplo** (`movel/ecras/inicio/ResultadoDoMes.tsx`):

```tsx
<QuadroResumo rotulo="Resultado do mês" destaque>
  <ValorGrande texto={texto} discreto={discreto} sobreDestaque />
  <NotaDoQuadro sobreDestaque>Receitas menos despesas · não é o saldo das contas</NotaDoQuadro>
</QuadroResumo>
```
