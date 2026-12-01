import { Platform } from "react-native";
import { FirebaseError } from "firebase/app";
import {
  getAdditionalUserInfo,
  GoogleAuthProvider,
  OAuthProvider,
  reauthenticateWithCredential,
  revokeAccessToken,
  signInWithCredential,
  type User,
} from "firebase/auth";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as AppleAuthentication from "expo-apple-authentication";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";
import {
  confirmacaoDaConta,
  entrarComApple,
  entrarComGoogle,
  falhou,
  foiCancelada,
  fornecedoresAtivos,
  MSG_APPLE_FALHOU,
  MSG_CONTA_EXISTENTE,
  MSG_GOOGLE_FALHOU,
  metodosDeEntrada,
  reautenticarComApple,
  reautenticarComGoogle,
  revogarAcessoApple,
  sairDoGoogle,
} from "./entrarSocial";

jest.mock("firebase/auth", () => ({
  signInWithCredential: jest.fn(),
  reauthenticateWithCredential: jest.fn(),
  revokeAccessToken: jest.fn(),
  getAdditionalUserInfo: jest.fn(),
  GoogleAuthProvider: { credential: jest.fn((t: string) => ({ g: t })) },
  OAuthProvider: jest.fn(),
}));
jest.mock("@partilhado/services/firebase", () => ({ auth: { currentUser: null }, db: {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/services/cfgService", () => ({ atualizarConfig: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("expo-constants", () => ({ expoConfig: { extra: {} } }));

const entrar = jest.mocked(signInWithCredential);
const apple = jest.mocked(AppleAuthentication.signInAsync);
const google = jest.mocked(GoogleSignin.signIn);
const novaConta = jest.mocked(getAdditionalUserInfo);
const extra = (e: object) => ((Constants.expoConfig as { extra: object }).extra = e);
const sessao = (u: Partial<User> | null) => ((auth as { currentUser: unknown }).currentUser = u);
const comFornecedores = (...ids: string[]) =>
  ({ uid: "u1", providerData: ids.map((providerId) => ({ providerId })) }) as unknown as User;

const RESPOSTA_APPLE = {
  identityToken: "token-apple",
  authorizationCode: "codigo-apple",
  fullName: null,
  email: null,
  user: "x",
  realUserStatus: 1,
  state: null,
};
const RESPOSTA_GOOGLE = { type: "success", data: { idToken: "token-google" } };
const IDS = { iosClientId: "ios", webClientId: "web" };
const erroFirebase = (codigo: string) => new FirebaseError(codigo, codigo);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(Crypto.randomUUID).mockReturnValue("abc");
  jest.mocked(Crypto.digestStringAsync).mockResolvedValue("hash");
  jest
    .mocked(OAuthProvider)
    .mockImplementation(
      () => ({ credential: (c: object) => ({ a: c }) }) as unknown as OAuthProvider,
    );
  entrar.mockResolvedValue({ user: { uid: "u1", email: null } } as never);
  novaConta.mockReturnValue({ isNewUser: false } as never);
  apple.mockResolvedValue(RESPOSTA_APPLE as never);
  extra({});
  sessao(null);
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

describe("fornecedoresAtivos", () => {
  it("cada botão só com a sua configuração no build", () => {
    expect(fornecedoresAtivos()).toEqual({ apple: false, google: false });
    extra({ apple: true, google: true });
    expect(fornecedoresAtivos()).toEqual({ apple: true, google: true });
  });

  it("no Android não há Apple, mesmo configurada", () => {
    jest.replaceProperty(Platform, "OS", "android");
    extra({ apple: true, google: true });
    expect(fornecedoresAtivos()).toEqual({ apple: false, google: true });
  });
});

describe("entrarComApple", () => {
  it("o SHA256 do nonce vai para a Apple e o original só para o Firebase", async () => {
    await entrarComApple();
    expect(Crypto.digestStringAsync).toHaveBeenCalledWith("SHA-256", "abcabc");
    expect(apple).toHaveBeenCalledWith(expect.objectContaining({ nonce: "hash" }));
    expect(OAuthProvider).toHaveBeenCalledWith("apple.com");
    expect(entrar).toHaveBeenCalledWith(auth, {
      a: { idToken: "token-apple", rawNonce: "abcabc" },
    });
  });

  it("uma conta que já existe entra sem tocar nas definições", async () => {
    expect(await entrarComApple()).toEqual({ ok: true });
    expect(atualizarConfig).not.toHaveBeenCalled();
  });

  it("uma conta nova corre o mesmo que o e-mail: o Veículo desligado", async () => {
    novaConta.mockReturnValue({ isNewUser: true } as never);
    expect(await entrarComApple()).toEqual({ ok: true });
    expect(atualizarConfig).toHaveBeenCalledWith("u1", {
      showVeiculo: false,
      cadastroConcluido: false,
    });
  });

  it("cancelar devolve cancelado, sem erro nem registo", async () => {
    apple.mockRejectedValue({ code: "ERR_REQUEST_CANCELED" });
    expect(await entrarComApple()).toEqual({ ok: false, cancelado: true });
    expect(registrarErro).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("e-mail com conta de senha: diz para entrar com e-mail e senha e não toca em dados", async () => {
    entrar.mockRejectedValue(erroFirebase("auth/account-exists-with-different-credential"));
    expect(await entrarComApple()).toEqual({ ok: false, erro: MSG_CONTA_EXISTENTE });
    expect(MSG_CONTA_EXISTENTE).toBe("Este e-mail já tem conta. Entre com e-mail e senha.");
    expect(atualizarConfig).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("sem rede usa a frase do mensagemDeErroAuth", async () => {
    entrar.mockRejectedValue(erroFirebase("auth/network-request-failed"));
    expect(await entrarComApple()).toEqual({
      ok: false,
      erro: "Sem ligação. Verifique a internet e tente de novo.",
    });
  });

  it("outra falha diz que a Apple falhou e regista só o código (sem sessão, na consola)", async () => {
    apple.mockRejectedValue({ code: "ERR_REQUEST_FAILED", identityToken: "segredo" });
    expect(await entrarComApple()).toEqual({ ok: false, erro: MSG_APPLE_FALHOU });
    expect(MSG_APPLE_FALHOU).toBe("Não foi possível entrar com a Apple. Tente outra vez.");
    expect(console.warn).toHaveBeenCalledWith("entrarSocial apple:", "ERR_REQUEST_FAILED");
    expect(JSON.stringify(jest.mocked(console.warn).mock.calls)).not.toContain("segredo");
  });
});

describe("entrarComGoogle", () => {
  // Corre primeiro: a configuração do Google guarda-se uma só vez por arranque.
  it("sem os IDs no build dá erro, sem abrir o Google", async () => {
    expect(await entrarComGoogle()).toEqual({ ok: false, erro: MSG_GOOGLE_FALHOU });
    expect(google).not.toHaveBeenCalled();
    expect(MSG_GOOGLE_FALHOU).toBe("Não foi possível entrar com o Google. Tente outra vez.");
  });

  it("com os IDs configura uma vez e entra com o idToken", async () => {
    extra({ googleIds: IDS });
    google.mockResolvedValue(RESPOSTA_GOOGLE as never);
    expect(await entrarComGoogle()).toEqual({ ok: true });
    await entrarComGoogle();
    expect(GoogleSignin.configure).toHaveBeenCalledTimes(1);
    expect(GoogleSignin.configure).toHaveBeenCalledWith({
      webClientId: "web",
      iosClientId: "ios",
    });
    expect(GoogleAuthProvider.credential).toHaveBeenCalledWith("token-google");
  });

  it("cancelar (pelo tipo ou pelo código) devolve cancelado", async () => {
    google.mockResolvedValue({ type: "cancelled", data: null } as never);
    expect(await entrarComGoogle()).toEqual({ ok: false, cancelado: true });
    google.mockRejectedValue({ code: "SIGN_IN_CANCELLED" });
    expect(await entrarComGoogle()).toEqual({ ok: false, cancelado: true });
    expect(entrar).not.toHaveBeenCalled();
  });

  it("conta nova desliga o Veículo", async () => {
    google.mockResolvedValue(RESPOSTA_GOOGLE as never);
    novaConta.mockReturnValue({ isNewUser: true } as never);
    await entrarComGoogle();
    expect(atualizarConfig).toHaveBeenCalledWith("u1", {
      showVeiculo: false,
      cadastroConcluido: false,
    });
  });

  it("e-mail com conta de senha: a mesma frase, sem tocar em dados", async () => {
    google.mockResolvedValue(RESPOSTA_GOOGLE as never);
    entrar.mockRejectedValue(erroFirebase("auth/account-exists-with-different-credential"));
    expect(await entrarComGoogle()).toEqual({ ok: false, erro: MSG_CONTA_EXISTENTE });
    expect(atualizarConfig).not.toHaveBeenCalled();
  });
});

describe("falhou", () => {
  it("com sessão regista só o código, nunca tokens", () => {
    sessao({ uid: "u1" });
    const erro = Object.assign(new Error("idToken=segredo"), { code: "auth/internal-error" });
    expect(falhou(erro, "google")).toEqual({ ok: false, erro: MSG_GOOGLE_FALHOU });
    expect(registrarErro).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ mensagem: "entrarSocial google: auth/internal-error" }),
    );
    expect(JSON.stringify(jest.mocked(registrarErro).mock.calls)).not.toContain("segredo");
  });

  it("os erros esperados não se registam", () => {
    sessao({ uid: "u1" });
    falhou(erroFirebase("auth/too-many-requests"), "apple");
    falhou(erroFirebase("auth/network-request-failed"), "apple");
    expect(registrarErro).not.toHaveBeenCalled();
  });
});

describe("reautenticar e revogar", () => {
  const user = comFornecedores("apple.com");

  it("a Apple confirma a pessoa e devolve o authorizationCode", async () => {
    expect(await reautenticarComApple(user)).toBe("codigo-apple");
    expect(reauthenticateWithCredential).toHaveBeenCalledWith(user, {
      a: { idToken: "token-apple", rawNonce: "abcabc" },
    });
  });

  it("cancelar a Apple ou o Google lança o erro de cancelamento, sem reautenticar", async () => {
    apple.mockRejectedValue({ code: "ERR_REQUEST_CANCELED" });
    expect(foiCancelada(await reautenticarComApple(user).catch((e: unknown) => e))).toBe(true);
    extra({ googleIds: IDS });
    google.mockResolvedValue({ type: "cancelled", data: null } as never);
    expect(foiCancelada(await reautenticarComGoogle(user).catch((e: unknown) => e))).toBe(true);
    expect(reauthenticateWithCredential).not.toHaveBeenCalled();
  });

  it("o Google confirma com o idToken", async () => {
    google.mockResolvedValue(RESPOSTA_GOOGLE as never);
    await reautenticarComGoogle(user);
    expect(reauthenticateWithCredential).toHaveBeenCalledWith(user, { g: "token-google" });
  });

  it("uma falha que não é cancelar sobe tal e qual", async () => {
    jest.mocked(reauthenticateWithCredential).mockRejectedValue(erroFirebase("auth/user-mismatch"));
    const erro = await reautenticarComApple(user).catch((e: unknown) => e);
    expect(foiCancelada(erro)).toBe(false);
  });

  it("revogar a Apple: se falhar, regista o código e segue", async () => {
    jest.mocked(revokeAccessToken).mockRejectedValue(erroFirebase("auth/invalid-credential"));
    await expect(revogarAcessoApple("u1", "codigo-apple")).resolves.toBeUndefined();
    expect(revokeAccessToken).toHaveBeenCalledWith(auth, "codigo-apple");
    expect(registrarErro).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ mensagem: "revogar Apple: auth/invalid-credential" }),
    );
    expect(JSON.stringify(jest.mocked(registrarErro).mock.calls)).not.toContain("codigo-apple");
  });
});

describe("confirmacaoDaConta", () => {
  it("com senha pede a senha; sem ela, a Apple ou o Google", () => {
    expect(confirmacaoDaConta(comFornecedores("google.com", "password"))).toBe("senha");
    expect(confirmacaoDaConta(comFornecedores("apple.com"))).toBe("apple");
    expect(confirmacaoDaConta(comFornecedores("google.com"))).toBe("google");
    expect(confirmacaoDaConta(null)).toBe("senha");
  });
});

describe("metodosDeEntrada", () => {
  it("diz o método em palavras e junta vários", () => {
    expect(metodosDeEntrada(comFornecedores("password"))).toBe("E-mail e senha");
    expect(metodosDeEntrada(comFornecedores("apple.com"))).toBe("Apple");
    expect(metodosDeEntrada(comFornecedores("google.com"))).toBe("Google");
    expect(metodosDeEntrada(comFornecedores("google.com", "apple.com"))).toBe("Apple e Google");
    expect(metodosDeEntrada(comFornecedores("password", "google.com"))).toBe("E-mail e Google");
    expect(metodosDeEntrada(comFornecedores("password", "apple.com", "google.com"))).toBe(
      "E-mail, Apple e Google",
    );
    // Sem sessão ou sem fornecedores, o mesmo que a confirmação: assume e-mail e senha.
    expect(metodosDeEntrada(null)).toBe("E-mail e senha");
  });
});

describe("sairDoGoogle", () => {
  it("só sai do Google se a conta o tiver", async () => {
    sessao(comFornecedores("password"));
    await sairDoGoogle();
    expect(GoogleSignin.signOut).not.toHaveBeenCalled();
    sessao(comFornecedores("google.com"));
    await sairDoGoogle();
    expect(GoogleSignin.signOut).toHaveBeenCalledTimes(1);
  });

  it("uma falha regista e não lança", async () => {
    sessao(comFornecedores("google.com"));
    jest.mocked(GoogleSignin.signOut).mockRejectedValueOnce({ code: "falhou" });
    await expect(sairDoGoogle()).resolves.toBeUndefined();
    expect(registrarErro).toHaveBeenCalledWith(
      "u1",
      expect.objectContaining({ mensagem: "sair Google: falhou" }),
    );
  });
});
