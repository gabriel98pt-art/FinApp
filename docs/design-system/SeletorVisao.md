# SeletorVisao

**Para que serve:** o alternador Mês e Semana acima de uma lista; com Semana escolhida mostra também as setas das semanas. Exporta as duas peças soltas: `AlternadorVisao` (só o alternador, que cabe na linha do título) e `SeletorSemana` (só as setas e o nome da semana).

**Props principais** (`movel/componentes/SeletorVisao.tsx`): `valor` (`mes` ou `semana`), `aoMudar`, `semanas`, `semanaIdx`, `aoMudarSemana`.

**Estados:** Mês; Semana (com setas, que se desligam nas pontas).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regra 5): o alternador é o [Segmentado](Segmentado.md) em pílulas; as setas têm 44 e o mesmo desenho do [SeletorMes](SeletorMes.md).

**Exemplo** (`movel/ecras/veiculo/SecaoAbastecimentos.tsx`):

```tsx
<SeletorVisao
  valor={visao}
  aoMudar={aoMudarVisao}
  semanas={semanas}
  semanaIdx={semanaIdx}
  aoMudarSemana={aoMudarSemana}
/>
```
