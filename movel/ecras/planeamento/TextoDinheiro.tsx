import { Text, type TextProps, type TextStyle } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Formatar } from "@partilhado/utils/analise/textosAnalise";
import { formatadoresDaAnalise } from "../analise/formatadores";

/** Um texto com euros dentro (porte do `TextoComValor` da Análise para o Planeamento). `montar`
 *  recebe o formatador e devolve o texto; é chamado duas vezes, com o que se VÊ e com o que o leitor
 *  de ecrã DIZ. No modo discreto vê-se `••••` e lê-se «valor oculto»; fora dele os dois são iguais. */
export default function TextoDinheiro({
  montar,
  style,
  ...resto
}: {
  montar: (formatar: Formatar) => string;
  style: TextStyle;
} & Pick<TextProps, "numberOfLines" | "accessibilityRole" | "testID">) {
  const moeda = useCfgStore((s) => s.cfg.currency);
  const discreto = useCfgStore((s) => s.cfg.modoDiscreto);
  const { exato, lidoExato } = formatadoresDaAnalise(moeda, discreto);
  const visivel = montar(exato);
  const lido = montar(lidoExato);
  return (
    <Text accessibilityLabel={lido !== visivel ? lido : undefined} style={style} {...resto}>
      {visivel}
    </Text>
  );
}
