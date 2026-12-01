// Entrar com a Apple e com o Google (Firebase), adaptado da Meu TVDE. Os botões vivem em
// `ecras/EcraLogin.tsx`; a confirmação para apagar a conta em `registo/apagarConta.ts`.
// Para o registo de erros vai só o código do erro: nunca idToken, authorizationCode nem nonce.
import { Platform } from "react-native";
import Constants from "expo-constants";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import {
  GoogleSignin,
  isErrorWithCode,
  statusCodes,
} from "@react-native-google-signin/google-signin";
import {
  getAdditionalUserInfo,
  GoogleAuthProvider,
  OAuthProvider,
  reauthenticateWithCredential,
  revokeAccessToken,
  signInWithCredential,
  type AuthCredential,
  type User,
} from "firebase/auth";
import { mensagemDeErroAuth } from "@partilhado/services/authService";
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";
import { desligarVeiculoNaContaNova } from "./contaNova";

export type Fornecedor = "apple" | "google";

export const MSG_CONTA_EXISTENTE = "Este e-mail já tem conta. Entre com e-mail e senha.";
export const MSG_APPLE_FALHOU = "Não foi possível entrar com a Apple. Tente outra vez.";
export const MSG_GOOGLE_FALHOU = "Não foi possível entrar com o Google. Tente outra vez.";
const MSG_FALHOU: Record<Fornecedor, string> = {
  apple: MSG_APPLE_FALHOU,
  google: MSG_GOOGLE_FALHOU,
};

export type ResultadoSocial =
  { ok: true } | { ok: false; cancelado: true } | { ok: false; erro: string };

const CANCELADO = { ok: false, cancelado: true } as const;
const CANCELADO_APPLE = "ERR_REQUEST_CANCELED";

const codigoDe = (err: unknown) =>
  String((err as { code?: unknown } | null)?.code ?? "desconhecido");

/** Que botões mostrar: o fornecedor tem de estar configurado no build (`extra` do app.config).
 *  A Apple só no iOS: no Android não há o botão oficial nem o entitlement. */
export function fornecedoresAtivos(): { apple: boolean; google: boolean } {
  const extra = Constants.expoConfig?.extra;
  return {
    apple: Platform.OS === "ios" && extra?.apple === true,
    google: extra?.google === true,
  };
}

// Erros que a pessoa resolve sozinha não vão para o registo.
const ESPERADOS = [
  "auth/account-exists-with-different-credential",
  "auth/network-request-failed",
  "auth/too-many-requests",
];

/** Traduz a falha para a frase do ecrã e regista o código do erro (só ele). */
export function falhou(err: unknown, fornecedor: Fornecedor): { ok: false; erro: string } {
  const codigo = codigoDe(err);
  if (!ESPERADOS.includes(codigo)) {
    const uid = auth.currentUser?.uid;
    // Sem sessão não há onde gravar (as regras exigem o uid): fica só na consola, sem uid falso.
    if (uid) {
      void registrarErro(uid, {
        mensagem: `entrarSocial ${fornecedor}: ${codigo}`,
        url: "entrarSocial",
        timestamp: Date.now(),
      });
    } else {
      console.warn(`entrarSocial ${fornecedor}:`, codigo);
    }
  }
  if (codigo === "auth/account-exists-with-different-credential") {
    return { ok: false, erro: MSG_CONTA_EXISTENTE };
  }
  // Sem rede e muitas tentativas têm a frase própria; o resto diz qual método falhou (num login
  // social, «E-mail ou senha incorretos» não faria sentido).
  if (codigo === "auth/network-request-failed" || codigo === "auth/too-many-requests") {
    return { ok: false, erro: mensagemDeErroAuth(err) };
  }
  return { ok: false, erro: MSG_FALHOU[fornecedor] };
}

/** Pede a credencial à Apple com um nonce novo: o SHA256 vai para a Apple, o original (`rawNonce`)
 *  só para o Firebase, que confere os dois. */
async function pedirApple() {
  const rawNonce = Crypto.randomUUID() + Crypto.randomUUID();
  const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  const r = await AppleAuthentication.signInAsync({
    requestedScopes: [
      AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
      AppleAuthentication.AppleAuthenticationScope.EMAIL,
    ],
    nonce,
  });
  if (!r.identityToken) throw new Error("sem identityToken");
  const credencial = new OAuthProvider("apple.com").credential({
    idToken: r.identityToken,
    rawNonce,
  });
  return { credencial, codigo: r.authorizationCode ?? null };
}

let googleConfigurado = false;

/** Configura o Google uma só vez, com os IDs do `extra`; sem eles devolve falso (sem crash). */
export function configurarGoogle(): boolean {
  if (googleConfigurado) return true;
  const ids = Constants.expoConfig?.extra?.googleIds as
    { iosClientId?: string | null; webClientId?: string | null } | undefined;
  // O iOS precisa do cliente iOS; o Android só do da web.
  if (!ids?.webClientId || (Platform.OS === "ios" && !ids.iosClientId)) return false;
  GoogleSignin.configure({
    webClientId: ids.webClientId,
    ...(ids.iosClientId ? { iosClientId: ids.iosClientId } : {}),
  });
  googleConfigurado = true;
  return true;
}

/** Abre o Google e devolve a credencial, ou null se a pessoa cancelou. */
async function pedirGoogle(): Promise<AuthCredential | null> {
  if (!configurarGoogle()) throw new Error("Google sem configuração");
  await GoogleSignin.hasPlayServices();
  const r = await GoogleSignin.signIn();
  if (r.type === "cancelled") return null;
  if (!r.data.idToken) throw new Error("sem idToken");
  return GoogleAuthProvider.credential(r.data.idToken);
}

const cancelouGoogle = (err: unknown) =>
  isErrorWithCode(err) && err.code === statusCodes.SIGN_IN_CANCELLED;

/** Entra com a credencial; numa conta nova corre o mesmo que o criar conta por e-mail. */
async function entrarCom(credencial: AuthCredential): Promise<ResultadoSocial> {
  const cred = await signInWithCredential(auth, credencial);
  if (getAdditionalUserInfo(cred)?.isNewUser === true) {
    await desligarVeiculoNaContaNova(cred.user.uid);
  }
  // O authStore observa a sessão e a rota troca sozinha.
  return { ok: true };
}

export async function entrarComApple(): Promise<ResultadoSocial> {
  try {
    return await entrarCom((await pedirApple()).credencial);
  } catch (err) {
    if (codigoDe(err) === CANCELADO_APPLE) return CANCELADO;
    return falhou(err, "apple");
  }
}

export async function entrarComGoogle(): Promise<ResultadoSocial> {
  try {
    const credencial = await pedirGoogle();
    if (!credencial) return CANCELADO;
    return await entrarCom(credencial);
  } catch (err) {
    if (cancelouGoogle(err)) return CANCELADO;
    return falhou(err, "google");
  }
}

const REAUTENTICACAO_CANCELADA = "reautenticacao-cancelada";

/** Cancelar a confirmação não é falha: quem chama pára sem mostrar erro. */
export const foiCancelada = (err: unknown) =>
  err instanceof Error && err.message === REAUTENTICACAO_CANCELADA;

/** Confirma a identidade com a Apple antes de apagar a conta; devolve o `authorizationCode`, só
 *  para `revogarAcessoApple` (fica em memória em quem chama, nunca se grava). */
export async function reautenticarComApple(user: User): Promise<string | null> {
  let pedido: Awaited<ReturnType<typeof pedirApple>>;
  try {
    pedido = await pedirApple();
  } catch (err) {
    if (codigoDe(err) === CANCELADO_APPLE) {
      throw new Error(REAUTENTICACAO_CANCELADA, { cause: err });
    }
    throw err;
  }
  await reauthenticateWithCredential(user, pedido.credencial);
  return pedido.codigo;
}

/** Idem com o Google. */
export async function reautenticarComGoogle(user: User): Promise<void> {
  let credencial: AuthCredential | null;
  try {
    credencial = await pedirGoogle();
  } catch (err) {
    if (cancelouGoogle(err)) throw new Error(REAUTENTICACAO_CANCELADA, { cause: err });
    throw err;
  }
  if (!credencial) throw new Error(REAUTENTICACAO_CANCELADA);
  await reauthenticateWithCredential(user, credencial);
}

/** Antes de apagar uma conta da Apple: tira à app o acesso ao Apple ID (exigido pela Apple). Se
 *  falhar, regista o código e segue: não pode impedir a pessoa de apagar a conta. */
export async function revogarAcessoApple(uid: string, codigo: string): Promise<void> {
  try {
    await revokeAccessToken(auth, codigo);
  } catch (err) {
    void registrarErro(uid, {
      mensagem: `revogar Apple: ${codigoDe(err)}`,
      url: "apagarConta",
      timestamp: Date.now(),
    });
  }
}

/** Como a conta confirma que é ela: a senha, se a tiver; senão a Apple ou o Google. */
export function confirmacaoDaConta(user: User | null = auth.currentUser): "senha" | Fornecedor {
  const ids = (user?.providerData ?? []).map((p) => p.providerId);
  if (ids.includes("password")) return "senha";
  if (ids.includes("apple.com")) return "apple";
  if (ids.includes("google.com")) return "google";
  return "senha";
}

/** Os métodos de entrada da conta, em palavras para o ecrã «Minha conta»: «E-mail e senha»,
 *  «Apple», «Google»; com vários, uma lista («E-mail, Apple e Google»). Só lê `providerData`. */
export function metodosDeEntrada(user: User | null = auth.currentUser): string {
  const ids = (user?.providerData ?? []).map((p) => p.providerId);
  const nomes = [
    ids.includes("password") && "E-mail",
    ids.includes("apple.com") && "Apple",
    ids.includes("google.com") && "Google",
  ].filter((n): n is string => n !== false);
  if (nomes.length === 0 || (nomes.length === 1 && nomes[0] === "E-mail")) return "E-mail e senha";
  if (nomes.length === 1) return nomes[0];
  return `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
}

/** Ao terminar sessão: esquece a conta Google no aparelho, para a próxima entrada poder escolher
 *  outra. Chamar ANTES do `signOut` do Firebase (precisa da sessão para ler e para registar).
 *  Nunca lança nem bloqueia o sair. */
export async function sairDoGoogle(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !(user.providerData ?? []).some((p) => p.providerId === "google.com")) return;
  try {
    await GoogleSignin.signOut();
  } catch (err) {
    void registrarErro(user.uid, {
      mensagem: `sair Google: ${codigoDe(err)}`,
      url: "sair",
      timestamp: Date.now(),
    });
  }
}
