import { Text, TextInput, View, type TextInputProps } from "react-native";
import { alvo, espaco, letra, raio, useTema } from "../../tema";

/** Um campo de texto da folha, com o rótulo em cima (o desenho dos campos do registo rápido). */
export default function CampoTexto({
  rotulo,
  ...props
}: { rotulo: string } & Pick<
  TextInputProps,
  "value" | "onChangeText" | "editable" | "maxLength" | "keyboardType"
>) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.rotulo }}>
      <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Text>
      <TextInput
        accessibilityLabel={rotulo}
        returnKeyType="done"
        placeholderTextColor={tema.textoSuave}
        style={{
          minHeight: alvo,
          borderWidth: 1,
          borderRadius: raio.pequeno,
          paddingHorizontal: espaco.bloco,
          fontSize: letra.titulo,
          backgroundColor: tema.superficie2,
          color: tema.texto,
          borderColor: tema.contorno,
        }}
        {...props}
      />
    </View>
  );
}
