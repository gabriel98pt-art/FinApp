import { Text, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import type { BarraSemana } from "@partilhado/utils/analise/analise";
import {
  alturasDasBarrasDeSemana,
  resumoDasBarrasDeSemana,
  type Formatar,
} from "@partilhado/utils/analise/textosAnalise";
import { espaco, letra, raio, useTema, peso } from "../../tema";
import { comOpacidade } from "../base";
import { ESCALA_MAXIMA_NUMERO } from "../useLetraGrande";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { useCrescer } from "../BarraCresce";

const TRILHO = 100;

/** Uma barra que cresce de baixo até `altura`, `indice` barras depois da primeira. */
function Barra({ altura, indice, style }: { altura: number; indice: number; style: ViewStyle }) {
  const v = useCrescer(altura, indice);
  const animado = useAnimatedStyle(() => ({ height: v.value }));
  return <Animated.View style={[style, animado]} />;
}

/** Uma barra por semana do mês (porte de `BarrasSemana`): a atual cheia, as passadas esbatidas, as
 *  que ainda não começaram só com o contorno a tracejado. O resumo em texto (`formatar` devolve o
 *  valor como o leitor de ecrã o deve dizer) vai no nome acessível do conjunto. */
export default function BarrasSemana({
  barras,
  formatar,
}: {
  barras: BarraSemana[];
  formatar: Formatar;
}) {
  const tema = useTema();
  const alturas = alturasDasBarrasDeSemana(barras);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={adaptarAoIdioma(resumoDasBarrasDeSemana(barras, formatar))}
      style={{
        flexDirection: "row",
        gap: espaco.bloco,
        paddingHorizontal: espaco.pequeno,
        marginTop: espaco.bloco,
      }}
    >
      {barras.map((b, i) => (
        <View key={b.rotulo} style={{ flex: 1, alignItems: "center", gap: espaco.rotulo }}>
          <View style={{ width: "100%", height: TRILHO, justifyContent: "flex-end" }}>
            <Barra
              altura={Math.max(4, (alturas[i] / 100) * TRILHO)}
              indice={i}
              style={{
                width: "100%",
                borderRadius: raio.pequeno,
                backgroundColor:
                  b.estado === "atual"
                    ? tema.acentoGrafico
                    : b.estado === "futura"
                      ? "transparent"
                      : comOpacidade(tema.acentoGrafico, 0.22),
                borderWidth: b.estado === "futura" ? 1.5 : 0,
                borderStyle: "dashed",
                borderColor: comOpacidade(tema.acentoGrafico, 0.45),
              }}
            />
          </View>
          <Text
            // Rótulo «S3» por baixo de uma barra estreita: com letra enorme partia-se em duas linhas.
            maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
            style={{
              fontSize: letra.micro,
              fontWeight: b.estado === "atual" ? peso.forte : peso.normal,
              color: b.estado === "atual" ? tema.texto : tema.textoSuave,
            }}
          >
            {b.rotulo}
          </Text>
        </View>
      ))}
    </View>
  );
}
