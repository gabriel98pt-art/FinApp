# FolhaRenomear

**Para que serve:** a folha partilhada de renomear (locais de abastecimento, categorias, fontes, cartões). Só recolhe o nome novo; o campo arranca com o nome atual e uma linha explica o alcance da mudança. Quem a abre trata da cascata.

**Props principais** (`movel/componentes/FolhaRenomear.tsx`): `aberta`, `nomeAtual` (lido só ao abrir), `aviso`, `titulo` (Renomear por omissão), `aoFechar`, `aoConfirmar(uid, nomeAntigo, nomeNovo, avisar)`.

**Corpo sem folha:** o formulário vive em `CorpoRenomear` (`nomeAtual`, `aviso`, `aoFechar`, `aoConfirmar`, `aoAlterar`), exportado para o `MenuAcoesItem` o mostrar como passo dentro da sua folha (Definições › Contas e cartões); `FolhaRenomear` é só a folha à volta dele.

**Estados:** a escrever; a gravar (campo travado, botão a carregar); recusado (a frase fica na folha e pode-se repetir). Fechar com o nome mexido pergunta antes de descartar ([BottomSheet](BottomSheet.md)).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3 e 7): um só primário, Renomear; o campo é o [CampoTexto](CampoTexto.md). A cascata de nomes é zona frágil (`src/utils/dados/renomear.ts`).

**Exemplo** (`movel/ecras/EcraVeiculo.tsx`):

```tsx
<FolhaRenomear
  aberta={renomeando !== null}
  nomeAtual={renomeando}
  aviso="Os abastecimentos já registados passam a mostrar o nome novo."
  aoFechar={() => setRenomeando(null)}
  aoConfirmar={renomearLocalVeiculo}
/>
```
