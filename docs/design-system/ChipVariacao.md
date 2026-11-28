# ChipVariacao

**Para que serve:** o chip pequeno de variação contra uma referência: seta ▲ ou ▼ e o valor, na cor de quem vê se é boa ou má notícia.

**Props principais** (`movel/componentes/ChipVariacao.tsx`): `sentido` (`-1`, `0`, `1`, ou `null` para não desenhar nada), `texto`, `textoLido` (o que o leitor de ecrã diz no lugar do texto, por exemplo valor oculto no modo discreto), `pior` (`true`, `false` ou `null`).

**Estados:** pior (vermelho suave); melhor (verde suave); sem veredicto (cinzento); sem base de comparação (não aparece). O leitor de ecrã lê a frase inteira (`leituraDoChip`).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 8 e 11): vermelho aqui é aviso, não ação; o sentido vai além da cor (a seta).

**Exemplo** (`movel/ecras/EcraAnalise.tsx`):

```tsx
<ChipVariacao
  sentido={v.sentido}
  texto={textoDoChip(v, inteiro)}
  textoLido={textoDoChip(v, lidoInteiro)}
  pior={v.pior}
/>
```
