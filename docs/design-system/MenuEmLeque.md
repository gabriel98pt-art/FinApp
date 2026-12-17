# MenuEmLeque

**Para que serve:** o leque de botões do «+» e do «Mais» da barra de abas, sem folha. Desenha-se por cima do ecrã (e por baixo da barra, que fica à vista) com um véu atrás: um toque em qualquer sítio fora dos botões fecha-o. `arco`: os botões abrem em leque sobre o botão do meio (o «+»: Despesa, Receita e, com o módulo ligado, Veículo). `coluna`: os botões sobem em pilha a partir do canto direito (o «Mais»: Cartões, Planear, Análise e Veículo). Substituiu as folhas desses dois menus.

**Props principais** (`movel/componentes/MenuEmLeque.tsx`): `aberto`, `aoFechar`, `itens` (`ItemLeque`: `id`, `rotulo`, `Icone`, `cor?`, `dica?`, `selecionado?`, `aoEscolher`), `forma` (`"arco"` ou `"coluna"`), `topoDaBarra` (do fundo do ecrã ao topo da barra) e `margemLateral` (a da barra, por onde a coluna se alinha). Exporta também `posicaoNoArco(indice, total)`, função pura com teste. Quem o monta decide o que cada botão faz, inclusive fechar o leque: o componente só chama `aoEscolher`.

**Estados:** fechado (não desenha nada), aberto, a recolher (ainda montado o tempo de os botões recolherem, mas já sem leitor de ecrã e sem apanhar toques) e com movimento reduzido. Um botão `selecionado` veste o texto de destaque e anuncia-se selecionado.

**Movimento** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa): os botões entram com `mola.padrao` (sem ressalto), escalonados por `duracao.escalonarMenu` (35 ms): no arco da esquerda para a direita, na coluna de baixo para cima; ao fechar recolhem ao contrário. O véu usa `tema.veu` e passa em `duracao.saida`. Com «Reduzir movimento» só aparece e desaparece em `duracao.rapido` (150 ms), sem mola, sem escalonar e sem deslize. Sem vibração.

**Regras que lhe tocam** (Regras 4, 5, 6 e 7, e a regra 10 do `DESIGN.md`): cada botão tem pelo menos 44 de altura; cores, espaços e ícones só pelo tema; claro e escuro; sem aspas «» nos textos. Acessibilidade: o leque aberto é modal (`accessibilityViewIsModal`, só iOS) e o gesto de escapar fecha-o (`onAccessibilityEscape`); o véu é um botão «Fechar menu» para o leitor; cada botão tem papel, nome e, no «+», dica. No Android o véu e o «Fechar menu» chegam.

**Exemplo** (`movel/componentes/BarraAbas.tsx`):

```tsx
<MenuEmLeque
  forma="arco"
  aberto={menuRegistoAberto}
  aoFechar={() => setMenuRegistoAberto(false)}
  itens={itensRegisto}
  topoDaBarra={topoDaBarra}
  margemLateral={MARGEM_LATERAL}
/>
```

Ver também a [BarraAbas](BarraAbas.md) (dona dos dois leques) e o [RegistoRapido](RegistoRapido.md) (a folha que o arco abre).
