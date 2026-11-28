# BarraAbas

**Para que serve:** a barra de abas da app: uma cápsula de vidro flutuante com Início, Receitas, o «+» ao centro, Despesas e Mais. «Mais» abre uma folha com as outras abas (sem Veículo se o módulo estiver desligado). O «+» abre o [MenuRegisto](MenuRegisto.md) e depois o [RegistoRapido](RegistoRapido.md). Também monta a folha [CartaoDoPagamento](CartaoDoPagamento.md) quando se edita o pagamento de uma parcela.

**Props principais** (`movel/componentes/BarraAbas.tsx`): `state`, `navigateToTab`, `insets` (vêm do navegador de abas). Exporta também `ALTURA_BARRA`, `margemInferiorBarra` e `useRecuoSobBarra` (o recuo de fim de página para o conteúdo não ficar por baixo da barra).

**Estados:** aba ativa (pílula de 44 que desliza com mola sem ressalto; com movimento reduzido salta); aba Mais mostra a página aberta vinda do menu; vidro sólido com «Reduzir transparência» ([FundoVidro](FundoVidro.md)).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secções Barra de abas na app nativa e Movimento e vibração, Regras 5 e 10): trocar de aba não anima nem vibra; só o círculo desliza; tokens `sombraBarra` e `vidroBrilho` de `movel/tema.ts`.

**Exemplo** (`movel/app/(conta)/(abas)/_layout.tsx`):

```tsx
tabBar={(props) => <BarraAbas {...props} />}
```
