// Mudar o e-mail (lote A3): o que se valida antes do Firebase, a ordem reautenticar e enviar a
// ligação, as frases dos erros e o que vai (e não vai) para `erros_app`.
import { FirebaseError } from "firebase/app";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
} from "firebase/auth";
import { registrarErro } from "@partilhado/services/erroService";
import { auth } from "@partilhado/services/firebase";
import {
  mensagemDeErroEmail,
  mudarEmail,
  MSG_EMAIL_IGUAL,
  MSG_EMAIL_INVALIDO,
  MSG_EMAIL_JA_TEM_CONTA,
  MSG_EMAIL_VAZIO,
  MSG_SENHA_VAZIA,
  validarMudancaDeEmail,
} from "./mudarEmail";

jest.mock("firebase/auth", () => ({
  EmailAuthProvider: { credential: jest.fn((e: string, s: string) => ({ e, s })) },
  reauthenticateWithCredential: jest.fn(),
  verifyBeforeUpdateEmail: jest.fn(),
}));
jest.mock("@partilhado/services/firebase", () => ({ auth: { currentUser: null }, db: {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));

const ATUAL = "ana@exemplo.pt";
const NOVO = "ana.nova@exemplo.pt";
const SENHA = "SenhaAntiga!9";
const erro = (code: string) => new FirebaseError(code, "x");
const user = { uid: "u1", email: ATUAL };
const sessao = (u: unknown) => ((auth as { currentUser: unknown }).currentUser = u);

beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(reauthenticateWithCredential)
    .mockReset()
    .mockResolvedValue({} as never);
  jest.mocked(verifyBeforeUpdateEmail).mockReset().mockResolvedValue(undefined);
  sessao(user);
});
afterAll(() => sessao(null));

describe("validarMudancaDeEmail", () => {
  it("diz o que falta, por esta ordem", () => {
    expect(validarMudancaDeEmail(ATUAL, "  ", SENHA)).toBe(MSG_EMAIL_VAZIO);
    expect(validarMudancaDeEmail(ATUAL, "ana@", SENHA)).toBe(MSG_EMAIL_INVALIDO);
    expect(validarMudancaDeEmail(ATUAL, "ana nova@x.pt", SENHA)).toBe(MSG_EMAIL_INVALIDO);
    expect(validarMudancaDeEmail(ATUAL, "  ANA@exemplo.PT ", SENHA)).toBe(MSG_EMAIL_IGUAL);
    expect(validarMudancaDeEmail(ATUAL, NOVO, "")).toBe(MSG_SENHA_VAZIA);
  });
  it("com tudo certo não diz nada", () => {
    expect(validarMudancaDeEmail(ATUAL, ` ${NOVO} `, SENHA)).toBeNull();
  });
});

describe("mensagemDeErroEmail", () => {
  it("e-mail já usado, e-mail novo inválido e senha atual errada", () => {
    expect(mensagemDeErroEmail(erro("auth/email-already-in-use"))).toBe(MSG_EMAIL_JA_TEM_CONTA);
    expect(mensagemDeErroEmail(erro("auth/invalid-new-email"))).toBe(MSG_EMAIL_INVALIDO);
    expect(mensagemDeErroEmail(erro("auth/invalid-credential"))).toBe(
      "A senha atual está incorreta.",
    );
    expect(mensagemDeErroEmail(erro("auth/wrong-password"))).toBe("A senha atual está incorreta.");
  });
  it("sem rede e erros desconhecidos usam as frases do login", () => {
    expect(mensagemDeErroEmail(erro("auth/network-request-failed"))).toBe(
      "Sem ligação. Verifique a internet e tente de novo.",
    );
    expect(mensagemDeErroEmail(new Error("boom"))).toBe(
      "Não foi possível concluir. Tente de novo.",
    );
  });
});

describe("mudarEmail", () => {
  it("reautentica com a senha atual e só depois envia a ligação ao e-mail novo", async () => {
    const r = await mudarEmail(SENHA, ` ${NOVO} `);
    expect(r).toEqual({ ok: true, email: NOVO });
    expect(EmailAuthProvider.credential).toHaveBeenCalledWith(ATUAL, SENHA);
    expect(reauthenticateWithCredential).toHaveBeenCalledWith(user, { e: ATUAL, s: SENHA });
    expect(verifyBeforeUpdateEmail).toHaveBeenCalledWith(user, NOVO);
    const ordem = [
      jest.mocked(reauthenticateWithCredential).mock.invocationCallOrder[0],
      jest.mocked(verifyBeforeUpdateEmail).mock.invocationCallOrder[0],
    ];
    expect(ordem[0]).toBeLessThan(ordem[1]);
  });

  it("o que está mal vai embora sem tocar no Firebase", async () => {
    expect(await mudarEmail(SENHA, ATUAL)).toEqual({ ok: false, erro: MSG_EMAIL_IGUAL });
    expect(await mudarEmail("", NOVO)).toEqual({ ok: false, erro: MSG_SENHA_VAZIA });
    expect(reauthenticateWithCredential).not.toHaveBeenCalled();
  });

  it("sem sessão: pede para entrar de novo", async () => {
    sessao(null);
    const r = await mudarEmail(SENHA, NOVO);
    expect(r).toEqual({ ok: false, erro: "Sessão expirada. Entre de novo para continuar." });
    expect(reauthenticateWithCredential).not.toHaveBeenCalled();
  });

  it("senha errada: nada é enviado e o erro esperado não vai para o registo", async () => {
    jest.mocked(reauthenticateWithCredential).mockRejectedValue(erro("auth/invalid-credential"));
    expect(await mudarEmail(SENHA, NOVO)).toEqual({
      ok: false,
      erro: "A senha atual está incorreta.",
    });
    expect(verifyBeforeUpdateEmail).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("e-mail já usado e sem rede: frases certas, sem registo", async () => {
    jest.mocked(verifyBeforeUpdateEmail).mockRejectedValueOnce(erro("auth/email-already-in-use"));
    expect(await mudarEmail(SENHA, NOVO)).toEqual({ ok: false, erro: MSG_EMAIL_JA_TEM_CONTA });
    jest
      .mocked(reauthenticateWithCredential)
      .mockRejectedValueOnce(erro("auth/network-request-failed"));
    expect((await mudarEmail(SENHA, NOVO)).ok).toBe(false);
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("erro inesperado: regista só o código, sem o e-mail novo nem a senha", async () => {
    jest.mocked(verifyBeforeUpdateEmail).mockRejectedValue(erro("auth/operation-not-allowed"));
    const r = await mudarEmail(SENHA, NOVO);
    expect(r).toEqual({ ok: false, erro: "Não foi possível concluir. Tente de novo." });
    expect(registrarErro).toHaveBeenCalledTimes(1);
    const registo = JSON.stringify(jest.mocked(registrarErro).mock.calls);
    expect(registo).toContain("auth/operation-not-allowed");
    expect(registo).not.toContain(NOVO);
    expect(registo).not.toContain(SENHA);
  });

  it("muitas tentativas e e-mail inválido: frases do login, sem registo", async () => {
    jest.mocked(reauthenticateWithCredential).mockRejectedValueOnce(erro("auth/too-many-requests"));
    expect(await mudarEmail(SENHA, NOVO)).toEqual({
      ok: false,
      erro: "Muitas tentativas. Aguarde um pouco e tente de novo.",
    });
    jest.mocked(verifyBeforeUpdateEmail).mockRejectedValueOnce(erro("auth/invalid-email"));
    expect(await mudarEmail(SENHA, NOVO)).toEqual({ ok: false, erro: MSG_EMAIL_INVALIDO });
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("login antigo (requires-recent-login): frase do login e só o código vai para o registo", async () => {
    jest.mocked(verifyBeforeUpdateEmail).mockRejectedValueOnce(erro("auth/requires-recent-login"));
    expect(await mudarEmail(SENHA, NOVO)).toEqual({
      ok: false,
      erro: "Por segurança, saia e entre de novo antes de repetir esta ação.",
    });
    expect(registrarErro).toHaveBeenCalledTimes(1);
    const registo = JSON.stringify(jest.mocked(registrarErro).mock.calls);
    expect(registo).toContain("auth/requires-recent-login");
    expect(registo).not.toContain(NOVO);
    expect(registo).not.toContain(SENHA);
  });
});
