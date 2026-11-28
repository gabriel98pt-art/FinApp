import { useState } from "react";
import {
  Pressable,
  StyleSheet,
  type PressableProps,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { duracao, raio, useTema } from "../tema";
import { useReduzirMovimento } from "./base";

/** As duas únicas respostas ao toque da app, iguais em todo o lado:
 *  `encolher` (botões e ícones redondos): escala 1 → 0,97, como o `Botao`;
 *  `fundo` (linhas de lista): um fundo suave que surge, sem mexer na escala.
 *  Ambas passam em `duracao.rapido` (150 ms) em vez de saltar. Com movimento reduzido o
 *  `encolher` troca a escala por uma ligeira opacidade; o `fundo` já só mexe na cor. */
export type RespostaToque = "encolher" | "fundo";

type EstiloToque =
  StyleProp<ViewStyle> | ((estado: PressableStateCallbackType) => StyleProp<ViewStyle>);

interface Props extends Omit<PressableProps, "style"> {
  resposta: RespostaToque;
  /** Como no `Pressable`: um estilo ou uma função de `{ pressed }`. */
  style?: EstiloToque;
}

const AnimadoPressable = Animated.createAnimatedComponent(Pressable);

export default function Toque({
  resposta,
  style,
  children,
  onPressIn,
  onPressOut,
  ...resto
}: Props) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const [pressed, setPressed] = useState(false);
  const progresso = useSharedValue(0);

  const estilo = typeof style === "function" ? style({ pressed, hovered: false }) : style;
  const plano = StyleSheet.flatten(estilo);
  const raioDoFundo = plano?.borderRadius;
  // A opacidade do próprio estilo (ex.: botão desativado) fica; o toque só a baixa mais.
  const opacidadeBase = typeof plano?.opacity === "number" ? plano.opacity : 1;

  const animado = useAnimatedStyle(() => {
    const p = progresso.value;
    if (resposta !== "encolher") return {};
    return reduzir
      ? { opacity: opacidadeBase * (1 - 0.3 * p) }
      : { transform: [{ scale: 1 - 0.03 * p }] };
  }, [resposta, reduzir, opacidadeBase]);
  const fundoAnimado = useAnimatedStyle(() => ({ opacity: progresso.value }), []);

  const mudar = (premido: boolean) => {
    setPressed(premido);
    progresso.set(withTiming(premido ? 1 : 0, { duration: duracao.rapido }));
  };

  return (
    <AnimadoPressable
      {...resto}
      onPressIn={(e) => {
        mudar(true);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        mudar(false);
        onPressOut?.(e);
      }}
      style={[estilo, animado]}
    >
      {resposta === "fundo" ? (
        <Animated.View
          pointerEvents="none"
          testID="toque-fundo"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: tema.superficie2, borderRadius: raioDoFundo ?? raio.pequeno },
            fundoAnimado,
          ]}
        />
      ) : null}
      {typeof children === "function" ? children({ pressed, hovered: false }) : children}
    </AnimadoPressable>
  );
}
