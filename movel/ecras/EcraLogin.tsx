// Login real (e-mail e senha) e recuperação da senha, como `src/pages/Login.tsx`. Não há registo
// de contas na nativa: contas novas criam-se na web. A sessão fica guardada em MMKV (Firebase
// Auth, ver `substitutos/firebase.native.ts`), por isso a app volta a abrir já dentro da conta.
import { useRef, useState, type ComponentRef, type Ref } from "react";
import { ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import {
  enviarRecuperacaoSenha,
  entrar,
  mensagemDeErroAuth,
} from "@partilhado/services/authService";
import Botao from "../componentes/Botao";
import { alvo, espaco, letra, raio, useTema } from "../tema";
import Texto from "../componentes/Texto";

type Modo = "entrar" | "recuperar";

const SUBTITULO: Record<Modo, string> = {
  entrar: "Entre na sua conta",
  recuperar: "Recuperar a senha",
};

type CampoRef = ComponentRef<typeof TextInput>;

/** Campo de texto do login, com o desenho dos campos da web (superfície, contorno, 44 de alvo). */
function CampoTexto({
  rotulo,
  ref,
  ...resto
}: TextInputProps & { rotulo: string; ref?: Ref<CampoRef> }) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.pequeno }}>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Texto>
      <TextInput
        ref={ref}
        accessibilityLabel={rotulo}
        placeholderTextColor={tema.textoSuave}
        style={{
          minHeight: alvo + 4,
          borderWidth: 1,
          borderRadius: raio.pequeno + 3,
          paddingHorizontal: 14,
          fontSize: letra.cabecalho,
          backgroundColor: tema.superficie,
          color: tema.texto,
          borderColor: tema.contorno,
        }}
        {...resto}
      />
    </View>
  );
}

export function EcraLogin() {
  const tema = useTema();
  const [modo, setModo] = useState<Modo>("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [aguardando, setAguardando] = useState(false);
  const campoSenha = useRef<CampoRef>(null);

  /** Troca de modo limpando o que sobrou do anterior (o erro de senha não acusa na recuperação). */
  function irPara(novo: Modo) {
    setModo(novo);
    setErro("");
    setAviso("");
  }

  async function submeter() {
    if (aguardando) return;
    setErro("");
    setAviso("");
    setAguardando(true);
    try {
      if (modo === "entrar") await entrar(email.trim(), senha);
      else {
        await enviarRecuperacaoSenha(email.trim());
        // Igual exista ou não a conta: não revela quem é cliente.
        setAviso("Se esse e-mail tiver conta, enviámos um link para redefinir a senha.");
      }
      // Entrar com êxito: o authStore observa a sessão e a rota troca sozinha.
    } catch (e) {
      setErro(mensagemDeErroAuth(e));
    } finally {
      setAguardando(false);
    }
  }

  const incompleto = !email.trim() || (modo === "entrar" && !senha);
  return (
    <ScrollView
      contentContainerStyle={{
        flexGrow: 1,
        justifyContent: "center",
        padding: espaco.secao,
        gap: espaco.margem,
      }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View style={{ gap: espaco.pequeno, marginBottom: espaco.bloco }}>
        <Text
          accessibilityRole="header"
          style={{ color: tema.texto, fontSize: letra.pagina, fontWeight: "700" }}
        >
          FinApp
        </Text>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.titulo }}>{SUBTITULO[modo]}</Texto>
      </View>

      <CampoTexto
        rotulo="E-mail"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        autoComplete="email"
        returnKeyType={modo === "entrar" ? "next" : "go"}
        onSubmitEditing={() => (modo === "entrar" ? campoSenha.current?.focus() : submeter())}
      />
      {/* A recuperação só precisa do e-mail: pedir a senha que a pessoa não tem não faria sentido. */}
      {modo === "entrar" && (
        <CampoTexto
          ref={campoSenha}
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={submeter}
        />
      )}

      {erro ? (
        <Texto accessibilityRole="alert" style={{ color: tema.vermelho, fontSize: letra.corpo }}>
          {erro}
        </Texto>
      ) : null}
      {aviso ? (
        <Texto accessibilityRole="alert" style={{ color: tema.verde, fontSize: letra.corpo }}>
          {aviso}
        </Texto>
      ) : null}

      <Botao
        variante="primario"
        tamanho="grande"
        carregando={aguardando}
        desativado={incompleto}
        aoTocar={() => void submeter()}
      >
        {modo === "entrar" ? "Entrar" : "Enviar link"}
      </Botao>
      <Botao
        variante="fantasma"
        tamanho="pequeno"
        desativado={aguardando}
        aoTocar={() => irPara(modo === "entrar" ? "recuperar" : "entrar")}
      >
        {modo === "entrar" ? "Esqueci a senha" : "Voltar a entrar"}
      </Botao>
    </ScrollView>
  );
}
