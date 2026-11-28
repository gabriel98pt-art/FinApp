import { Text, View } from "react-native";
import { leituraDoChip, textoVisivelDoChip } from "@partilhado/utils/analise/textosAnalise";
import { letra, raio, useTema, peso, espaco } from "../tema";
import { comOpacidade, numeros } from "./base";

/** Chip de variação contra uma referência (porte de `src/components/ChipVariacao.tsx`): ▲/▼ e o
 *  valor, na cor de quem vê se é boa ou má notícia (vermelho suave = pior, verde suave = melhor,
 *  cinza = sem veredicto). O sinal vai além da cor (a seta) e o leitor de ecrã lê a frase inteira
 *  (`leituraDoChip`). `textoLido` é o que o leitor diz no lugar do texto (no modo discreto, «valor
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
  const [fundo, tinta] =
    pior === null
      ? [comOpacidade(tema.textoSuave, 0.14), tema.textoSuave]
      : pior
        ? [tema.suaveVermelho, tema.vermelho]
        : [tema.suaveVerde, tema.verde];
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
      <Text
        numberOfLines={1}
        style={{ color: tinta, fontSize: letra.rotulo, fontWeight: peso.medio, ...numeros }}
      >
        {textoVisivelDoChip(sentido, texto)}
      </Text>
    </View>
  );
}
