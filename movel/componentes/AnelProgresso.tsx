import { View } from "react-native";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { letra, useTema, peso } from "../tema";
import { numeros } from "./base";
import { useCrescer } from "./BarraCresce";
import Texto from "./Texto";

const CirculoAnimado = Animated.createAnimatedComponent(Circle);

const TAMANHO = 40;
const RAIO = 16;
const TRACO = 4;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO;

/** Quanto do anel fica preenchido (0 a 1). Sem parcelas no plano, vazio. */
export function fracaoDoAnel(pagas: number, total: number): number {
  return total <= 0 ? 0 : Math.min(1, Math.max(0, pagas / total));
}

/** O círculo de progresso «pagas/total» de uma parcela (porte do `AnelProgresso` de
 *  `pages/Parcelas.tsx`): terracota enquanto há meses em aberto, verde quando está liquidada. O
 *  número dentro é o mesmo; o ecrã que o usa já diz tudo no nome acessível da linha. */
export default function AnelProgresso({
  pagas,
  total,
  quitada,
}: {
  pagas: number;
  total: number;
  quitada: boolean;
}) {
  const tema = useTema();
  const fracao = useCrescer(fracaoDoAnel(pagas, total));
  const propsDoAnel = useAnimatedProps(() => ({
    strokeDasharray: `${fracao.value * CIRCUNFERENCIA} ${CIRCUNFERENCIA}`,
  }));
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: TAMANHO, height: TAMANHO, alignItems: "center", justifyContent: "center" }}
    >
      <Svg width={TAMANHO} height={TAMANHO} viewBox="0 0 40 40" style={{ position: "absolute" }}>
        <Circle cx={20} cy={20} r={RAIO} fill="none" stroke={tema.separador} strokeWidth={TRACO} />
        <CirculoAnimado
          animatedProps={propsDoAnel}
          cx={20}
          cy={20}
          r={RAIO}
          fill="none"
          stroke={quitada ? tema.verde : tema.acentoGrafico}
          strokeWidth={TRACO}
          strokeLinecap="round"
          // Começa em cima, como o da web.
          transform="rotate(-90 20 20)"
        />
      </Svg>
      {/* O anel tem tamanho fixo: o número dentro não cresce com a letra do sistema. */}
      <Texto
        literal
        allowFontScaling={false}
        style={{ color: tema.texto, fontSize: letra.micro, fontWeight: peso.forte, ...numeros }}
      >
        {pagas}/{total}
      </Texto>
    </View>
  );
}
