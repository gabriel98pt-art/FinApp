// Nome, foto e senha de «Minha conta» (P9g). Só o ponto de escrita, a rede e o login são simulados:
// os serviços da web, o limite de espera e a lógica pura correm a sério. Os pacotes que entram na
// caixa escrevem-se À MÃO. A senha nunca pode aparecer num pacote, no toast nem em `erros_app`.
import { FirebaseError } from "firebase/app";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { alterarSenha } from "@partilhado/services/authService";
import { registrarErro } from "@partilhado/services/erroService";
import { MSG_FILA_PENDENTE } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { FOTO_MAX_CHARS } from "@partilhado/utils/dados/perfil";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import {
  apagarFoto,
  guardarFoto,
  guardarNome,
  MSG_SENHA_ATUAL_VAZIA,
  MSG_SENHA_CURTA,
  trocarSenha,
} from "./registarConta";

const mockPacotes: { patch: Record<string, unknown>; sub?: string }[] = [];
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve() };
const mockRede = { erro: null as Error | null };
const mockExigirRede = jest.fn(async () => {
  if (mockRede.erro) throw mockRede.erro;
});
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  exigirRede: () => mockExigirRede(),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub?: string) => {
    mockPacotes.push({ patch, sub });
    return mockEscrita.resposta();
  }),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("@partilhado/services/authService", () => ({
  ...jest.requireActual("@partilhado/services/authService"),
  alterarSenha: jest.fn(async () => {}),
}));

const UID = "A";
const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ";

function carregar(nome = "Ana", foto = "") {
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome, foto }, carregado: true, erro: false });
}

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockRede.erro = null;
  carregar();
});

/** Nada chegou à caixa, ao toast nem a `erros_app`. */
function nadaMudou() {
  expect(mockPacotes).toHaveLength(0);
  expect(registrarErro).not.toHaveBeenCalled();
  expect(mostrarToast).not.toHaveBeenCalled();
}

describe("guardarNome", () => {
  it("com a configuração por carregar ou com erro recusa e não grava", async () => {
    useCfgStore.setState({ carregado: false });
    expect(await guardarNome(UID, "Ana Silva")).toEqual({
      estado: "invalido",
      erro: MSG_SEM_SINCRONIZAR,
    });
    useCfgStore.setState({ carregado: true, erro: true });
    expect((await guardarNome(UID, "Ana Silva")).estado).toBe("invalido");
    expect(mockPacotes).toHaveLength(0);
  });

  it("grava UM valor absoluto, limpo de espaços, e avisa", async () => {
    const avisar = jest.fn();
    expect(await guardarNome(UID, "  Ana    Silva  ", avisar)).toEqual({ estado: "pedido" });
    expect(mockPacotes).toEqual([{ patch: { nome: "Ana Silva" }, sub: "cfg" }]);
    expect(avisar).toHaveBeenCalledWith("Nome guardado");
  });

  it("corta em 40 caracteres", async () => {
    await guardarNome(UID, "a".repeat(41));
    expect(mockPacotes).toEqual([{ patch: { nome: "a".repeat(40) }, sub: "cfg" }]);
  });

  it("igual ao que está guardado (mesmo com espaços a mais) não grava", async () => {
    expect(await guardarNome(UID, "  Ana ")).toEqual({ estado: "pedido" });
    nadaMudou();
  });

  it("vazio é válido: apaga o nome, como na web", async () => {
    await guardarNome(UID, "   ");
    expect(mockPacotes).toEqual([{ patch: { nome: "" }, sub: "cfg" }]);
  });

  it("sem nome guardado, vazio não grava", async () => {
    carregar("");
    await guardarNome(UID, "  ");
    expect(mockPacotes).toHaveLength(0);
  });

  it("não pede rede: vai pela caixa", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    expect((await guardarNome(UID, "Ana Silva")).estado).toBe("pedido");
    expect(mockExigirRede).not.toHaveBeenCalled();
  });

  it("o servidor recusa: vem recusado, com a frase, e vai para erros_app", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Sem permissão para isto."));
    expect(await guardarNome(UID, "Ana Silva", jest.fn())).toEqual({
      estado: "recusado",
      erro: "Sem permissão para isto.",
    });
    expect(registrarErro).toHaveBeenCalledTimes(1);
  });
});

describe("guardarFoto", () => {
  it.each([
    ["sem rede", MSG_SEM_REDE],
    ["com a fila por enviar", MSG_FILA_PENDENTE],
  ])("%s: a frase tal e qual, nada gravado, nada em erros_app", async (_n, frase) => {
    mockRede.erro = new Error(frase);
    expect(await guardarFoto(UID, JPEG)).toEqual({ estado: "recusado", erro: frase });
    nadaMudou();
  });

  it("pede a rede ANTES de qualquer outra coisa (mesmo com a foto inválida)", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    expect(await guardarFoto(UID, "lixo")).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
    expect(mockExigirRede).toHaveBeenCalledTimes(1);
  });

  it("com a configuração por carregar recusa", async () => {
    useCfgStore.setState({ carregado: false });
    expect(await guardarFoto(UID, JPEG)).toEqual({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
    expect(mockPacotes).toHaveLength(0);
  });

  it.each([
    ["SVG", "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="],
    ["PNG", "data:image/png;base64,iVBORw0KGgo="],
    ["fora de formato", "https://exemplo.pt/foto.jpg"],
    ["vazio", ""],
    ["grande demais", `data:image/jpeg;base64,${"A".repeat(FOTO_MAX_CHARS)}`],
  ])("recusa %s com «Valor inválido.» e não grava", async (_n, url) => {
    expect(await guardarFoto(UID, url)).toEqual({ estado: "invalido", erro: "Valor inválido." });
    expect(mockPacotes).toHaveLength(0);
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("uma foto de 42 000 caracteres certos ainda passa", async () => {
    const url = `data:image/jpeg;base64,${"A".repeat(FOTO_MAX_CHARS - "data:image/jpeg;base64,".length)}`;
    expect(url).toHaveLength(FOTO_MAX_CHARS);
    expect((await guardarFoto(UID, url)).estado).toBe("pedido");
  });

  it("grava `foto` como UM valor e avisa", async () => {
    const avisar = jest.fn();
    expect(await guardarFoto(UID, JPEG, avisar)).toEqual({ estado: "pedido" });
    expect(mockPacotes).toEqual([{ patch: { foto: JPEG }, sub: "cfg" }]);
    expect(avisar).toHaveBeenCalledWith("Foto guardada");
  });
});

describe("apagarFoto", () => {
  it('grava `foto: ""` pela caixa SEM pedir rede, mesmo sem ligação', async () => {
    carregar("Ana", JPEG);
    mockRede.erro = new Error(MSG_SEM_REDE);
    const avisar = jest.fn();
    expect(await apagarFoto(UID, avisar)).toEqual({ estado: "pedido" });
    expect(mockPacotes).toEqual([{ patch: { foto: "" }, sub: "cfg" }]);
    expect(avisar).toHaveBeenCalledWith("Foto apagada");
    expect(mockExigirRede).not.toHaveBeenCalled();
  });

  it("com a configuração por carregar recusa", async () => {
    useCfgStore.setState({ carregado: false });
    expect((await apagarFoto(UID)).estado).toBe("invalido");
    expect(mockPacotes).toHaveLength(0);
  });
});

describe("trocarSenha", () => {
  const ATUAL = "SenhaAntiga!9";
  const NOVA = "SenhaNovaSegura!7";

  it("a atual vazia recusa antes de falar com o login", async () => {
    expect(await trocarSenha("", NOVA)).toEqual({ ok: false, erro: MSG_SENHA_ATUAL_VAZIA });
    expect(alterarSenha).not.toHaveBeenCalled();
  });

  it("uma nova com 7 caracteres recusa; com 8 passa", async () => {
    expect(await trocarSenha(ATUAL, "1234567")).toEqual({ ok: false, erro: MSG_SENHA_CURTA });
    expect(MSG_SENHA_CURTA).toBe("A senha precisa de pelo menos 8 caracteres.");
    expect(alterarSenha).not.toHaveBeenCalled();
    expect(await trocarSenha(ATUAL, "12345678")).toEqual({ ok: true });
    expect(alterarSenha).toHaveBeenCalledWith(ATUAL, "12345678");
  });

  it("senha atual errada: a frase da web", async () => {
    jest
      .mocked(alterarSenha)
      .mockRejectedValueOnce(new FirebaseError("auth/invalid-credential", "x"));
    expect(await trocarSenha(ATUAL, NOVA)).toEqual({
      ok: false,
      erro: "A senha atual está incorreta.",
    });
  });

  it("sem ligação: a frase de rede do login, sem exigirRede", async () => {
    jest
      .mocked(alterarSenha)
      .mockRejectedValueOnce(new FirebaseError("auth/network-request-failed", "x"));
    expect(await trocarSenha(ATUAL, NOVA)).toEqual({
      ok: false,
      erro: "Sem ligação. Verifique a internet e tente de novo.",
    });
    expect(mockExigirRede).not.toHaveBeenCalled();
  });

  it("a senha nunca vai para a caixa, o toast nem erros_app, com sucesso ou sem ele", async () => {
    await trocarSenha(ATUAL, NOVA);
    // O Firebase pode pôr o que quiser na mensagem do erro: a frase que sai é a nossa.
    jest
      .mocked(alterarSenha)
      .mockRejectedValueOnce(new FirebaseError("auth/too-many-requests", `x ${ATUAL} ${NOVA}`));
    const r = await trocarSenha(ATUAL, NOVA);
    expect(r).toEqual({
      ok: false,
      erro: "Muitas tentativas. Aguarde um pouco e tente de novo.",
    });
    expect(mockPacotes).toHaveLength(0);
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });
});
