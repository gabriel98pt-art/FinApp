# SeletorOrdemFolha

**Para que serve:** o botão redondo de ordenação para listas com mais critérios do que o [SeletorOrdem](SeletorOrdem.md), como as Parcelas. Os critérios com dois sentidos (mais recentes e mais antigas, maior e menor valor) entram como um par: uma linha só, com uma seta que troca o sentido a cada toque.

**Props principais** (`movel/componentes/SeletorOrdemFolha.tsx`): `valor`, `linhas` (tipo `LinhaOrdem`, simples ou par, de `src/utils/lancamentos/ordem.ts`), `aoMudar`. Exporta `rotuloDaOrdem`.

**Estados:** folha fechada; aberta com a ordem atual marcada; num par, crescente ou decrescente (dito no nome acessível do botão).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 4 e 5): botão `Botao` só com ícone; linhas de 44.

**Exemplo** (`movel/ecras/SecaoParcelas.tsx`):

```tsx
<SeletorOrdemFolha valor={ordem} linhas={LINHAS_ORDEM_PARCELA} aoMudar={setOrdem} />
```
