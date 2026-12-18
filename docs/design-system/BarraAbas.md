# BarraAbas

**Para que serve:** a barra fixa da app (Control Fin 2.0): uma cápsula de vidro flutuante com Início, Extrato, o «+» ao centro, Carteira e Planear. O «+» roda para «×» e abre um leque em arco, de bolhas redondas, com Despesa, Receita e Veículo; escolher um abre logo o [RegistoRapido](RegistoRapido.md). O leque é o [MenuEmLeque](MenuEmLeque.md): sem folha, por cima do ecrã e por baixo da barra. Também monta a folha [CartaoDoPagamento](CartaoDoPagamento.md) e os painéis de edição rápida ([PainelEditarDespesa](PainelEditarDespesa.md) e [PainelEditarReceita](PainelEditarReceita.md)).

**Props principais** (`movel/componentes/BarraAbas.tsx`): `state`, `navigateToTab`, `insets` (vêm do navegador de abas). Exporta também `ALTURA_BARRA`, `margemInferiorBarra` e `useRecuoSobBarra` (o recuo de fim de página para o conteúdo não ficar por baixo da barra).

**Estados:** aba ativa (pílula de 44 que desliza com mola sem ressalto; com movimento reduzido salta) entre os 4 destinos fixos (`Início`, `Extrato`, `Carteira`, `Planear`); subpáginas mantêm a pílula na aba mãe (Importar → `Extrato`, Análise → `Planear`, Veículo → `Início`); vidro sólido com «Reduzir transparência» ([FundoVidro](FundoVidro.md)).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secções Barra de abas na app nativa e Movimento e vibração, Regras 5 e 10): trocar de aba não anima nem vibra; só o círculo desliza; tokens `sombraBarra` e `vidroBrilho` de `movel/tema.ts`.

**Exemplo** (`movel/app/(conta)/(abas)/_layout.tsx`):

```tsx
tabBar={(props) => <BarraAbas {...props} />}
```
