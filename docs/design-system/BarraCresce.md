# BarraCresce

**Para que serve:** a barra de progresso que cresce de 0 até ao valor ao entrar e desliza quando o valor muda. Exporta também o hook `useCrescer(alvo)`, que dá o mesmo movimento a outras formas (o [AnelProgresso](AnelProgresso.md)).

**Props principais** (`movel/componentes/BarraCresce.tsx`): `pct` (0 a 100, a largura), `style` (obrigatório: cor, altura e canto são de quem chama), `testID`.

**Estados:** a crescer (`duracao.entradaGrande`, a desacelerar); parada. Não anima a cada redesenho, só quando o valor é outro. Com movimento reduzido fica logo no valor final.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 6): tempo só por `duracao` de `movel/tema.ts`; cores do tema no `style`.

**Exemplo** (`movel/ecras/planeamento/SecaoMetas.tsx`):

```tsx
<BarraCresce
  testID="barra-progresso"
  pct={pct}
  style={{ height: "100%", borderRadius: raio.capsula, backgroundColor: tema.destaque }}
/>
```
