import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { espaco, letra, useTema } from "../tema";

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
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        minHeight: 32,
      }}
    >
      <Text
        accessibilityRole="header"
        style={{
          color: tema.texto,
          fontSize: letra.cabecalho,
          fontWeight: "600",
          letterSpacing: -0.25,
        }}
      >
        {titulo}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>{children}</View>
    </View>
  );
}
