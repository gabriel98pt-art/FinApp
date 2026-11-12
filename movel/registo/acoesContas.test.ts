// As ações de contas e cartões que o ecrã chama (P9f): sem sessão e com a conta por carregar. O
// fluxo completo está em `ecras/FolhaContasCartoes.test.tsx`; aqui ficam os casos que o ecrã não
// vê. Só o ponto de escrita e a rede são simulados; `registarContas` corre a sério.
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import {
  excluirContaOuCartao,
  guardarDiaComAviso,
  perguntaDeApagarConta,
  registarContaComAviso,
} from "./acoesContas";
import { contaMigrada } from "./contaContasDeTeste";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { MSG_SEM_SESSAO } from "./registarLancamento";

const mockGravarPatch = jest.fn<Promise<void>, unknown[]>(async () => {});
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  exigirRede: jest.fn(async () => {}),
  gravarPatch: (...a: unknown[]) => mockGravarPatch(...a),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("firebase/database", () => ({ onValue: jest.fn(), ref: jest.fn(), update: jest.fn() }));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn(async () => true) }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(confirmarAcao).mockImplementation(async () => true);
  useCfgStore.setState({ cfg: contaMigrada(), carregado: true, erro: false });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("sem sessão", () => {
  beforeEach(() => useAuthStore.setState({ status: "deslogado", sessao: null }));

  it("registar diz-o, devolve falso e não grava", async () => {
    expect(await registarContaComAviso("Revolut", "debit")).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(mockGravarPatch).not.toHaveBeenCalled();
  });

  it("guardar um dia diz-o, devolve falso e não grava", async () => {
    expect(await guardarDiaComAviso("Nubank", "fechamento", "5")).toBe(false);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(mockGravarPatch).not.toHaveBeenCalled();
  });

  it("apagar pergunta, depois diz que não há sessão e não grava", async () => {
    await excluirContaOuCartao("Nubank");
    expect(confirmarAcao).toHaveBeenCalledWith(perguntaDeApagarConta("Nubank"));
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(mockGravarPatch).not.toHaveBeenCalled();
  });
});

describe("a conta por carregar", () => {
  it("apagar pergunta com o id e depois diz que falta sincronizar, sem gravar", async () => {
    useCfgStore.setState({ carregado: false, erro: false });
    await excluirContaOuCartao("Nubank");
    // Sem a conta não se sabe o nome: a pergunta usa o id.
    expect(confirmarAcao).toHaveBeenCalledWith(perguntaDeApagarConta("Nubank"));
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SINCRONIZAR);
    expect(mockGravarPatch).not.toHaveBeenCalled();
  });

  it("cancelar a pergunta não diz nada", async () => {
    useCfgStore.setState({ carregado: false, erro: false });
    jest.mocked(confirmarAcao).mockImplementation(async () => false);
    await excluirContaOuCartao("Nubank");
    expect(mostrarToast).not.toHaveBeenCalled();
  });
});
