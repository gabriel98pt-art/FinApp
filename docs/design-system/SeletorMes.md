# SeletorMes

**Para que serve:** o seletor de mês: setas para o anterior e o seguinte e, ao tocar no nome, uma folha com os 12 meses do ano.

**Props principais** (`movel/componentes/SeletorMes.tsx`): `mes`, `aoMudar`, `compacto` (para o cabeçalho, onde o nome largo não cabe).

**Estados:** normal; compacto (pílula de 36 que chega a 44 de alvo com folga de toque, largura fixa para não mudar ao navegar, letra com teto); folha aberta com o mês marcado. Vibra com seleção leve só quando o mês muda.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa, Regra 5). No cabeçalho entra pelo [CabecalhoApp](CabecalhoApp.md).

**Exemplo** (`movel/ecras/FolhaEditarParcela.tsx`):

```tsx
<SeletorMes mes={campos.primeiroMes} aoMudar={(m) => mudar({ primeiroMes: m })} />
```
