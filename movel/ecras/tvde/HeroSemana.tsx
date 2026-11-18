// O destaque no topo do TVDE (porte do `.hero` de `pages/Tvde.tsx`): o lucro da semana de hoje (ou da
// mais recente registada) em azul do TVDE, e por baixo quatro pílulas: horas, €/h, viagens e
// €/viagem. Um bloco só para o leitor de ecrã.
import { Text, View } from "react-native";
import type { DestaqueTvde } from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { estiloVidro, numeros } from "../../componentes/base";
import { espaco, letra, peso, raio, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

export default function HeroSemana({ destaque }: { destaque: DestaqueTvde }) {
  const tema = useTema();
  return (
    <View
      testID="tvde-hero"
      accessible
      accessibilityLabel={[destaque.rotulo, destaque.valorLido, ...destaque.chipsLidos].join(", ")}
      style={[
        estiloVidro(tema),
        { padding: espaco.margem, alignItems: "center", gap: espaco.medio },
      ]}
    >
      <Texto
        style={{
          color: tema.textoSuave,
          fontSize: letra.rotulo,
          fontWeight: peso.medio,
          textAlign: "center",
        }}
      >
        {destaque.rotulo}
      </Texto>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          color: tema.tvde,
          fontSize: letra.heroTvde,
          fontWeight: peso.extra,
          ...numeros,
        }}
      >
        {destaque.valor}
      </Text>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: espaco.rotulo,
        }}
      >
        {destaque.chips.map((chip, i) => (
          <Texto
            key={i}
            style={{
              backgroundColor: tema.superficie2,
              color: tema.textoSuave,
              borderRadius: raio.capsula,
              overflow: "hidden",
              paddingVertical: espaco.pequeno,
              paddingHorizontal: espaco.selo,
              fontSize: letra.rotulo,
              fontWeight: peso.medio,
              ...numeros,
            }}
          >
            {chip}
          </Texto>
        ))}
      </View>
    </View>
  );
}
