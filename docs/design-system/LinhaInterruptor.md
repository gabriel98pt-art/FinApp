# LinhaInterruptor

**Para que serve:** a linha de Definições com um interruptor (o `Switch` do React Native, que serve iOS e Android). A linha toda é o alvo de toque e chega ao leitor de ecrã como um só interruptor, com o título e o estado; o `Switch` é só o desenho.

**Props principais** (`movel/componentes/LinhaInterruptor.tsx`): `titulo`, `ligado`, `aoAlternar` (não recebe o valor novo: quem chama grava o contrário do que a configuração tem nesse instante), `desativado` (enquanto um pedido corre), `Icone`.

**Estados:** ligado; desligado; desativado (meia opacidade, um segundo toque não pede outra vez). Cada toque vibra com seleção leve.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), secção Movimento e vibração na app nativa, Regras 5, 6 e 8): altura mínima `altura.linhaLista`; vibração só por `movel/componentes/vibrar.ts`.

**Contraste do ligado (por decidir):** o trilho ligado usa a terracota do tema (`tema.destaque`), que dá cerca de 2,81:1 sobre o fundo, abaixo dos 3:1 que a WCAG pede a componentes. Fica assim por decisão de identidade do Gabriel. O estado lê-se também pela posição do botão do interruptor e é dito ao leitor de ecrã, por isso não depende só da cor.

**Exemplo** (`movel/ecras/EcraDefinicoes.tsx`):

```tsx
<LinhaInterruptor
  titulo="Modo discreto"
  ligado={cfg.modoDiscreto}
  desativado={discreto.emCurso}
  aoAlternar={() => void discreto.alterar((uid) => alternarModoDiscreto(uid))}
/>
```
