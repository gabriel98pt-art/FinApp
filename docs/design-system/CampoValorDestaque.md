# CampoValorDestaque

**Para que serve:** o valor grande e centrado do topo das folhas de registo: um rótulo pequeno em cima e o número grande por baixo. Por dentro é um [CampoMoeda](CampoMoeda.md); tocar em qualquer ponto do quadro foca o campo.

**Props principais** (`movel/componentes/CampoValorDestaque.tsx`): `rotulo` (Quanto? por omissão; também é o nome acessível), `valor`, `aoMudar`, `tom` (`receita` pinta de verde, só em receitas), `disabled`.

**Estados:** vazio (0,00 apagado); preenchido; receita (verde); desativado. A letra do número cresce até um teto (`ESCALA_MAXIMA_NUMERO`).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 7): sem símbolo de moeda, como na web; verde só para receita.

**Exemplo** (`movel/ecras/FolhasDeFatura.tsx`):

```tsx
<CampoValorDestaque
  rotulo="Valor (€) — pode ser parcial"
  valor={valor}
  aoMudar={setValor}
  disabled={ocupado}
/>
```
