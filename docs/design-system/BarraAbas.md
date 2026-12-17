# BarraAbas

**Para que serve:** a barra de abas da app: uma cápsula de vidro flutuante com Início, Receitas, o «+» ao centro, Despesas e Mais. «Mais» abre um leque em coluna com as outras abas (sem Veículo se o módulo estiver desligado), a marcar a página aberta, e muda de página na hora. O «+» roda para «×» e abre um leque em arco, de bolhas redondas, com Despesa, Receita e Veículo; escolher um abre logo o [RegistoRapido](RegistoRapido.md). Os dois leques são o [MenuEmLeque](MenuEmLeque.md): sem folha, por cima do ecrã e por baixo da barra. Também monta a folha [CartaoDoPagamento](CartaoDoPagamento.md) quando se edita o pagamento de uma parcela.

**Props principais** (`movel/componentes/BarraAbas.tsx`): `state`, `navigateToTab`, `insets` (vêm do navegador de abas). Exporta também `ALTURA_BARRA`, `margemInferiorBarra` e `useRecuoSobBarra` (o recuo de fim de página para o conteúdo não ficar por baixo da barra).

**Estados:** aba ativa (pílula de 44 que desliza com mola sem ressalto; com movimento reduzido salta); a aba é sempre «Mais», com o ícone de três pontos, e fica ativa quando a página aberta é uma do leque (Caixa de saída e Importar contam como a página de onde se abrem); o item dessa página fica selecionado no leque; vidro sólido com «Reduzir transparência» ([FundoVidro](FundoVidro.md)).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secções Barra de abas na app nativa e Movimento e vibração, Regras 5 e 10): trocar de aba não anima nem vibra; só o círculo desliza; tokens `sombraBarra` e `vidroBrilho` de `movel/tema.ts`.

**Exemplo** (`movel/app/(conta)/(abas)/_layout.tsx`):

```tsx
tabBar={(props) => <BarraAbas {...props} />}
```
