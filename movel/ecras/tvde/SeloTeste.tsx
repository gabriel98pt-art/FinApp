import { View } from "react-native";
import { espaco, letra, raio, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

/** O selo «teste» de uma semana de teste (o `.badgeTeste` da web, nas cores do selo pendente). Só
 *  mostra o estado: o leitor de ecrã já o diz no rótulo da linha. */
export default function SeloTeste() {
  const tema = useTema();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        paddingHorizontal: espaco.selo,
        paddingVertical: espaco.pequeno,
        borderRadius: raio.capsula,
        backgroundColor: tema.suaveAmarelo,
      }}
    >
      <Texto style={{ fontSize: letra.micro, fontWeight: "700", color: tema.amarelo }}>teste</Texto>
    </View>
  );
}
