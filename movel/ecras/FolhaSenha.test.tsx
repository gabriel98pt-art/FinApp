// Trocar a senha na app nativa (P9g). O login (`alterarSenha`) é simulado; as frases dos erros são
// as verdadeiras de `mensagemDeErroSenhaAtual`. A senha nunca pode ir parar ao toast, a `erros_app`
// nem à caixa de saída.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { FirebaseError } from "firebase/app";
import { alterarSenha } from "@partilhado/services/authService";
import { registrarErro } from "@partilhado/services/erroService";
import { gravarPatch } from "@partilhado/services/outbox";
import { mostrarToast } from "@partilhado/stores/toastStore";
import FolhaSenha from "./conta/FolhaSenha";

jest.mock("@partilhado/services/authService", () => ({
  ...jest.requireActual("@partilhado/services/authService"),
  alterarSenha: jest.fn(async () => {}),
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  exigirRede: jest.fn(),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const ATUAL = "SenhaAntiga!9";
const NOVA = "SenhaNovaSegura!7";

const atual = () => screen.getByLabelText("Senha atual");
const nova = () => screen.getByLabelText("Senha nova");
const alterar = () => screen.getByRole("button", { name: /^(Alterar senha|A alterar…)$/ });

async function preencher(a = ATUAL, n = NOVA) {
  await fireEvent.changeText(atual(), a);
  await fireEvent.changeText(nova(), n);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(alterarSenha).mockReset().mockResolvedValue(undefined);
});

describe("FolhaSenha", () => {
  it("diz o mínimo (8) e para quê serve a senha atual", async () => {
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    expect(
      screen.getByText(
        "Mínimo de 8 caracteres. Pedimos a senha atual para confirmar que é mesmo você.",
      ),
    ).toBeTruthy();
  });

  it("os campos escondem a senha e dizem ao sistema o que são (preenchimento automático)", async () => {
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    expect(atual().props).toMatchObject({
      secureTextEntry: true,
      textContentType: "password",
      autoComplete: "current-password",
      autoCapitalize: "none",
    });
    expect(nova().props).toMatchObject({
      secureTextEntry: true,
      textContentType: "newPassword",
      autoComplete: "new-password",
      autoCapitalize: "none",
    });
  });

  it("a atual vazia: «Escreva a senha atual.» e o login nem é chamado", async () => {
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await fireEvent.changeText(nova(), NOVA);
    await fireEvent.press(alterar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Escreva a senha atual."));
    expect(alterarSenha).not.toHaveBeenCalled();
  });

  it("a nova com 7 caracteres é recusada; com 8 passa", async () => {
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher(ATUAL, "1234567");
    await fireEvent.press(alterar());
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("A senha precisa de pelo menos 8 caracteres."),
    );
    expect(alterarSenha).not.toHaveBeenCalled();
    await fireEvent.changeText(nova(), "12345678");
    await fireEvent.press(alterar());
    await waitFor(() => expect(alterarSenha).toHaveBeenCalledWith(ATUAL, "12345678"));
  });

  it("senha atual errada: a frase certa, e os campos ficam para corrigir", async () => {
    jest
      .mocked(alterarSenha)
      .mockRejectedValueOnce(new FirebaseError("auth/invalid-credential", "x"));
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher();
    await fireEvent.press(alterar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("A senha atual está incorreta."));
    expect(atual().props.value).toBe(ATUAL);
  });

  it("sem ligação: a frase do login", async () => {
    jest
      .mocked(alterarSenha)
      .mockRejectedValueOnce(new FirebaseError("auth/network-request-failed", "x"));
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher();
    await fireEvent.press(alterar());
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Sem ligação. Verifique a internet e tente de novo.",
      ),
    );
  });

  it("sucesso: «Senha alterada» e os dois campos ficam vazios", async () => {
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher();
    await fireEvent.press(alterar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Senha alterada"));
    expect(atual().props.value).toBe("");
    expect(nova().props.value).toBe("");
  });

  it("dois toques seguidos chamam o login UMA vez; o botão diz «A alterar…» e fica desligado", async () => {
    let terminar: () => void = () => {};
    jest.mocked(alterarSenha).mockImplementation(() => new Promise<void>((r) => (terminar = r)));
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher();
    await fireEvent.press(alterar());
    expect(alterar()).toBeDisabled();
    expect(screen.getByText("A alterar…")).toBeTruthy();
    await fireEvent.press(alterar());
    expect(alterarSenha).toHaveBeenCalledTimes(1);
    await act(async () => terminar());
    await waitFor(() => expect(alterar()).toBeEnabled());
  });

  it("a senha nunca vai para a caixa de saída, nem para erros_app, nem para o toast", async () => {
    jest
      .mocked(alterarSenha)
      .mockRejectedValueOnce(new FirebaseError("auth/too-many-requests", `${ATUAL} ${NOVA}`));
    await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher();
    await fireEvent.press(alterar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(alterar()).toBeEnabled());
    await fireEvent.press(alterar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledTimes(2));
    const texto = JSON.stringify(jest.mocked(mostrarToast).mock.calls);
    expect(texto).not.toContain(ATUAL);
    expect(texto).not.toContain(NOVA);
    expect(registrarErro).not.toHaveBeenCalled();
    expect(gravarPatch).not.toHaveBeenCalled();
  });

  it("cada abertura recomeça com os campos vazios", async () => {
    const { rerender } = await render(<FolhaSenha aberta aoFechar={() => {}} />);
    await preencher();
    await rerender(<FolhaSenha aberta={false} aoFechar={() => {}} />);
    await rerender(<FolhaSenha aberta aoFechar={() => {}} />);
    expect(atual().props.value).toBe("");
    expect(nova().props.value).toBe("");
  });
});
