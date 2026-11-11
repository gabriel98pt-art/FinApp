import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { entrar } from "@partilhado/services/authService";
import { EcraLogin } from "./EcraLogin";

jest.mock("@partilhado/services/authService", () => ({
  entrar: jest.fn(),
  mensagemDeErroAuth: () => "E-mail ou senha incorretos.",
}));

const mockEntrar = jest.mocked(entrar);

describe("EcraLogin", () => {
  beforeEach(() => mockEntrar.mockReset());

  it("o botão só fica ativo com e-mail e senha", async () => {
    await render(<EcraLogin />);
    const botao = screen.getByRole("button");
    expect(botao.props.accessibilityState?.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    expect(screen.getByRole("button").props.accessibilityState?.disabled).toBe(false);
  });

  it("entra com o e-mail sem espaços e a senha", async () => {
    mockEntrar.mockResolvedValue();
    await render(<EcraLogin />);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), " a@b.pt ");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    await fireEvent.press(screen.getByRole("button"));
    await waitFor(() => expect(mockEntrar).toHaveBeenCalledWith("a@b.pt", "segredo"));
  });

  it("mostra a mensagem quando a entrada falha", async () => {
    mockEntrar.mockRejectedValue(new Error("auth/invalid-credential"));
    await render(<EcraLogin />);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "x");
    await fireEvent.press(screen.getByRole("button"));
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeTruthy();
  });
});
