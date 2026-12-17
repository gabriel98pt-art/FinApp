# MenuEmLeque

**Para que serve:** o leque de botões do «+» e do «Mais» da barra de abas, sem folha. Desenha-se por cima do ecrã (e por baixo da barra, que fica à vista) com um véu desfocado atrás: um toque em qualquer sítio fora dos botões fecha-o. `arco`: os botões abrem em leque sobre o botão do meio (o «+»: Despesa, Receita e, com o módulo ligado, Veículo); cada um é uma bolha redonda de 72 com a cor da categoria, o ícone branco grande, uma sombra suave da própria cor e um fio claro de 1 por dentro, e por baixo o nome numa cápsula de vidro opaco (`tema.vidroSolido`), numa só linha. `coluna`: os botões sobem em pilha a partir do canto direito (o «Mais»: Cartões, Planear, Análise e Veículo); cada um é uma cápsula de vidro opaco com o nome à esquerda e a bolha do ícone (44) à direita, junto ao «Mais». Substituiu as folhas desses dois menus.

**Props principais** (`movel/componentes/MenuEmLeque.tsx`): `aberto`, `aoFechar`, `itens` (`ItemLeque`: `id`, `rotulo`, `Icone`, `cor?` (a cor da bolha do arco), `dica?`, `selecionado?`, `aoEscolher`), `forma` (`"arco"` ou `"coluna"`), `topoDaBarra` (do fundo do ecrã ao topo da barra) e `margemLateral` (a da barra, por onde a coluna se alinha). Exporta também `posicaoNoArco(indice, total)` e `fundoDaBolha(cor)`, funções puras com teste, e as medidas `LARGURA_ARCO` e `DIAMETRO_BOLHA_ARCO`. Quem o monta decide o que cada botão faz, inclusive fechar o leque: o componente só chama `aoEscolher`.

**Estados:** fechado (não desenha nada), aberto, a recolher (ainda montado o tempo de os botões recolherem, mas já sem leitor de ecrã e sem apanhar toques) e com movimento reduzido. Na coluna, o botão `selecionado` (a página aberta) é a cápsula na cor de destaque, com o texto `sobreDestaque`, um visto no fim e a bolha do ícone invertida; as outras ficam em vidro. Em ambas as formas anuncia-se selecionado. No arco não há seleção.

**Cores e contraste:** só pelos tokens do tema. A bolha do arco usa a cor da categoria; se o ícone branco não a lê (menos de 3:1; hoje acontece nas três: Despesa, Receita e Veículo), `fundoDaBolha` escurece só o fundo da bolha com `degradeDoAcento` (4,5:1) e a sombra veste essa cor. As cores de categoria não mudam com o tema, por isso vale para os 12. O nome lê-se com `tema.texto` sobre `tema.vidroSolido` em qualquer tema.

**Véu:** `BlurView` do `expo-blur` (intensidade 40, com o tom do modo do tema) por baixo de `tema.veu`; a opacidade anima no próprio desfoque, porque um pai com opacidade menor que 1 apaga o desfoque do iOS durante o fade. Só no iOS e sem «Reduzir transparência» ([FundoVidro](FundoVidro.md), `useVidroAtivo`); no resto fica só o `tema.veu` liso.

**Movimento** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa): os botões entram com `mola.padrao` (sem ressalto), escalonados por `duracao.escalonarMenu` (35 ms): no arco da esquerda para a direita, na coluna de baixo para cima; ao fechar recolhem ao contrário. O véu (desfoque e cor) passa em `duracao.saida`. Com «Reduzir movimento» só aparece e desaparece em `duracao.rapido` (150 ms), sem mola, sem escalonar e sem deslize. Sem vibração.

**Regras que lhe tocam** (Regras 4, 5, 6 e 7, e a regra 10 do `DESIGN.md`): cada botão (bolha e nome juntos, ou a cápsula) tem pelo menos 44 de altura; cores, espaços e ícones só pelo tema; claro e escuro; sem aspas «» nos textos. Acessibilidade: o leque aberto é modal (`accessibilityViewIsModal`, só iOS) e o gesto de escapar fecha-o (`onAccessibilityEscape`); o véu é um botão «Fechar menu» para o leitor; cada botão tem papel, nome e, no «+», dica. No Android o véu e o «Fechar menu» chegam.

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
