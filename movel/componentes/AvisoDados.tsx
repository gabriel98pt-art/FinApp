import { View } from "react-native";
import { CloudOff } from "lucide-react-native";
import { espaco, letra, useTema, icones } from "../tema";
import Texto from "./Texto";

/** Uma linha amarela, discreta, a dizer que um domínio não sincronizou (porte de
 *  `ErroSincronizacao compacto`). Os números continuam a valer: o que caiu foi a atualização. */
export default function AvisoDados({
  mensagem = "Alguns dados não sincronizaram",
}: {
  mensagem?: string;
}) {
  const tema = useTema();
  return (
    <View
      accessible
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.medio,
        paddingVertical: espaco.medio,
      }}
    >
      <CloudOff size={icones.pequeno} color={tema.amarelo} />
      <Texto style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>{mensagem}</Texto>
    </View>
  );
}
