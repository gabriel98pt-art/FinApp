# CampoMoeda

**Para que serve:** o campo de dinheiro. O valor é sempre em cêntimos: cada dígito entra pela direita e empurra os outros (1, 2, 3 dá 0,01, 0,12, 1,23) e o campo formata-se sozinho. Colar interpreta o texto.

**Props principais** (`movel/componentes/CampoMoeda.tsx`): `valor` (cêntimos ou `null` para vazio), `aoMudar`, `placeholder`, `disabled`, `aoSairDoCampo`, `zeroVisivel`, `estilo`, `escalaMaxima`, `ref`, `accessibilityLabel`, `testID`.

**Estados:** vazio (placeholder, ou 0,00 apagado com `zeroVisivel`); preenchido; desativado. O cursor fica sempre no fim. Teclado numérico sem vírgula, com o [AcessorioConcluir](AcessorioConcluir.md) no iOS.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 5): altura mínima de 44; dinheiro em cêntimos inteiros (`src/utils/dinheiro/money.ts`). Para o número grande do topo das folhas, ver [CampoValorDestaque](CampoValorDestaque.md).

**Exemplo** (`movel/ecras/FolhasDeFatura.tsx`):

```tsx
<CampoMoeda
  valor={valor}
  aoMudar={setValor}
  placeholder="automático"
  accessibilityLabel={adaptarAoIdioma("Valor manual")}
  disabled={ocupado}
/>
```
