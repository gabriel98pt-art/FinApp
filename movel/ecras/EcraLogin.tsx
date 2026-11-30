// Login real (e-mail e senha), criar conta e recuperação da senha, como `src/pages/Login.tsx`.
// A sessão fica guardada em MMKV (Firebase Auth, ver `substitutos/firebase.native.ts`), por isso a
// app volta a abrir já dentro da conta.
import { useRef, useState, type ComponentRef, type Ref } from "react";
import { ScrollView, Text, TextInput, View, type TextInputProps } from "react-native";
import {
  cadastrar,
  enviarRecuperacaoSenha,
  entrar,
  mensagemDeErroAuth,
  SENHA_MINIMA,
} from "@partilhado/services/authService";
import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";
import { mostrarToast } from "@partilhado/stores/toastStore";
import Botao from "../componentes/Botao";
import Toque from "../componentes/Toque";
import { OlhoSenha } from "../componentes/CampoTexto";
import { abrirPrivacidade } from "../conta/ligacoes";
import { alvo, espaco, letra, raio, useTema, peso } from "../tema";
import Texto from "../componentes/Texto";
import { useIdioma } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

type Modo = "entrar" | "criar" | "recuperar";

const SUBTITULO: Record<Modo, string> = {
  entrar: "Entre na sua conta",
  criar: "Crie a sua conta",
  recuperar: "Recuperar a senha",
};

const ROTULO_PRINCIPAL: Record<Modo, string> = {
  entrar: "Entrar",
  criar: "Criar conta",
  recuperar: "Enviar link",
};

/** Conta nova nasce com o módulo Veículo desligado (a 1.0 não o destaca); as contas antigas e o
 *  `CONFIG_PADRAO` ficam iguais. Se falhar, a conta já existe: só avisa e regista. */
async function desligarVeiculoNaContaNova(uid: string) {
  try {
    await atualizarConfig(uid, { showVeiculo: false });
  } catch (e) {
    mostrarToast("A conta foi criada, mas não foi possível guardar as definições iniciais.");
    void registrarErro(uid, {
      mensagem: `Criar conta: definições iniciais (${e instanceof Error ? e.message : String(e)})`,
      url: "login",
      timestamp: Date.now(),
    });
  }
}

type CampoRef = ComponentRef<typeof TextInput>;

/** Campo de texto do login, com o desenho dos campos da web (superfície, contorno, 44 de alvo). */
function CampoTexto({
  rotulo,
  ref,
  ...resto
}: TextInputProps & { rotulo: string; ref?: Ref<CampoRef> }) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo(alvo + 4);
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const senha = resto.secureTextEntry === true;
  return (
    <View style={{ gap: espaco.pequeno }}>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Texto>
      <View>
        <TextInput
          ref={ref}
          accessibilityLabel={rotulo}
          placeholderTextColor={tema.textoSuave}
          style={{
            ...alturaDoCampo,
            borderWidth: 1,
            borderRadius: raio.pequeno + 3,
            paddingHorizontal: espaco.margem,
            fontSize: letra.cabecalho,
            backgroundColor: tema.superficie,
            color: tema.texto,
            borderColor: tema.contorno,
            ...(senha ? { paddingRight: alvo } : {}),
          }}
          {...resto}
          secureTextEntry={senha && !senhaVisivel}
        />
        {senha ? (
          <OlhoSenha visivel={senhaVisivel} aoTocar={() => setSenhaVisivel((v) => !v)} />
        ) : null}
      </View>
    </View>
  );
}

export function EcraLogin() {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const [modo, setModo] = useState<Modo>("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [aguardando, setAguardando] = useState(false);
  const campoSenha = useRef<CampoRef>(null);
  const campoConfirmacao = useRef<CampoRef>(null);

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
    if (modo === "criar") {
      // Validado aqui para a mensagem sair antes de ir ao Firebase (e sem gastar tentativas).
      if (senha.length < SENHA_MINIMA) {
        setErro(`A senha precisa de pelo menos ${SENHA_MINIMA} caracteres.`);
        return;
      }
      if (senha !== confirmacao) {
        setErro("As senhas não coincidem.");
        return;
      }
    }
    setAguardando(true);
    try {
      if (modo === "entrar") await entrar(email.trim(), senha);
      else if (modo === "criar") {
        await cadastrar(email.trim(), senha);
        const uid = auth.currentUser?.uid;
        if (uid) await desligarVeiculoNaContaNova(uid);
      } else {
        await enviarRecuperacaoSenha(email.trim());
        // Igual exista ou não a conta: não revela quem é cliente.
        setAviso(
          "Se esse e-mail tiver conta, enviámos um link para redefinir a senha. Abra o link, escolha a nova senha e volte aqui para entrar.",
        );
      }
      // Entrar ou criar com êxito: o authStore observa a sessão e a rota troca sozinha.
    } catch (e) {
      setErro(mensagemDeErroAuth(e));
    } finally {
      setAguardando(false);
    }
  }

  const comSenha = modo !== "recuperar";
  const incompleto = !email.trim() || (comSenha && !senha) || (modo === "criar" && !confirmacao);
  const novaSenha = modo === "criar";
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
          style={{ color: tema.texto, fontSize: letra.pagina, fontWeight: peso.forte }}
        >
          Control Fin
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
        returnKeyType={comSenha ? "next" : "go"}
        onSubmitEditing={() => (comSenha ? campoSenha.current?.focus() : submeter())}
      />
      {/* A recuperação só precisa do e-mail: pedir a senha que a pessoa não tem não faria sentido. */}
      {comSenha && (
        <CampoTexto
          ref={campoSenha}
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          secureTextEntry
          placeholder={novaSenha ? adaptar(`Pelo menos ${SENHA_MINIMA} caracteres`) : undefined}
          textContentType={novaSenha ? "newPassword" : "password"}
          autoComplete={novaSenha ? "new-password" : "current-password"}
          returnKeyType={novaSenha ? "next" : "go"}
          onSubmitEditing={() => (novaSenha ? campoConfirmacao.current?.focus() : submeter())}
        />
      )}
      {novaSenha && (
        <CampoTexto
          ref={campoConfirmacao}
          rotulo="Confirmar senha"
          value={confirmacao}
          onChangeText={setConfirmacao}
          secureTextEntry
          textContentType="newPassword"
          autoComplete="new-password"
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
        {ROTULO_PRINCIPAL[modo]}
      </Botao>
      {modo === "criar" && (
        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            Ao criar a conta aceita a{" "}
          </Texto>
          <Toque
            resposta="encolher"
            accessibilityRole="link"
            onPress={abrirPrivacidade}
            style={{ minHeight: alvo, justifyContent: "center" }}
          >
            <Texto
              style={{
                color: tema.destaqueTexto,
                fontSize: letra.rotulo,
                textDecorationLine: "underline",
              }}
            >
              Política de privacidade
            </Texto>
          </Toque>
        </View>
      )}
      {modo === "entrar" ? (
        <>
          <Botao
            variante="fantasma"
            tamanho="pequeno"
            desativado={aguardando}
            aoTocar={() => irPara("recuperar")}
          >
            Esqueci a senha
          </Botao>
          <Botao
            variante="fantasma"
            tamanho="pequeno"
            desativado={aguardando}
            aoTocar={() => irPara("criar")}
          >
            Criar conta
          </Botao>
        </>
      ) : (
        <Botao
          variante="fantasma"
          tamanho="pequeno"
          desativado={aguardando}
          aoTocar={() => irPara("entrar")}
        >
          Já tenho conta
        </Botao>
      )}
    </ScrollView>
  );
}
