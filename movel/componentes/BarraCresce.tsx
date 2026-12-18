import { useEffect } from "react";
import type { ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import { duracao } from "../tema";
import { useReduzirMovimento } from "./base";

/** O valor que cresce de 0 até `alvo` ao entrar e que desliza para o novo valor quando `alvo` muda
 *  (`duracao.entradaGrande`, a desacelerar; como as barras e anéis da web). Não anima a cada
 *  re-render: só quando o alvo é outro. Com movimento reduzido fica logo no valor final.
 *  `indice` escalona barras vizinhas: cada uma parte `duracao.escalonar` depois da anterior. */
export function useCrescer(alvo: number, indice = 0) {
  const reduzir = useReduzirMovimento();
  const v = useSharedValue(reduzir ? alvo : 0);
  useEffect(() => {
    v.set(
      reduzir
        ? alvo
        : withDelay(
            indice * duracao.escalonar,
            withTiming(alvo, {
              duration: duracao.entradaGrande,
              easing: Easing.out(Easing.cubic),
            }),
          ),
    );
  }, [alvo, indice, reduzir, v]);
  return v;
}

/** Barra de progresso sem filhos: `pct` (0 a 100) é a largura, que cresce com `useCrescer`. */
export default function BarraCresce({
  pct,
  indice = 0,
  style,
  testID,
}: {
  pct: number;
  indice?: number;
  style: ViewStyle;
  testID?: string;
}) {
  const v = useCrescer(pct, indice);
  const animado = useAnimatedStyle(() => ({ width: `${v.value}%` }));
  return <Animated.View testID={testID} style={[style, animado]} />;
}
