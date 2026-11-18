import { TextInput, View, type TextInputProps } from "react-native";
import { useAcessorioConcluir } from "./AcessorioConcluir";
import { useIdioma } from "../idioma/idioma";
import Texto from "./Texto";
import { alvo, espaco, letra, raio, useTema } from "../tema";

/** Um campo de texto da folha, com o rótulo em cima (o desenho dos campos do registo rápido).
 *  `rotuloOculto` (P8d, o campo de um local novo ao lado do botão) não escreve o rótulo mas
 *  mantém-no para o leitor de ecrã, e o campo ocupa a largura que sobra. */
export default function CampoTexto({
  rotulo,
  rotuloOculto = false,
  ...props
}: { rotulo: string; rotuloOculto?: boolean } & Pick<
  TextInputProps,
  | "value"
  | "onChangeText"
  | "editable"
  | "maxLength"
  | "keyboardType"
  | "placeholder"
  // Nome e senhas (P9g): o sistema sugere e preenche pelo `autoComplete` e `textContentType`.
  | "autoComplete"
  | "textContentType"
  | "secureTextEntry"
  | "autoCapitalize"
  // Gravar ao sair do campo (P9f, os dias da fatura): `onEndEditing` dispara ao fechar o teclado.
  | "onEndEditing"
  // Quando o nome para o leitor de ecrã tem de dizer mais do que o rótulo à vista (P9i).
  | "accessibilityLabel"
>) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  // Só os teclados numéricos precisam da barra (o de texto já tem «ok»).
  const numerico = props.keyboardType === "number-pad" || props.keyboardType === "decimal-pad";
  return (
    <View style={[{ gap: espaco.rotulo }, rotuloOculto && { flex: 1 }]}>
      {rotuloOculto ? null : (
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Texto>
      )}
      <TextInput
        accessibilityLabel={adaptar(rotulo)}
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
        {...(numerico ? propsCampo : {})}
        {...props}
        placeholder={props.placeholder ? adaptar(props.placeholder) : undefined}
        {...(props.accessibilityLabel
          ? { accessibilityLabel: adaptar(props.accessibilityLabel) }
          : {})}
      />
      {numerico ? acessorio : null}
    </View>
  );
}
