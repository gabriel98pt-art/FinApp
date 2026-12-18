# TrocaAba

**Para que serve:** envolve o conteúdo abaixo de um [Segmentado](Segmentado.md) para dar uma transição direcional suave (mola horizontal e desvanecimento curto) sempre que a pílula selecionada muda.

**Props principais** (`movel/componentes/TrocaAba.tsx`): `chave` (identificador da aba ativa), `indice` (posição da aba na lista para calcular a direção do deslize), `children`, `style`, `testID`.

**Estados:** imóvel no primeiro desenho; ao trocar `chave`, desliza na direção de `indice` com `mola.padrao` e `duracao.saida`. Com movimento reduzido faz apenas desvanecimento de `duracao.rapido`.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1 e 6): molas e tempos vêm de `movel/tema.ts` e respeitam `useReduzirMovimento`.

**Exemplo** (`movel/ecras/EcraPlaneamento.tsx`):

```tsx
<TrocaAba
  chave={aba}
  indice={ABAS.findIndex((a) => a.valor === aba)}
  style={{ gap: espaco.margem }}
>
  {aba === "orcamento" ? <SecaoOrcamento /> : <SecaoMetas />}
</TrocaAba>
```
