# ItemComMenu

**Para que serve:** a linha de lista com o menu único de ações: tocar na linha abre Editar e Apagar numa folha ([MenuAcoesItem](MenuAcoesItem.md)), em vez de ir direto ao formulário. Ou então só se lê.

**Props principais** (`movel/componentes/ItemComMenu.tsx`): `nome`, `detalhe`, `valor`, `extra` (fora da área tocável: o selo Pago ou Pendente), `fio` (todos menos o 1.º), `rotuloLido`. Com menu, `aoEditar` e `aoExcluir` são os dois obrigatórios e `acaoExtra` entra entre eles; com `edicaoDireta`, tocar na linha chama `aoEditar` logo sem abrir menu intermédio. Com `somenteLeitura`, nada é tocável; `extraTocavel` deixa o `extra` ser um botão.

**Estados:** com menu (premido mostra fundo suave); só leitura; letra muito grande (valor e `extra` passam para baixo do nome).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): linha de 54; Apagar é a única ação vermelha; verbos Editar e Apagar.

**Exemplo** (`movel/ecras/SecaoTransferencias.tsx`):

```tsx
<ItemComMenu
  fio={i > 0}
  nome={`${nomeDe(t.de)} ⇄ ${nomeDe(t.para)}`}
  detalhe={detalhe}
  valor={formatMoney(t.valor, cfg.currency)}
  aoEditar={() => aoEditar(t.id)}
  aoExcluir={() => aoApagar(t.id)}
/>
```
