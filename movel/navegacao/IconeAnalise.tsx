import Svg, { Path } from "react-native-svg";

/** O ícone da aba Análise: três barras a subir (porte de `src/components/IconeAnalise.tsx`), com
 *  a mesma interface dos ícones Lucide para entrar nas listas de abas. */
export default function IconeAnalise({
  size = 24,
  color = "#000",
  strokeWidth = 2,
}: {
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 20v-6M12 20V5M19 20v-10"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
