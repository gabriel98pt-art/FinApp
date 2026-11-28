# MenuRegisto

**Para que serve:** o menu do «+»: a primeira escolha antes do registo. Nova despesa, Nova receita e, só com o módulo Veículo ligado, Veículo. Cada linha usa a cor da categoria que a folha seguinte vai vestir.

**Props principais** (`movel/componentes/MenuRegisto.tsx`): `aberta`, `aoFechar`, `aoEscolher(tipo)`, `aoFicarFechada` (quem abre a folha seguinte espera por ele: duas folhas nativas não se trocam a meio da saída).

**Estados:** com ou sem a opção Veículo (`cfg.showVeiculo`). Cada linha tem nome e dica acessíveis.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5 e 7): linhas de pelo menos 44. Aberto pela [BarraAbas](BarraAbas.md); abre o [RegistoRapido](RegistoRapido.md).

**Exemplo** (`movel/componentes/BarraAbas.tsx`):

```tsx
<MenuRegisto
  aberta={menuRegistoAberto}
  aoFechar={() => setMenuRegistoAberto(false)}
  aoEscolher={aoEscolherTipo}
  aoFicarFechada={seguirDepoisDoMenu}
/>
```
