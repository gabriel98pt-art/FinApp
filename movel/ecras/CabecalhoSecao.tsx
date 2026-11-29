import type { ReactNode } from "react";
import { View } from "react-native";
import { ESCALA_MAXIMA_CROMO, useLetraGrande } from "../componentes/useLetraGrande";
import { altura, espaco, letra, useTema, peso } from "../tema";
import Texto from "../componentes/Texto";

/** Título de uma secção de lista e, à direita, o que mexe nela (a ordem). Porte de
 *  `styles/secoes.module.css` `.cabecalho` + `.tituloSecao`. */
export default function CabecalhoSecao({
  titulo,
  children,
}: {
  titulo: string;
  children?: ReactNode;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  return (
    <View
      style={{
        // Com letra muito grande o que mexe na secção passa para baixo do título: ao lado, o título
        // partia-se a meio da palavra («Abastecimentos») ou o apoio saía do cartão.
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        minHeight: altura.linhaCompacta,
      }}
    >
      <Texto
        accessibilityRole="header"
        maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
        style={{
          flexShrink: 1,
          color: tema.texto,
          fontSize: letra.cabecalho,
          fontWeight: peso.medio,
          letterSpacing: -0.25,
        }}
      >
        {titulo}
      </Texto>
      <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.bloco }}>
        {children}
      </View>
    </View>
  );
}
