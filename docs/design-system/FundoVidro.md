# FundoVidro

**Para que serve:** o vidro fosco da barra de abas e do topo. Exporta também `useReduzirTransparencia` e `useVidroAtivo`.

**Props principais** (`movel/componentes/FundoVidro.tsx`): `corVidro` (por cima do desfoque), `corSolida` (sem vidro). O pai decide o canto.

**Estados:** desfocado (só iOS, sem «Reduzir transparência»); sólido (Android, ou com «Reduzir transparência»). Movimento reduzido não desliga o vidro. Não apanha toques.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 6 e 10; `DESIGN.md`, regra 9): a diferença entre iOS e Android está isolada aqui e comentada.

**Exemplo** (`movel/componentes/TopoApp.tsx`):

```tsx
<FundoVidro corVidro={comOpacidade(tema.fundo, 0.85)} corSolida={tema.fundo} />
```
