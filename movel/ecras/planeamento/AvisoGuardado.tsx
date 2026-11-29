import { View } from "react-native";
import { CloudUpload } from "lucide-react-native";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import Botao from "../../componentes/Botao";
import { espaco, letra, useTema, peso, icones } from "../../tema";
import Texto from "../../componentes/Texto";

/** O que a folha mostra quando a gravação passou os 2 s sem rede: ficou guardado no telemóvel e
 *  segue sozinho. É o mesmo aviso das folhas do registo e das transferências. */
export default function AvisoGuardado({ aoConcluir }: { aoConcluir: () => void }) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.bloco, paddingVertical: espaco.margem, alignItems: "center" }}>
      <CloudUpload size={icones.grande} color={tema.destaqueTexto} />
      <Texto
        accessibilityRole="alert"
        style={{
          color: tema.texto,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          textAlign: "center",
        }}
      >
        {MSG_PENDENTE}
      </Texto>
      <View style={{ alignSelf: "stretch" }}>
        <Botao variante="primario" tamanho="grande" aoTocar={aoConcluir}>
          Concluir
        </Botao>
      </View>
    </View>
  );
}
