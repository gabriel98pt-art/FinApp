# Segmentado

**Para que serve:** a escolha entre poucas opções, em dois desenhos: `abas` (pílula de vidro com a ativa em branco, creme no escuro, para trocar de secção) e `pilulas` (pílulas soltas, a ativa preenchida com a cor do texto, para o período).

**Props principais** (`movel/componentes/Segmentado.tsx`): `opcoes` (tipo `OpcaoSegmentada`: `valor`, `rotulo`), `valor`, `aoMudar`, `rotulo` (nome do grupo para o leitor de ecrã), `estilo` (`abas` por omissão ou `pilulas`), `rolavel` (só nas abas: a fila rola na horizontal quando as opções não cabem), `alto` (só nas pílulas: cada uma desenha os 44 de alvo, sem folga de toque, e a fila tem `espaco.bloco` entre elas; usado nos formulários de Contas e cartões).

Nas abas, a fila tem `espaco.pequeno` à volta e entre as abas.

**Estados:** ativa e inativas; nas abas o fundo desliza com a mola da barra de abas (com movimento reduzido salta); letra muito grande. Vibra com seleção leve só quando o valor muda. O leitor de ecrã ouve separadores (abas) ou botões de opção (pílulas).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Para confirmar, Regras 4 e 5): o tamanho 13 é a exceção aceite; desenha 30 de altura e completa os 44 de alvo com folga de toque (com `alto`, as pílulas desenham os 44).

**Exemplo** (`movel/ecras/EcraCartoes.tsx`):

```tsx
<Segmentado rotulo="Transações e parcelas" opcoes={ABAS} valor={aba} aoMudar={setAba} />
```
