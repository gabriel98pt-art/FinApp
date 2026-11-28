import { View } from "react-native";
import { alturasDasMiniBarras } from "@partilhado/utils/analise/textosAnalise";
import { raio, useTema, espaco } from "../../tema";

/** As barrinhas de uma categoria ao longo da janela (porte de `MiniBarras`): o mês atual cheio, os
 *  outros esbatidos, em cinza (não em terracota) para não competirem com o gráfico principal. Só desenho: o resumo em texto vem da linha onde está, por isso fica fora do
 *  leitor de ecrã. */
export default function MiniBarras({ serie }: { serie: number[] }) {
  const tema = useTema();
  const alturas = alturasDasMiniBarras(serie);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.fino, height: 22 }}
    >
      {alturas.map((h, i) => (
        <View
          key={i}
          style={{
            width: serie.length > 8 ? 4 : 5,
            height: h,
            borderRadius: raio.capsula,
            backgroundColor: tema.textoSuave,
            opacity: i === serie.length - 1 ? 1 : 0.35,
          }}
        />
      ))}
    </View>
  );
}
