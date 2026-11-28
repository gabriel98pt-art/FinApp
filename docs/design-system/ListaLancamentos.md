# ListaLancamentos

**Para que serve:** a lista de lançamentos de Receitas e Despesas: um cartão de vidro com o título e o «+», as linhas, o Ver mais e o rodapé de total. Sem paginador: o ecrã rola e cada Ver mais mostra mais 15 (`ITENS_POR_PAGINA`). Tocar numa linha abre Editar e Apagar ([MenuAcoesItem](MenuAcoesItem.md)).

**Props principais** (`movel/componentes/ListaLancamentos.tsx`): `itens` (tipo `ItemLista`: `id`, `descricao`, `valor`, `data`, `etiqueta`, `categoria`, `sub`, `foraDoTotal`, `somenteLeitura`), `carregado`, `tom` (`verde` ou `vermelho`), `vazio`, `vazioSub`, `vazioIcone`, `moeda`, `titulo`, `aoAdicionar`, `aoEditar`, `aoExcluir`, `erro`, `rotuloTotal`, `total`, `agruparPorDia`.

**Estados:** a carregar ([Esqueleto](Esqueleto.md)); vazia ([EstadoVazio](EstadoVazio.md)); com itens (lista simples ou agrupada por dia, com total do dia); erro de sincronização (aviso amarelo acima das linhas); linhas fora do total e só de leitura.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 4 e 9): Ver mais é `Botao` neutro pequeno; a secção é um quadro de vidro.

**Exemplo** (`movel/ecras/EcraReceitas.tsx`):

```tsx
<ListaLancamentos
  itens={itens}
  carregado={carregado}
  erro={erro}
  agruparPorDia={ordemPorData(ordem)}
  aoEditar={(id) => editarLancamento("receita", id)}
  aoExcluir={(id) => void excluirLancamento("receita", id)}
  tom="verde"
/>
```
