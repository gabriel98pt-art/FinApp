import { useContext, useEffect } from "react";
import { AccessibilityInfo, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { useToastStore } from "@partilhado/stores/toastStore";
import { alvo, duracao, espaco, letra, mola, raio, useTema, peso } from "../tema";
import { useIdioma } from "../idioma/idioma";
import { useReduzirMovimento } from "./base";
import Texto from "./Texto";

/** Aviso em cápsula que desce do topo, por baixo do entalhe: uma linha, centrada, uma mensagem
 *  de cada vez (o `toastStore` decide quando some). No topo e não em baixo como na web, porque
 *  em baixo o teclado tapava-o. Montar uma vez, na raiz da app. */
export default function Toast() {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const reduzir = useReduzirMovimento();
  const topo = useContext(SafeAreaInsetsContext)?.top ?? 0;
  const mensagem = useToastStore((s) => s.mensagem);
  const visivel = useToastStore((s) => s.visivel);
  const progresso = useSharedValue(0);

  useEffect(() => {
    if (visivel) {
      progresso.set(
        reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao),
      );
      // O aviso não tem foco: o leitor de ecrã anuncia-o.
      if (mensagem) AccessibilityInfo.announceForAccessibility(adaptar(mensagem));
    } else {
      progresso.set(withTiming(0, { duration: duracao.saida }));
    }
  }, [visivel, mensagem, reduzir, progresso, adaptar]);

  const animado = useAnimatedStyle(() => {
    const p = progresso.get();
    return {
      opacity: p,
      transform: reduzir ? [] : [{ translateY: (1 - p) * -24 }, { scale: 0.92 + 0.08 * p }],
    };
  });

  return (
    <View
      testID="toast"
      pointerEvents="none"
      style={{
        position: "absolute",
        top: topo + espaco.medio,
        left: 0,
        right: 0,
        alignItems: "center",
        zIndex: 70,
      }}
    >
      <Animated.View
        accessibilityElementsHidden={!visivel}
        importantForAccessibility={visivel ? "auto" : "no-hide-descendants"}
        accessibilityLiveRegion="polite"
        style={[
          {
            minHeight: alvo,
            maxWidth: 380,
            justifyContent: "center",
            paddingHorizontal: espaco.margem,
            borderRadius: raio.capsula,
            backgroundColor: tema.superficie3,
            borderWidth: 1,
            borderColor: tema.contorno,
            ...tema.sombraCartao,
          },
          animado,
        ]}
      >
        <Texto
          accessibilityRole="alert"
          style={{
            color: tema.texto,
            fontSize: letra.corpo,
            fontWeight: peso.medio,
            textAlign: "center",
            paddingVertical: espaco.bloco,
          }}
        >
          {mensagem}
        </Texto>
      </Animated.View>
    </View>
  );
}
