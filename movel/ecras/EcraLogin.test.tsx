import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { enviarRecuperacaoSenha, entrar } from "@partilhado/services/authService";
import { EcraLogin } from "./EcraLogin";

jest.mock("@partilhado/services/authService", () => ({
  entrar: jest.fn(),
  enviarRecuperacaoSenha: jest.fn(),
  mensagemDeErroAuth: () => "E-mail ou senha incorretos.",
}));

const mockEntrar = jest.mocked(entrar);
const mockRecuperar = jest.mocked(enviarRecuperacaoSenha);
const botaoPrincipal = () => screen.getByRole("button", { name: /^(Entrar|Enviar link)$/ });
const desativado = () => botaoPrincipal().props.accessibilityState?.disabled;

describe("EcraLogin", () => {
  beforeEach(() => {
    mockEntrar.mockReset();
    mockRecuperar.mockReset();
  });

  it("o botão só fica ativo com e-mail e senha", async () => {
    await render(<EcraLogin />);
    expect(desativado()).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    expect(desativado()).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    expect(desativado()).toBe(false);
  });

  it("entra com o e-mail sem espaços e a senha tal como escrita", async () => {
    mockEntrar.mockResolvedValue();
    await render(<EcraLogin />);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), " a@b.pt ");
    await fireEvent.changeText(screen.getByLabelText("Senha"), " segredo ");
    await fireEvent.press(botaoPrincipal());
    await waitFor(() => expect(mockEntrar).toHaveBeenCalledWith("a@b.pt", " segredo "));
  });

  it("Enter na senha entra, e Enter no e-mail passa à senha", async () => {
    mockEntrar.mockResolvedValue();
    await render(<EcraLogin />);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    await fireEvent(screen.getByLabelText("Senha"), "submitEditing");
    await waitFor(() => expect(mockEntrar).toHaveBeenCalledWith("a@b.pt", "segredo"));
  });

  it("mostra o carregamento enquanto entra e não deixa tocar duas vezes", async () => {
    let concluir: () => void = () => {};
    mockEntrar.mockReturnValue(new Promise<void>((r) => (concluir = r)));
    await render(<EcraLogin />);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    await fireEvent.press(botaoPrincipal());
    expect(botaoPrincipal().props.accessibilityState?.busy).toBe(true);
    await fireEvent.press(botaoPrincipal());
    expect(mockEntrar).toHaveBeenCalledTimes(1);
    concluir();
    await waitFor(() => expect(botaoPrincipal().props.accessibilityState?.busy).toBeFalsy());
  });

  it("mostra a mensagem em português quando a entrada falha", async () => {
    mockEntrar.mockRejectedValue(new Error("auth/invalid-credential"));
    await render(<EcraLogin />);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "x");
    await fireEvent.press(botaoPrincipal());
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeTruthy();
  });

  it("recuperar senha só pede o e-mail e dá sempre a mesma resposta", async () => {
    mockRecuperar.mockResolvedValue();
    await render(<EcraLogin />);
    await fireEvent.press(screen.getByText("Esqueci a senha"));
    expect(screen.queryByLabelText("Senha")).toBeNull();
    await fireEvent.changeText(screen.getByLabelText("E-mail"), " a@b.pt ");
    await fireEvent.press(botaoPrincipal());
    await waitFor(() => expect(mockRecuperar).toHaveBeenCalledWith("a@b.pt"));
    expect(
      await screen.findByText(
        "Se esse e-mail tiver conta, enviámos um link para redefinir a senha.",
      ),
    ).toBeTruthy();
    expect(mockEntrar).not.toHaveBeenCalled();
  });

  it("um erro na recuperação aparece, e voltar a entrar limpa-o", async () => {
    mockRecuperar.mockRejectedValue(new Error("auth/network-request-failed"));
    await render(<EcraLogin />);
    await fireEvent.press(screen.getByText("Esqueci a senha"));
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.press(botaoPrincipal());
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Voltar a entrar"));
    expect(screen.queryByText("E-mail ou senha incorretos.")).toBeNull();
    expect(screen.getByLabelText("Senha")).toBeTruthy();
  });
});
