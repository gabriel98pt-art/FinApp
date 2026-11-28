# TopoApp

**Para que serve:** o topo da app, a flutuar por cima do conteúdo: o [CabecalhoApp](CabecalhoApp.md) e a [FaixaSync](FaixaSync.md). Em repouso é transparente; passados 12 de rolagem ganha vidro e um fio fino.

**Props principais** (`movel/componentes/TopoApp.tsx`): `rota`, `aoVoltar`, `irPara`. Diz a sua altura à [Pagina](Pagina.md), que começa por baixo dele.

**Estados:** em repouso (transparente); rolado (vidro, só a opacidade muda, em `duracao.rapido`); sólido com «Reduzir transparência» ([FundoVidro](FundoVidro.md)).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 2, 6 e 10): topo transparente em repouso e com vidro ao rolar, padrão comum com a TVDE Pro.

**Exemplo** (`movel/app/(conta)/(abas)/_layout.tsx`):

```tsx
<TopoApp rota={route.name} irPara={irPara} aoVoltar={voltar} />
```
