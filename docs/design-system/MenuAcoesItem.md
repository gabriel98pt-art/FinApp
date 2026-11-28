# MenuAcoesItem

**Para que serve:** o menu único de ações de um item de lista: uma folha com uma linha de 44 por ação (Editar, Marcar como pago, Apagar). A lista varia por tipo; quem chama decide.

**Props principais** (`movel/componentes/MenuAcoesItem.tsx`): `aberta`, `aoFechar`, `titulo` (normalmente a descrição do item), `acoes` (tipo `AcaoItem`: `rotulo`, `Icone`, `aoTocar`, `tom` `perigo` para ações destrutivas).

**Estados:** aberto; a fechar. A ação escolhida só corre depois de a folha sair de vez (abrir um alerta de confirmação por cima de uma folha a fechar falha no iOS).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): vermelho só no `tom` perigo, para apagar; verbos oficiais. Assenta no [BottomSheet](BottomSheet.md); o [ItemComMenu](ItemComMenu.md) já o monta.

**Exemplo** (`movel/ecras/inicio/UltimosMovimentos.tsx`):

```tsx
<MenuAcoesItem
  aberta={menuAberto}
  aoFechar={() => setMenuAberto(false)}
  titulo={t.titulo}
  acoes={[
    { rotulo: "Editar", Icone: Pencil, aoTocar: aoEditarEste },
    { rotulo: "Apagar", Icone: Trash2, aoTocar: aoApagarEste, tom: "perigo" },
  ]}
/>
```
