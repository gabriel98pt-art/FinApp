// O fundo em mesh (`--fundo-mesh` da web): três manchas radiais quentes, estáticas, atrás de tudo.
// Dá ao vidro dos cartões e da barra algo para mostrar. Sem animação (custo zero depois de
// desenhado). Com «Reduzir transparência» fica liso. As cores vêm do tema (contraste do texto
// medido na web: `--mut` 4,99:1 sobre a mancha mais escura do claro).
import { StyleSheet, View } from "react-native";
import Svg, { Defs, Ellipse, RadialGradient, Stop } from "react-native-svg";
import { useTema } from "../tema";
import { useReduzirTransparencia } from "./FundoVidro";

// Elipses de `radial-gradient(60% 40% at 0% 0%, cor 0%, transparent 70%)` numa grelha 100 x 100:
// o raio visível é 70% do indicado (42 x 28), e esticada ao ecrã com preserveAspectRatio none.
const MANCHAS = [
  { cx: 0, cy: 0, rx: 42, ry: 28 },
  { cx: 100, cy: 18, rx: 38.5, ry: 24.5 },
  { cx: 100, cy: 100, rx: 42, ry: 28 },
] as const;

export default function FundoMesh() {
  const tema = useTema();
  const reduzir = useReduzirTransparencia();
  const base = [StyleSheet.absoluteFill, { backgroundColor: tema.fundo }];
  if (reduzir) return <View testID="fundo-liso" pointerEvents="none" style={base} />;
  return (
    <View testID="fundo-mesh" pointerEvents="none" style={base}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          {MANCHAS.map((_, i) => (
            <RadialGradient key={i} id={`mancha${i}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={tema.fundoMesh[i]} stopOpacity={1} />
              <Stop offset="1" stopColor={tema.fundoMesh[i]} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {MANCHAS.map((m, i) => (
          <Ellipse key={i} {...m} fill={`url(#mancha${i})`} />
        ))}
      </Svg>
    </View>
  );
}
