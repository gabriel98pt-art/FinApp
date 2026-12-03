# MenuAcoesItem

**Para que serve:** o menu único de ações de um item de lista: uma folha com uma linha de 44 por ação (Editar, Marcar como pago, Apagar). A lista varia por tipo; quem chama decide.

**Props principais** (`movel/componentes/MenuAcoesItem.tsx`): `aberta`, `aoFechar`, `titulo` (normalmente a descrição do item), `acoes` (tipo `AcaoItem`: `rotulo`, `Icone`, `tom` `perigo` para ações destrutivas e, ou `aoTocar`, ou `passo`).

**Passo (`passo`):** uma ação pode trazer um formulário que aparece DENTRO da mesma folha, no lugar da lista, com o título do passo e a seta «Voltar ao menu»; tocar nela não fecha o menu nem corre `aoTocar`. `passo` é `{ titulo, corpo({ aoFechar, aoAlterar }) }`: `aoFechar` fecha a folha toda (ao gravar) e `aoAlterar(true)` barra o fecho por arrasto enquanto há texto por gravar. Serve para formulários (Renomear, Registar método), sem a folha a descer e a subir. Quem abre um alerta (Apagar) fica com `aoTocar`. A folha não encolhe depois de crescer (guarda a maior altura vista), para não saltar entre o menu e o passo; ao sair, o menu volta sempre à lista.

**Estados:** aberto (lista ou passo); a fechar. A ação com `aoTocar` só corre depois de a folha sair de vez (abrir um alerta de confirmação por cima de uma folha a fechar falha no iOS).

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
