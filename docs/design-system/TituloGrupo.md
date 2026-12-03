# TituloGrupo

**Para que serve:** o título discreto de um grupo dentro de uma lista («Contas», «Cartões de crédito»): texto suave e pequeno, sem caixa. Só aparece quando o grupo tem itens.

**Props principais** (`movel/componentes/TituloGrupo.tsx`): `titulo`.

**Estados:** um só. Para o leitor de ecrã é um cabeçalho; o tamanho respeita a letra grande até ao limite dos cromos (`ESCALA_MAXIMA_CROMO`).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1 e 3): cor e tamanho só por token (`textoSuave`, `letra.rotulo`).

**Exemplo** (`movel/ecras/definicoes/FolhaContasCartoes.tsx`):

```tsx
{
  contas.length > 0 && <TituloGrupo titulo="Contas" />;
}
```
