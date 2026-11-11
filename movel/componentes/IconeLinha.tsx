import { createElement } from "react";
import { View } from "react-native";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { iconeDaCategoria } from "@partilhado/utils/interface/categoriaVisual";
import { raio, useTema } from "../tema";
import { iconePorId } from "./iconesCategoria";

/** O ícone de 32 das linhas de movimentos (porte de `src/components/IconeLinha.tsx`): o da
 *  categoria quando tem um escolhido, senão a seta da direção do dinheiro. Neutro (nunca a cor
 *  da categoria) e verde só quando o dinheiro entra. */
export default function IconeLinha({
  categoria,
  entrada,
}: {
  categoria?: string;
  entrada: boolean;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const Icone =
    iconePorId(iconeDaCategoria(cfg, categoria ?? "")) ?? (entrada ? ArrowDownLeft : ArrowUpRight);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 32,
        height: 32,
        borderRadius: raio.pequeno,
        backgroundColor: tema.superficie2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {createElement(Icone, {
        size: 17,
        strokeWidth: 1.75,
        color: entrada ? tema.verde : tema.textoSuave,
      })}
    </View>
  );
}
