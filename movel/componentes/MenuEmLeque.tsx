// O leque de botões do «+» e do «Mais» da barra de abas: sem folha, por cima de tudo. Um véu fecha-o
// ao toque em qualquer sítio fora dos botões. `arco` (o «+»: os botões abrem em leque sobre o botão
// do meio) e `coluna` (o «Mais»: os botões sobem em pilha a partir do canto direito). Quem o monta
// decide o que cada botão faz, inclusive fechá-lo (`aoFechar`), e deixa a barra por cima dele.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { adaptarAoIdioma, useIdioma } from "../idioma/idioma";
import type { IconeAba } from "../navegacao/abas";
import { alvo, duracao, espaco, icones, letra, mola, peso, raio, useTema } from "../tema";
import { comOpacidade, useReduzirMovimento } from "./base";
import Texto from "./Texto";
import Toque from "./Toque";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";

export type FormaLeque = "arco" | "coluna";

export interface ItemLeque {
  id: string;
  rotulo: string;
  Icone: IconeAba;
  /** Cor do ícone (a da categoria, no registo). Sem ela o ícone veste a cor do texto. */
  cor?: string;
  /** Só se ouve (accessibilityHint): no ecrã o rótulo já chega. */
  dica?: string;
  selecionado?: boolean;
  aoEscolher: () => void;
}

/** Largura de cada botão do arco; o passo entre botões é esta largura mais um espaço. */
const LARGURA_ARCO = 88;
/** Quanto o botão do meio sobe acima dos das pontas (o arco). */
const ELEVACAO_ARCO = 56;
/** Largura mínima de um botão da coluna: alinha as pílulas pela direita sem ficarem desiguais. */
const LARGURA_COLUNA = 168;
/** De onde os botões partem, abaixo da posição final: perto do botão da barra que abriu o leque. */
const DESCIDA = alvo * 2;
const ESCALA_INICIAL = 0.6;
/** Opacidade do fundo do quadrado do ícone (a mesma do antigo menu do «+»). */
const OPACIDADE_ICONE = 0.16;

/** Posição de cada botão do arco, a contar do centro (`x`) e da linha de base (`y`, para cima): o
 *  do meio é o mais alto e as pontas assentam na base, numa parábola. Com 2 botões ficam lado a
 *  lado. Função pura. */
export function posicaoNoArco(indice: number, total: number): { x: number; y: number } {
  const meio = (total - 1) / 2;
  const desvio = indice - meio;
  return {
    x: desvio * (LARGURA_ARCO + espaco.medio),
    y: meio > 0.5 ? ELEVACAO_ARCO * (1 - (desvio / meio) ** 2) : 0,
  };
}

interface PropsBotao {
  item: ItemLeque;
  indice: number;
  total: number;
  aberto: boolean;
  forma: FormaLeque;
  reduzir: boolean;
}

function BotaoDoLeque({ item, indice, total, aberto, forma, reduzir }: PropsBotao) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const progresso = useSharedValue(0);
  const arco = forma === "arco";
  const { x, y } = arco ? posicaoNoArco(indice, total) : { x: 0, y: 0 };
  // Entra pela ordem em que se lê: no arco da esquerda para a direita, na coluna de baixo para cima
  // (do «Mais» para fora). Ao fechar recolhem ao contrário.
  const ordem = arco ? indice : total - 1 - indice;

  useEffect(() => {
    const destino = aberto ? 1 : 0;
    const passo = aberto ? ordem : total - 1 - ordem;
    progresso.set(
      reduzir
        ? withTiming(destino, { duration: duracao.rapido })
        : withDelay(passo * duracao.escalonarMenu, withSpring(destino, mola.padrao)),
    );
  }, [aberto, ordem, total, reduzir, progresso]);

  const animado = useAnimatedStyle(() => {
    const p = progresso.get();
    return {
      opacity: p,
      transform: reduzir
        ? []
        : [
            { translateX: x * p },
            { translateY: (1 - p) * (DESCIDA + y) },
            { scale: ESCALA_INICIAL + (1 - ESCALA_INICIAL) * p },
          ],
    };
  }, [x, y, reduzir]);

  const corTexto = item.selecionado ? tema.destaqueTexto : tema.texto;
  const corIcone = item.cor ?? corTexto;
  return (
    // Os recipientes deixam passar o toque (`box-none`): só os botões e o véu o apanham.
    <Animated.View
      pointerEvents="box-none"
      style={[arco ? { position: "absolute", left: 0, right: 0, bottom: y } : null, animado]}
    >
      <View pointerEvents="box-none" style={arco ? estilos.centrar : null}>
        <Toque
          resposta="encolher"
          accessibilityRole="button"
          accessibilityLabel={adaptar(item.rotulo)}
          accessibilityHint={item.dica ? adaptar(item.dica) : undefined}
          accessibilityState={
            item.selecionado === undefined ? undefined : { selected: item.selecionado }
          }
          onPress={item.aoEscolher}
          style={[
            estilos.botao,
            arco ? estilos.botaoArco : estilos.botaoColuna,
            {
              backgroundColor: item.selecionado ? tema.superficie2 : tema.superficie,
              borderColor: tema.contorno,
              ...tema.sombraCartao,
            },
          ]}
        >
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              arco ? estilos.quadradoIcone : null,
              arco && item.cor
                ? { backgroundColor: comOpacidade(item.cor, OPACIDADE_ICONE) }
                : null,
            ]}
          >
            <item.Icone size={arco ? icones.grande : icones.medio} color={corIcone} />
          </View>
          <Texto
            numberOfLines={arco ? 2 : 1}
            maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
            style={{
              color: corTexto,
              fontSize: letra.corpo,
              fontWeight: peso.medio,
              textAlign: arco ? "center" : "left",
            }}
          >
            {item.rotulo}
          </Texto>
        </Toque>
      </View>
    </Animated.View>
  );
}

/** `topoDaBarra`: distância do fundo do ecrã ao topo da barra de abas; o leque nasce logo acima.
 *  `margemLateral`: a margem da barra, por onde a `coluna` se alinha (à direita, sobre o «Mais»).
 *  Fica montado o tempo de os botões recolherem e depois sai da árvore. */
export default function MenuEmLeque({
  aberto,
  aoFechar,
  itens,
  forma,
  topoDaBarra,
  margemLateral,
}: {
  aberto: boolean;
  aoFechar: () => void;
  itens: ItemLeque[];
  forma: FormaLeque;
  topoDaBarra: number;
  margemLateral: number;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const veu = useSharedValue(0);
  const [montado, setMontado] = useState(aberto);
  // Abre a meio de uma saída ou a frio: monta já, no mesmo desenho.
  if (aberto && !montado) setMontado(true);
  const saida = reduzir
    ? duracao.rapido
    : duracao.mola + (itens.length - 1) * duracao.escalonarMenu;

  useEffect(() => {
    veu.set(withTiming(aberto ? 1 : 0, { duration: reduzir ? duracao.rapido : duracao.saida }));
  }, [aberto, reduzir, veu]);

  useEffect(() => {
    if (aberto || !montado) return;
    const t = setTimeout(() => setMontado(false), saida);
    return () => clearTimeout(t);
  }, [aberto, montado, saida]);

  const estiloVeu = useAnimatedStyle(() => ({ opacity: veu.get() }));

  if (!montado) return null;
  const base = topoDaBarra + espaco.medio;
  return (
    <View
      testID={`leque-${forma}`}
      pointerEvents={aberto ? "box-none" : "none"}
      // O leitor de ecrã só vê o leque aberto, e o resto fica de fora (a barra, a página). Só o iOS
      // tem `accessibilityViewIsModal` e o gesto de escapar (dois dedos em Z); no Android o véu e o
      // botão «Fechar menu» chegam.
      accessibilityViewIsModal={aberto}
      onAccessibilityEscape={aoFechar}
      accessibilityElementsHidden={!aberto}
      importantForAccessibility={aberto ? "auto" : "no-hide-descendants"}
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: tema.veu }, estiloVeu]}
      />
      {/* O véu: um toque em qualquer sítio fora dos botões fecha. Para o leitor é um botão. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={adaptarAoIdioma("Fechar menu")}
        onPress={aoFechar}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="box-none"
        style={
          forma === "arco"
            ? { position: "absolute", left: 0, right: 0, bottom: base }
            : [estilos.coluna, { right: margemLateral, bottom: base }]
        }
      >
        {itens.map((item, i) => (
          <BotaoDoLeque
            key={item.id}
            item={item}
            indice={i}
            total={itens.length}
            aberto={aberto}
            forma={forma}
            reduzir={reduzir}
          />
        ))}
      </View>
    </View>
  );
}

const estilos = {
  centrar: { alignItems: "center" },
  coluna: { position: "absolute", alignItems: "flex-end", gap: espaco.medio },
  botao: { minHeight: alvo, alignItems: "center", borderWidth: StyleSheet.hairlineWidth },
  botaoArco: {
    width: LARGURA_ARCO,
    flexDirection: "column",
    gap: espaco.rotulo,
    padding: espaco.medio,
    borderRadius: raio.cartao,
  },
  botaoColuna: {
    minWidth: LARGURA_COLUNA,
    minHeight: alvo + espaco.medio,
    flexDirection: "row",
    gap: espaco.bloco,
    paddingHorizontal: espaco.margem,
    borderRadius: raio.capsula,
  },
  quadradoIcone: {
    width: alvo,
    height: alvo,
    borderRadius: raio.pequeno,
    alignItems: "center",
    justifyContent: "center",
  },
} as const;
