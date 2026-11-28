# IconeLinha

**Para que serve:** o ícone quadrado de 32 das linhas de movimentos: o da categoria quando tem um escolhido, senão a seta da direção do dinheiro.

**Props principais** (`movel/componentes/IconeLinha.tsx`): `categoria`, `entrada` (o dinheiro entra). Exporta `coresDoIconeDaCategoria`.

**Estados:** com categoria (quadrado com a cor dela a 15 % e ícone na cor cheia; se não der 3:1, o ícone aproxima-se do texto até dar); sem categoria (cinzento neutro, seta verde só quando entra). Decorativo: o nome lê-se na linha.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 6 e 8): contraste de pelo menos 3:1 para o ícone; o sentido vai na seta, não só na cor.

**Exemplo** (`movel/ecras/inicio/UltimosMovimentos.tsx`):

```tsx
<IconeLinha categoria={t.categoria} entrada={entrada} />
```
