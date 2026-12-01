// As ações de «Minha conta» que o ecrã chama (P9g). O fluxo completo (rede, galeria, gravar) já se
// prova em `ecras/EcraContaEscrita.test.tsx`; aqui ficam os casos que o ecrã não vê: sem sessão, e uma
// falha inesperada, que não se esconde.
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_SEM_SESSAO } from "./registarLancamento";
import { apagarFotoComAviso, escolherEGuardarFoto } from "./acoesConta";
import { escolherEReduzirFoto } from "./reduzirFoto";

jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("./reduzirFoto", () => ({
  ...jest.requireActual("./reduzirFoto"),
  escolherEReduzirFoto: jest.fn(),
}));
jest.mock("./registarVeiculo", () => ({ semRede: jest.fn(async () => null) }));
jest.mock("./registarConta", () => ({ apagarFoto: jest.fn(), guardarFoto: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
});

describe("acoesConta", () => {
  it("sem sessão diz-o e não abre a galeria", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await escolherEGuardarFoto();
    await apagarFotoComAviso();
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_SESSAO);
    expect(escolherEReduzirFoto).not.toHaveBeenCalled();
  });

  it("uma falha que não é nossa sobe, para o capturador de erros a registar", async () => {
    jest.mocked(escolherEReduzirFoto).mockRejectedValue(new TypeError("inesperado"));
    await expect(escolherEGuardarFoto()).rejects.toThrow("inesperado");
  });
});
