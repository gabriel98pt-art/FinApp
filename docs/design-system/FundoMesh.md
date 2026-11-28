# FundoMesh

**Para que serve:** o fundo quente em mesh: três manchas radiais, estáticas, atrás de tudo. Dá ao vidro da barra e do topo algo para mostrar.

**Props principais** (`movel/componentes/FundoMesh.tsx`): nenhuma. As cores vêm do tema (`fundoMesh`).

**Estados:** com manchas; liso com «Reduzir transparência». Sem animação. Não apanha toques.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1 e 6): cores do tema; o contraste do texto foi medido sobre a mancha mais escura.

**Exemplo** (`movel/app/(conta)/_layout.tsx`):

```tsx
<FundoMesh />
```
