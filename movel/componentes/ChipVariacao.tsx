import { View } from "react-native";
import { leituraDoChip, textoVisivelDoChip } from "@partilhado/utils/analise/textosAnalise";
import { letra, raio, useTema, peso, espaco } from "../tema";
import { comOpacidade, numeros } from "./base";
import Texto from "./Texto";

/** Chip de variação contra uma referência (porte de `src/components/ChipVariacao.tsx`): ▲/▼ e o
 *  valor, sempre em cinza calmo (a web pinta de verde e vermelho; a nativa deixou de o fazer a
 *  28/11/2026 para não gritar em todas as linhas). O sentido diz-se pela seta e o leitor de ecrã
 *  lê a frase inteira, com o pior ou melhor (`leituraDoChip`). `textoLido` é o que o leitor diz no lugar do texto (no modo discreto, «valor
 *  oculto»). Sem `sentido` (nenhuma base de comparação) não desenha nada. */
export default function ChipVariacao({
  sentido,
  texto,
  textoLido = texto,
  pior,
}: {
  sentido: -1 | 0 | 1 | null;
  texto: string;
  textoLido?: string;
  pior: boolean | null;
}) {
  const tema = useTema();
  if (sentido === null) return null;
  const fundo = comOpacidade(tema.textoSuave, 0.14);
  const tinta = tema.textoSuave;
  return (
    <View
      accessible
      accessibilityLabel={leituraDoChip(sentido, textoLido, pior)}
      style={{
        minHeight: 22,
        paddingHorizontal: espaco.medio,
        borderRadius: raio.capsula,
        backgroundColor: fundo,
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "flex-start",
      }}
    >
      <Texto
        literal
        numberOfLines={1}
        style={{ color: tinta, fontSize: letra.rotulo, fontWeight: peso.medio, ...numeros }}
      >
        {textoVisivelDoChip(sentido, texto)}
      </Texto>
    </View>
  );
}
