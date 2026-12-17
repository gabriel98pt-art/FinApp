# MenuRegisto

**Estado (17/12/2026):** a [BarraAbas](BarraAbas.md) já não o abre: o «+» abre o [MenuEmLeque](MenuEmLeque.md), sem folha. O componente fica sem uso por decisão do Gabriel (não se apaga código sem pedir); só `opcoesDoRegisto` (a lista das opções) é reutilizada pela barra.

**Para que serve:** o menu do «+» em folha: a primeira escolha antes do registo. Nova despesa, Nova receita e, só com o módulo Veículo ligado, Veículo. Cada linha usa a cor da categoria que a folha seguinte vai vestir.

**Props principais** (`movel/componentes/MenuRegisto.tsx`): `aberta`, `aoFechar`, `aoEscolher(tipo)`, `aoFicarFechada` (quem abre a folha seguinte espera por ele: duas folhas nativas não se trocam a meio da saída).

**Estados:** com ou sem a opção Veículo (`cfg.showVeiculo`). Cada linha tem nome e dica acessíveis.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5 e 7): linhas de pelo menos 44. Servia à [BarraAbas](BarraAbas.md); abria o [RegistoRapido](RegistoRapido.md).

**Exemplo** (como a barra o usava antes):

```tsx
<MenuRegisto
  aberta={menuRegistoAberto}
  aoFechar={() => setMenuRegistoAberto(false)}
  aoEscolher={aoEscolherTipo}
  aoFicarFechada={seguirDepoisDoMenu}
/>
```
