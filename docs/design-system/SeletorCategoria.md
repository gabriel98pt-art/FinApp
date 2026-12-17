# SeletorCategoria

**Para que serve:** o [Seletor](Seletor.md) com a [CategoriaBolha](CategoriaBolha.md) à frente de cada nome. Serve para qualquer lista de nomes com aparência na configuração: categorias de despesa, do veículo e fontes de receita.

**Props principais** (`movel/componentes/SeletorCategoria.tsx`): `rotulo` (Categoria por omissão), `valor`, `opcoes`, `aoMudar`, `rotuloVazio`, `aviso` (o texto da lista vazia). Exporta também `GrelhaCategorias` (`valor`, `opcoes`, `aoEscolher`, `aviso`) para escolher uma categoria num só toque dentro de um painel já aberto.

**Estados:** os do [Seletor](Seletor.md).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5 e 8): as do Seletor; o nome ao lado do círculo evita depender só da cor.

**Exemplo** (`movel/ecras/FolhaEditarParcela.tsx`):

```tsx
<SeletorCategoria
  rotulo="Categoria"
  valor={campos.categoria}
  opcoes={cfg.categoriasDespesa}
  aoMudar={(c) => mudar({ categoria: c })}
  rotuloVazio="Parcelas"
/>
```
