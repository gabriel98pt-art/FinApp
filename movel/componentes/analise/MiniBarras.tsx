import { View } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { alturasDasMiniBarras } from "@partilhado/utils/analise/textosAnalise";
import { raio, useTema, espaco } from "../../tema";
import { useCrescer } from "../BarraCresce";

function BarraMini({
  h,
  indice,
  largura,
  fundo,
  cheia,
}: {
  h: number;
  indice: number;
  largura: number;
  fundo: string;
  cheia: boolean;
}) {
  const alturaAnimada = useCrescer(h, indice);
  const estilo = useAnimatedStyle(() => ({ height: alturaAnimada.value }));
  return (
    <Animated.View
      style={[
        {
          width: largura,
          borderRadius: raio.capsula,
          backgroundColor: fundo,
          opacity: cheia ? 1 : 0.35,
        },
        estilo,
      ]}
    />
  );
}

/** As barrinhas de uma categoria ao longo da janela (porte de `MiniBarras`): o mês atual cheio, os
 *  outros esbatidos, em cinza (não em terracota) para não competirem com o gráfico principal. Cada
 *  barra entra em cascata suave com `useCrescer`. Só desenho: o resumo em texto vem da linha onde
 *  está, por isso fica fora do leitor de ecrã. */
export default function MiniBarras({ serie }: { serie: number[] }) {
  const tema = useTema();
  const alturas = alturasDasMiniBarras(serie);
  const largura = serie.length > 8 ? 4 : 5;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.fino, height: 22 }}
    >
      {alturas.map((h, i) => (
        <BarraMini
          key={i}
          h={h}
          indice={i}
          largura={largura}
          fundo={tema.textoSuave}
          cheia={i === serie.length - 1}
        />
      ))}
    </View>
  );
}
