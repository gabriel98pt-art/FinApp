import { Children, type ReactNode } from "react";
import { View } from "react-native";
import { estiloVidro } from "../../componentes/base";
import { espaco, letra, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

/** Um grupo de linhas de Definições (porte de `SettingsSection`): título discreto por cima e um
 *  cartão de vidro com as linhas dentro, separadas por um fio (o fio é daqui, as linhas não
 *  precisam de saber a posição). */
export default function SecaoDefinicoes({
  titulo,
  children,
}: {
  titulo: string;
  children: ReactNode;
}) {
  const tema = useTema();
  const linhas = Children.toArray(children);
  return (
    <View style={{ gap: espaco.medio }}>
      <Texto
        accessibilityRole="header"
        style={{
          color: tema.textoSuave,
          fontSize: letra.rotulo,
          fontWeight: "700",
          letterSpacing: 0.7,
          textTransform: "uppercase",
          paddingHorizontal: espaco.pequeno,
        }}
      >
        {titulo}
      </Texto>
      <View style={[estiloVidro(tema), { paddingHorizontal: espaco.margem }]}>
        {linhas.map((linha, i) => (
          <View
            key={i}
            style={i === 0 ? undefined : { borderTopWidth: 1, borderTopColor: tema.separador }}
          >
            {linha}
          </View>
        ))}
      </View>
    </View>
  );
}
