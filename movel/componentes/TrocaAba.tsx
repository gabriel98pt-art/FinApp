import { useEffect, useRef, type ReactNode } from "react";
import type { StyleProp, ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { duracao, mola } from "../tema";
import { useReduzirMovimento } from "./base";

/** Envolve o conteúdo de uma secção controlada por pílulas (`Segmentado`) para animar a troca de
 *  aba na direção da escolha (mola + fade curto). No primeiro desenho não anima; com «Reduzir
 *  movimento» troca apenas com fade rápido de 150 ms. */
export default function TrocaAba({
  chave,
  indice,
  children,
  style,
  testID,
}: {
  chave: string;
  indice: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const reduzir = useReduzirMovimento();
  const prevChaveRef = useRef(chave);
  const prevIndiceRef = useRef(indice);
  const deslocamento = useSharedValue(0);
  const opacidade = useSharedValue(1);

  useEffect(() => {
    if (prevChaveRef.current === chave) {
      prevIndiceRef.current = indice;
      return;
    }
    const direcao = indice >= prevIndiceRef.current ? 1 : -1;
    prevChaveRef.current = chave;
    prevIndiceRef.current = indice;

    if (reduzir) {
      deslocamento.set(0);
      opacidade.set(0.7);
      opacidade.set(withTiming(1, { duration: duracao.rapido, easing: Easing.out(Easing.cubic) }));
      return;
    }

    deslocamento.set(direcao * 18);
    opacidade.set(0.55);
    deslocamento.set(withSpring(0, mola.padrao));
    opacidade.set(withTiming(1, { duration: duracao.saida, easing: Easing.out(Easing.cubic) }));
  }, [chave, indice, reduzir, deslocamento, opacidade]);

  const estiloAnimado = useAnimatedStyle(() => ({
    opacity: opacidade.get(),
    transform: reduzir ? [] : [{ translateX: deslocamento.get() }],
  }));

  return (
    <Animated.View testID={testID} style={[style, estiloAnimado]}>
      {children}
    </Animated.View>
  );
}
