import { createElement } from "react";
import { View } from "react-native";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  corDaCategoriaVisual,
  hexParaRgb,
  iconeDaCategoria,
  razaoContraste,
} from "@partilhado/utils/interface/categoriaVisual";
import { raio, useTema, icones } from "../tema";
import { iconePorId } from "./iconesCategoria";

const hex2 = (n: number) => Math.round(n).toString(16).padStart(2, "0");
const juntar = (a: string, b: string, parteB: number) => {
  const [ra, rb] = [hexParaRgb(a), hexParaRgb(b)];
  if (!ra || !rb) return a;
  return `#${ra.map((c, i) => hex2(c * (1 - parteB) + rb[i] * parteB)).join("")}`;
};

/** V10: o quadrado leva a cor da categoria a 15 % sobre a superfície e o ícone a cor cheia. Se
 *  a cor cheia não der 3:1 sobre esse fundo (amarelos e cinzentos claros no tema claro), o
 *  ícone aproxima-se do texto do tema, em passos de 15 %, até dar. */
export function coresDoIconeDaCategoria(cor: string, superficie: string, texto: string) {
  const fundo = juntar(superficie, cor, 0.15);
  return { fundo, icone: corComContraste(cor, fundo, texto) };
}

/** A cor aproxima-se do texto do tema, em passos de 15 %, até dar 3:1 sobre o fundo
 *  (também as barras das categorias sobre a calha, Gate 2). */
export function corComContraste(cor: string, fundo: string, texto: string) {
  let resultado = cor;
  for (let i = 0; i < 8 && razaoContraste(resultado, fundo) < 3; i++)
    resultado = juntar(resultado, texto, 0.15);
  return resultado;
}

/** O ícone de 32 das linhas de movimentos (porte de `src/components/IconeLinha.tsx`): o da
 *  categoria quando tem um escolhido, senão a seta da direção do dinheiro. Com categoria, o
 *  quadrado e o ícone levam a cor dela (V10); sem categoria fica o cinzento neutro, com a seta
 *  verde só quando o dinheiro entra. */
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
  const cores = categoria
    ? coresDoIconeDaCategoria(corDaCategoriaVisual(cfg, categoria), tema.superficie, tema.texto)
    : null;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: icones.quadrado,
        height: icones.quadrado,
        borderRadius: raio.pequeno,
        backgroundColor: cores?.fundo ?? tema.superficie2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {createElement(Icone, {
        size: icones.medio,
        color: cores?.icone ?? (entrada ? tema.verde : tema.textoSuave),
      })}
    </View>
  );
}
