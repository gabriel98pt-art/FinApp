# CategoriaBolha

**Para que serve:** o círculo colorido com o ícone da categoria. Sem ícone escolhido mostra a inicial do nome, por isso nunca fica vazio. A cor e o ícone vêm da configuração.

**Props principais** (`movel/componentes/CategoriaBolha.tsx`): `categoria`, `tamanho` (30 por omissão).

**Estados:** com ícone; com inicial. A cor do traço vem do contraste com o fundo (`corDoIconeSobre`). Decorativo: o nome lê-se no texto ao lado. A letra não cresce com a do sistema.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1 e 8): a cor da categoria é escolha da pessoa, não um token; o nome ao lado garante que não depende só da cor.

**Exemplo** (`movel/ecras/planeamento/FolhaTotal.tsx`):

```tsx
<CategoriaBolha categoria={s.categoria} tamanho={22} />
```
