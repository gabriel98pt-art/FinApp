# KpiCard

**Para que serve:** um KPI na forma pequena: uma linha com o rótulo e o detalhe à esquerda e o valor à direita, sob um fio fino. O rótulo quebra se precisar; o valor nunca (encolhe em vez de cortar). Usado dentro do `Kpis` do [QuadroResumo](QuadroResumo.md).

**Props principais** (`movel/componentes/KpiCard.tsx`, tipo `PropsKpi`): `rotulo`, `chave`, `valor`, `sub`, `tom` (`neutro`, `acento`, `verde`, `vermelho`, `amarelo`), `discreto`, `semEuros` (o valor não é dinheiro e o modo discreto não o esconde), `aoClicar` (torna-o botão). Exporta `corDoTom` e `VALOR_DISCRETO`.

**Estados:** normal; tocável; modo discreto (valor trocado por pontos e lido como valor oculto); letra muito grande (valor passa para baixo do rótulo).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 3, 5 e 11): alvo de 44; vermelho como aviso é permitido; números sensíveis respeitam o modo discreto.

**Exemplo** (`movel/componentes/QuadroResumo.tsx`):

```tsx
<KpiCard key={chaveDe(k)} {...k} discreto={discretoGeral} />
```
