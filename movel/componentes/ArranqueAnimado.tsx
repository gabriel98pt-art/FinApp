import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";
import { useContaPronta } from "../sessao/syncEstado";
import { CORES_ARRANQUE, duracao } from "../tema";
import { useReduzirMovimento } from "./base";

// O desenho vem do `icon.png` (1024 × 1024); o `viewBox` é o recorte do `splash-icon.png`. No ecrã
// o quadrado tem 200 pt (o `imageWidth` do splash): multiplica-se por `K`.
const LADO = 200;
const RECORTE = { x: 209, y: 209, lado: 604 };
const K = LADO / RECORTE.lado;
const ARCO = { cx: 511, cy: 511, raio: 260, traco: 84 };
/** Ângulos desde o topo, no sentido dos ponteiros; o seguinte fica por cima do anterior. */
const ARCOS = [
  { de: 6, ate: 150, cor: CORES_ARRANQUE.verde },
  { de: 156, ate: 240, cor: CORES_ARRANQUE.azul },
  { de: 246, ate: 354, cor: CORES_ARRANQUE.laranja },
] as const;
const PAPEL = { x: 404, y: 364, largura: 216, altura: 296, canto: 24 };
/** Esquerda e direita da linha, centro vertical e espessura; `atraso` e `ms` são o quando e o quanto
 *  leva a escrever-se (a velocidade é a mesma nas três). */
const LINHAS = [
  {
    de: 436,
    ate: 588,
    y: 436,
    espessura: 16,
    cor: CORES_ARRANQUE.tinta,
    atraso: 200,
    ms: duracao.arranqueLinha,
  },
  {
    de: 436,
    ate: 588,
    y: 488,
    espessura: 16,
    cor: CORES_ARRANQUE.tinta,
    atraso: 560,
    ms: duracao.arranqueLinha,
  },
  {
    de: 436,
    ate: 547,
    y: 559,
    espessura: 15,
    cor: CORES_ARRANQUE.rosa,
    atraso: 920,
    ms: duracao.arranqueLinhaCurta,
  },
] as const;
/** Com «reduzir movimento»: as linhas esperam e aparecem juntas; a camada sai mais cedo. */
const MINIMO_REDUZIDO = 600;

/** Ponto do anel a `graus` desde o topo. */
const ponto = (graus: number) => {
  const rad = (graus * Math.PI) / 180;
  return `${ARCO.cx + ARCO.raio * Math.sin(rad)} ${ARCO.cy - ARCO.raio * Math.cos(rad)}`;
};
/** Arco do anel (nenhum passa de 180°, por isso a bandeira de arco grande fica a 0). */
const caminhoDoArco = (de: number, ate: number) =>
  `M${ponto(de)} A${ARCO.raio} ${ARCO.raio} 0 0 1 ${ponto(ate)}`;

/** Uma linha do papel: uma calha com cantos redondos e, lá dentro, uma barra igual que desliza da
 *  esquerda (só transformação, nada de animar larguras). Com movimento reduzido não desliza: a
 *  calha ganha opacidade. */
function Linha({
  linha,
  atraso,
  duracaoMs,
  reduzir,
}: {
  linha: (typeof LINHAS)[number];
  atraso: number;
  duracaoMs: number;
  reduzir: boolean;
}) {
  const largura = (linha.ate - linha.de) * K;
  const altura = linha.espessura * K;
  const progresso = useSharedValue(0);
  useEffect(() => {
    progresso.set(withDelay(atraso, withTiming(1, { duration: duracaoMs, easing: Easing.linear })));
  }, [atraso, duracaoMs, progresso]);
  const calha = useAnimatedStyle(() => (reduzir ? { opacity: progresso.value } : {}));
  const barra = useAnimatedStyle(() =>
    reduzir ? {} : { transform: [{ translateX: (progresso.value - 1) * largura }] },
  );
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          left: (linha.de - RECORTE.x) * K,
          top: (linha.y - linha.espessura / 2 - RECORTE.y) * K,
          width: largura,
          height: altura,
          borderRadius: altura / 2,
          overflow: "hidden",
        },
        calha,
      ]}
    >
      <Animated.View
        style={[{ width: largura, height: altura, backgroundColor: linha.cor }, barra]}
      />
    </Animated.View>
  );
}

/** A camada do arranque a frio: o anel do ícone dá uma volta e, dentro dele, as três linhas
 *  escrevem-se no papel em branco; depois desvanece para a app (`docs/planos/arranque-animado.md`).
 *  Fica pelo menos `arranqueMinimo` e no máximo `arranqueMaximo`, mesmo sem resposta da conta. Só
 *  existe uma vez: depois de sair não volta (sair e entrar noutra conta não a repete).
 *  `aoSair` avisa quando começa a desvanecer (a barra de estado volta ao tema). */
export default function ArranqueAnimado({ aoSair }: { aoSair?: () => void }) {
  const reduzir = useReduzirMovimento();
  const pronta = useContaPronta();
  const [minimo, setMinimo] = useState(false);
  const [maximo, setMaximo] = useState(false);
  const [aSair, setASair] = useState(false);
  const [fora, setFora] = useState(false);
  const giro = useSharedValue(0);
  const opacidade = useSharedValue(1);

  useEffect(() => {
    if (reduzir) return;
    // Uma volta e a pausa; 360° é igual a 0°, por isso o regresso a 0 não se vê.
    giro.set(
      withRepeat(
        withSequence(
          withTiming(360, {
            duration: duracao.arranqueVolta,
            easing: Easing.inOut(Easing.cubic),
          }),
          withDelay(duracao.arranquePausa, withTiming(0, { duration: 0 })),
        ),
        -1,
      ),
    );
    // A volta repete-se sem fim: pára-se ao desmontar e, abaixo, ao sair.
    return () => cancelAnimation(giro);
  }, [reduzir, giro]);

  // O componente devolve `null` depois de sair mas os hooks continuam no layout da raiz: sem isto o
  // giro seguia a correr na thread de UI durante toda a sessão.
  useEffect(() => {
    if (fora) cancelAnimation(giro);
  }, [fora, giro]);

  useEffect(() => {
    const a = setTimeout(() => setMinimo(true), reduzir ? MINIMO_REDUZIDO : duracao.arranqueMinimo);
    const b = setTimeout(() => setMaximo(true), duracao.arranqueMaximo);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [reduzir]);

  // Sai uma vez só: conta pronta e mínimo cumprido, ou o máximo.
  if (!aSair && (maximo || (pronta && minimo))) setASair(true);

  useEffect(() => {
    if (!aSair) return;
    aoSair?.();
    opacidade.set(withTiming(0, { duration: duracao.saida }));
    const t = setTimeout(() => setFora(true), duracao.saida);
    return () => clearTimeout(t);
    // `aoSair` fica de fora de propósito: a saída corre uma vez, mesmo que o pai mude de função.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aSair, opacidade]);

  const camada = useAnimatedStyle(() => ({ opacity: opacidade.value }));
  const anel = useAnimatedStyle(() => ({ transform: [{ rotate: `${giro.value}deg` }] }));

  if (fora) return null;
  return (
    <Animated.View
      testID="arranque-animado"
      // O esqueleto por baixo já diz ao leitor de ecrã que a app está a carregar.
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // Tapa os toques enquanto se vê; ao desvanecer deixa-os passar.
      pointerEvents={aSair ? "none" : "auto"}
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: CORES_ARRANQUE.fundo, alignItems: "center", justifyContent: "center" },
        camada,
      ]}
    >
      <View style={{ width: LADO, height: LADO }}>
        <Animated.View style={[StyleSheet.absoluteFill, anel]}>
          <Svg
            width={LADO}
            height={LADO}
            viewBox={`${RECORTE.x} ${RECORTE.y} ${RECORTE.lado} ${RECORTE.lado}`}
          >
            {ARCOS.map((a) => (
              <Path
                key={a.cor}
                d={caminhoDoArco(a.de, a.ate)}
                fill="none"
                stroke={a.cor}
                strokeWidth={ARCO.traco}
                strokeLinecap="round"
              />
            ))}
          </Svg>
        </Animated.View>
        <View
          style={{
            position: "absolute",
            left: (PAPEL.x - RECORTE.x) * K,
            top: (PAPEL.y - RECORTE.y) * K,
            width: PAPEL.largura * K,
            height: PAPEL.altura * K,
            borderRadius: PAPEL.canto * K,
            backgroundColor: CORES_ARRANQUE.papel,
          }}
        />
        {LINHAS.map((l) => (
          <Linha
            key={l.y}
            linha={l}
            atraso={reduzir ? duracao.rapido : l.atraso}
            duracaoMs={reduzir ? duracao.rapido : l.ms}
            reduzir={reduzir}
          />
        ))}
      </View>
    </Animated.View>
  );
}
