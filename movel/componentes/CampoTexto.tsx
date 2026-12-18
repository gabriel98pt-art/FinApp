import { useState } from "react";
import { TextInput, View, type TextInputProps } from "react-native";
import { Eye, EyeOff } from "lucide-react-native";
import { useAcessorioConcluir } from "./AcessorioConcluir";
import { useIdioma } from "../idioma/idioma";
import Texto from "./Texto";
import Toque from "./Toque";
import { alvo, espaco, fonte, icones, letra, raio, useTema } from "../tema";
import { useAlturaDoCampo } from "./useLetraGrande";

/** O olho dos campos de senha: mostra ou esconde o que se escreveu. Fica por cima do campo, à
 *  direita (quem o usa reserva `alvo` de espaço à direita do texto). Usado aqui e no login. */
export function OlhoSenha({ visivel, aoTocar }: { visivel: boolean; aoTocar: () => void }) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const Icone = visivel ? EyeOff : Eye;
  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={adaptar(visivel ? "Esconder senha" : "Mostrar senha")}
      onPress={aoTocar}
      style={{
        position: "absolute",
        right: 0,
        top: 0,
        bottom: 0,
        width: alvo,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icone size={icones.grande} color={tema.textoSuave} />
    </Toque>
  );
}

/** Um campo de texto da folha, com o rótulo em cima (o desenho dos campos do registo rápido).
 *  `rotuloOculto` (P8d, o campo de um local novo ao lado do botão) não escreve o rótulo mas
 *  mantém-no para o leitor de ecrã, e o campo ocupa a largura que sobra. */
export default function CampoTexto({
  rotulo,
  rotuloOculto = false,
  erro,
  ...props
}: {
  rotulo: string;
  rotuloOculto?: boolean;
  /** O que está mal neste campo: aparece por baixo, a borda fica vermelha e o leitor de ecrã diz. */
  erro?: string;
} & Pick<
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
  // O Enter que acrescenta um item e deixa o teclado aberto (o cadastro do perfil).
  | "onSubmitEditing"
  | "submitBehavior"
>) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const { adaptar } = useIdioma();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const senha = props.secureTextEntry === true;
  // Só os teclados numéricos precisam da barra (o de texto já tem «ok»).
  const numerico = props.keyboardType === "number-pad" || props.keyboardType === "decimal-pad";
  return (
    <View style={[{ gap: espaco.rotulo }, rotuloOculto && { flex: 1 }]}>
      {rotuloOculto ? null : (
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Texto>
      )}
      <View>
        <TextInput
          accessibilityLabel={adaptar(rotulo)}
          returnKeyType="done"
          placeholderTextColor={tema.textoSuave}
          style={{
            ...alturaDoCampo,
            borderWidth: 1,
            borderRadius: raio.pequeno,
            paddingHorizontal: espaco.bloco,
            fontFamily: fonte.regular,
            fontSize: letra.titulo,
            backgroundColor: tema.superficie2,
            color: tema.texto,
            borderColor: erro ? tema.vermelho : tema.contorno,
            ...(senha ? { paddingRight: alvo } : {}),
          }}
          {...(numerico ? propsCampo : {})}
          {...props}
          secureTextEntry={senha && !senhaVisivel}
          accessibilityHint={erro ? adaptar(erro) : undefined}
          placeholder={props.placeholder ? adaptar(props.placeholder) : undefined}
          {...(props.accessibilityLabel
            ? { accessibilityLabel: adaptar(props.accessibilityLabel) }
            : {})}
        />
        {senha ? (
          <OlhoSenha visivel={senhaVisivel} aoTocar={() => setSenhaVisivel((v) => !v)} />
        ) : null}
      </View>
      {erro ? (
        <Texto accessibilityRole="alert" style={{ color: tema.vermelho, fontSize: letra.corpo }}>
          {erro}
        </Texto>
      ) : null}
      {numerico ? acessorio : null}
    </View>
  );
}
