// Ecrã de entrada. Modo inicial: o ícone, «Control Fin», Apple (só iOS), Google e e-mail. O e-mail
// abre, no mesmo ecrã, o login com senha, o criar conta e a recuperação da senha, como
// `src/pages/Login.tsx`. A sessão fica guardada em MMKV (Firebase Auth, ver
// `substitutos/firebase.native.ts`), por isso a app volta a abrir já dentro da conta.
import { useRef, useState, type ComponentRef, type Ref } from "react";
import {
  Image,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
  type TextInputProps,
} from "react-native";
import Constants from "expo-constants";
import iconeProducao from "../assets/icon.png";
import iconeDev from "../assets/icon-dev.png";
import * as AppleAuthentication from "expo-apple-authentication";
import {
  cadastrar,
  enviarRecuperacaoSenha,
  entrar,
  mensagemDeErroAuth,
  SENHA_MINIMA,
} from "@partilhado/services/authService";
import { auth } from "@partilhado/services/firebase";
import Botao, { ALTURA_BOTAO } from "../componentes/Botao";
import LogoGoogle from "../componentes/LogoGoogle";
import Toque from "../componentes/Toque";
import { OlhoSenha } from "../componentes/CampoTexto";
import { desligarVeiculoNaContaNova } from "../conta/contaNova";
import {
  entrarComApple,
  entrarComGoogle,
  fornecedoresAtivos,
  type ResultadoSocial,
} from "../conta/entrarSocial";
import { abrirPrivacidade } from "../conta/ligacoes";
import { altura, alvo, espaco, letra, peso, raio, useModoTema, useTema } from "../tema";
import Texto from "../componentes/Texto";
import { useIdioma } from "../idioma/idioma";
import {
  ESCALA_LETRA_GRANDE,
  ESCALA_MAXIMA_CROMO,
  useAlturaDoCampo,
} from "../componentes/useLetraGrande";

type Modo = "inicio" | "entrar" | "criar" | "recuperar";
type Pedido = "apple" | "google" | "email";

/** O cabeçalho dos modos de e-mail (o do modo inicial é «Control Fin»). */
const SUBTITULO: Partial<Record<Modo, string>> = {
  entrar: "Entre na sua conta",
  criar: "Crie a sua conta",
  recuperar: "Recuperar a senha",
};

const ROTULO_PRINCIPAL: Record<Exclude<Modo, "inicio">, string> = {
  entrar: "Entrar",
  criar: "Criar conta",
  recuperar: "Enviar link",
};

/** A coluna do login; o cadastro do perfil usa a mesma. */
export const LARGURA_MAXIMA = 420;

const ICONE = { producao: iconeProducao, dev: iconeDev } as const;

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

/** O ícone da app (o da variante dev na dev). Decorativo: o nome está no título. */
function IconeApp({ lado }: { lado: number }) {
  const tema = useTema();
  const dev = Constants.expoConfig?.extra?.variante === "development";
  return (
    <Image
      testID="IconeApp"
      source={dev ? ICONE.dev : ICONE.producao}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: lado,
        height: lado,
        alignSelf: "center",
        borderRadius: lado === altura.iconeEntrada ? raio.cartao : raio.pequeno + 3,
        borderWidth: 1,
        borderColor: tema.contorno,
      }}
    />
  );
}

/** Uma frase pequena e centrada que acaba numa ligação (a política, criar conta). */
function LinhaComLigacao({
  frase,
  ligacao,
  aoTocar,
}: {
  frase: string;
  ligacao: string;
  aoTocar: () => void;
}) {
  const tema = useTema();
  return (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{frase} </Texto>
      <Toque
        resposta="encolher"
        accessibilityRole="link"
        onPress={aoTocar}
        style={{ minHeight: alvo, justifyContent: "center" }}
      >
        <Texto
          style={{
            color: tema.destaqueTexto,
            fontSize: letra.rotulo,
            textDecorationLine: "underline",
          }}
        >
          {ligacao}
        </Texto>
      </Toque>
    </View>
  );
}

export function EcraLogin() {
  const tema = useTema();
  const modoTema = useModoTema();
  const { adaptar } = useIdioma();
  const { fontScale } = useWindowDimensions();
  const [modo, setModo] = useState<Modo>("inicio");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [aguardando, setAguardando] = useState<Pedido | null>(null);
  const campoSenha = useRef<CampoRef>(null);
  const campoConfirmacao = useRef<CampoRef>(null);
  const fornecedores = fornecedoresAtivos();

  /** Troca de modo limpando o que sobrou do anterior (o erro de senha não acusa na recuperação). */
  function irPara(novo: Modo) {
    setModo(novo);
    setErro("");
    setAviso("");
  }

  async function entrarSocial(pedido: "apple" | "google") {
    if (aguardando) return;
    setErro("");
    setAguardando(pedido);
    let r: ResultadoSocial;
    try {
      r = await (pedido === "apple" ? entrarComApple() : entrarComGoogle());
    } finally {
      setAguardando(null);
    }
    // Cancelar não mostra nada; com êxito o authStore observa a sessão e a rota troca sozinha.
    if (!r.ok && "erro" in r) setErro(r.erro);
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
    setAguardando("email");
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
      setAguardando(null);
    }
  }

  const inicio = modo === "inicio";
  const comSenha = modo !== "recuperar";
  const incompleto = !email.trim() || (comSenha && !senha) || (modo === "criar" && !confirmacao);
  const novaSenha = modo === "criar";
  const iconeGrande = inicio && fontScale < ESCALA_LETRA_GRANDE;
  const ocupado = aguardando !== null;

  const mensagemDeErro = erro ? (
    <Texto accessibilityRole="alert" style={{ color: tema.vermelho, fontSize: letra.corpo }}>
      {erro}
    </Texto>
  ) : null;

  return (
    <ScrollView
      contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: espaco.secao }}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View
        style={{
          width: "100%",
          maxWidth: LARGURA_MAXIMA,
          alignSelf: "center",
          gap: espaco.margem,
        }}
      >
        <IconeApp lado={iconeGrande ? altura.iconeEntrada : altura.iconeEntradaPequeno} />

        {inicio ? (
          <>
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
              style={{
                color: tema.texto,
                fontSize: letra.pagina,
                fontWeight: peso.forte,
                textAlign: "center",
                marginBottom: espaco.bloco,
              }}
            >
              Control Fin
            </Text>

            {fornecedores.apple && (
              // Exceção aceite à regra «só Botao»: a Apple exige o seu botão oficial para entrar com
              // a Apple. Só iOS (`fornecedoresAtivos`). Bloqueado por fora: o botão não tem estado.
              <View
                testID="BotaoApple"
                pointerEvents={ocupado ? "none" : "auto"}
                style={{ opacity: ocupado ? 0.5 : 1 }}
              >
                <AppleAuthentication.AppleAuthenticationButton
                  buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                  buttonStyle={
                    modoTema === "dark"
                      ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                      : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
                  }
                  cornerRadius={ALTURA_BOTAO.grande / 2}
                  style={{ width: "100%", height: ALTURA_BOTAO.grande }}
                  onPress={() => void entrarSocial("apple")}
                />
              </View>
            )}
            {fornecedores.google && (
              <Botao
                variante="neutro"
                tamanho="grande"
                accessibilityLabel="Continuar com o Google"
                carregando={aguardando === "google"}
                desativado={ocupado}
                aoTocar={() => void entrarSocial("google")}
              >
                <LogoGoogle />
                <Texto
                  style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
                >
                  Continuar com o Google
                </Texto>
              </Botao>
            )}
            <Botao
              variante="fantasma"
              tamanho="grande"
              desativado={ocupado}
              aoTocar={() => irPara("entrar")}
            >
              Continuar com e-mail
            </Botao>
            <LinhaComLigacao
              frase="Não tem conta?"
              ligacao="Crie uma"
              aoTocar={() => irPara("criar")}
            />

            {mensagemDeErro}

            <LinhaComLigacao
              frase="Ao continuar aceita a"
              ligacao="Política de privacidade"
              aoTocar={abrirPrivacidade}
            />
          </>
        ) : (
          <>
            {SUBTITULO[modo] ? (
              <Texto
                accessibilityRole="header"
                style={{ color: tema.textoSuave, fontSize: letra.titulo, textAlign: "center" }}
              >
                {SUBTITULO[modo]}
              </Texto>
            ) : null}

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
                placeholder={
                  novaSenha ? adaptar(`Pelo menos ${SENHA_MINIMA} caracteres`) : undefined
                }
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

            {mensagemDeErro}
            {aviso ? (
              <Texto accessibilityRole="alert" style={{ color: tema.verde, fontSize: letra.corpo }}>
                {aviso}
              </Texto>
            ) : null}

            <Botao
              variante="primario"
              tamanho="grande"
              carregando={aguardando === "email"}
              desativado={incompleto}
              aoTocar={() => void submeter()}
            >
              {ROTULO_PRINCIPAL[modo]}
            </Botao>
            {modo === "criar" && (
              <LinhaComLigacao
                frase="Ao criar a conta aceita a"
                ligacao="Política de privacidade"
                aoTocar={abrirPrivacidade}
              />
            )}
            {modo === "entrar" && (
              <>
                <Botao
                  variante="fantasma"
                  tamanho="pequeno"
                  desativado={ocupado}
                  aoTocar={() => irPara("recuperar")}
                  style={{ alignSelf: "center" }}
                >
                  Esqueci a senha
                </Botao>
                <LinhaComLigacao
                  frase="Ainda não tem conta?"
                  ligacao="Criar conta"
                  aoTocar={() => irPara("criar")}
                />
                <Botao
                  variante="fantasma"
                  tamanho="pequeno"
                  desativado={ocupado}
                  aoTocar={() => irPara("inicio")}
                  style={{ alignSelf: "center" }}
                >
                  Voltar
                </Botao>
              </>
            )}
            {modo !== "entrar" && (
              <Botao
                variante="fantasma"
                tamanho="pequeno"
                desativado={ocupado}
                aoTocar={() => irPara("entrar")}
                style={{ alignSelf: "center" }}
              >
                {modo === "criar" ? "Já tenho conta" : "Voltar a entrar"}
              </Botao>
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
