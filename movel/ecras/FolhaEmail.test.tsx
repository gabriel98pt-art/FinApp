// Mudar o e-mail na nativa (lote A3): a folha com o `mudarEmail` simulado (a lógica e os erros do
// Firebase estão em `conta/mudarEmail.test.ts`). A senha nunca pode ir parar ao toast.
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { mudarEmail } from "../conta/mudarEmail";
import FolhaEmail, { NOTA_EMAIL } from "./conta/FolhaEmail";

jest.mock("../conta/mudarEmail", () => ({ mudarEmail: jest.fn() }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const SENHA = "SenhaAntiga!9";
const NOVO = "ana.nova@exemplo.pt";
const campoNovo = () => screen.getByLabelText("E-mail novo");
const campoSenha = () => screen.getByLabelText("Senha atual");
const enviar = () => screen.getByRole("button", { name: /^(Enviar ligação|A enviar…)$/ });

async function preencher(novo = NOVO, senha = SENHA) {
  await fireEvent.changeText(campoNovo(), novo);
  await fireEvent.changeText(campoSenha(), senha);
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(mudarEmail).mockReset().mockResolvedValue({ ok: true, email: NOVO });
});

describe("FolhaEmail", () => {
  it("mostra a nota, os dois campos certos e um só botão primário", async () => {
    await render(<FolhaEmail aberta aoFechar={() => {}} />);
    expect(screen.getByText(NOTA_EMAIL)).toBeTruthy();
    expect(campoNovo().props).toMatchObject({
      keyboardType: "email-address",
      textContentType: "emailAddress",
      autoCapitalize: "none",
    });
    expect(campoSenha().props).toMatchObject({
      secureTextEntry: true,
      textContentType: "password",
    });
    // O fechar da folha e o olho da senha não são ações da folha.
    const botoes = screen
      .getAllByRole("button")
      .filter((b) => !/^(Fechar|Mostrar senha)/.test(b.props.accessibilityLabel ?? ""));
    expect(botoes).toEqual([enviar()]);
  });

  it("sucesso: envia, fecha e avisa onde foi a ligação", async () => {
    const aoFechar = jest.fn();
    await render(<FolhaEmail aberta aoFechar={aoFechar} />);
    await preencher();
    await fireEvent.press(enviar());
    await waitFor(() => expect(mudarEmail).toHaveBeenCalledWith(SENHA, NOVO));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledWith(
      "Ligação enviada para o endereço novo. Abra-a para confirmar a mudança. Veja também o spam.",
    );
    expect(JSON.stringify(jest.mocked(mostrarToast).mock.calls)).not.toContain(NOVO);
  });

  it("erro: a frase vai para o aviso, a folha fica aberta e os campos ficam para corrigir", async () => {
    jest.mocked(mudarEmail).mockResolvedValue({ ok: false, erro: "Este e-mail já tem conta." });
    const aoFechar = jest.fn();
    await render(<FolhaEmail aberta aoFechar={aoFechar} />);
    await preencher();
    await fireEvent.press(enviar());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Este e-mail já tem conta."));
    expect(aoFechar).not.toHaveBeenCalled();
    expect(campoNovo().props.value).toBe(NOVO);
    expect(JSON.stringify(jest.mocked(mostrarToast).mock.calls)).not.toContain(SENHA);
  });

  it("dois toques seguidos enviam UMA vez; o botão diz «A enviar…» e fica desligado", async () => {
    let terminar: () => void = () => {};
    jest.mocked(mudarEmail).mockImplementation(
      () =>
        new Promise((r) => {
          terminar = () => r({ ok: true, email: NOVO });
        }),
    );
    await render(<FolhaEmail aberta aoFechar={() => {}} />);
    await preencher();
    await fireEvent.press(enviar());
    expect(enviar()).toBeDisabled();
    expect(screen.getByText("A enviar…")).toBeTruthy();
    await fireEvent.press(enviar());
    expect(mudarEmail).toHaveBeenCalledTimes(1);
    await act(async () => terminar());
  });

  it("cada abertura recomeça com os campos vazios", async () => {
    const { rerender } = await render(<FolhaEmail aberta aoFechar={() => {}} />);
    await preencher();
    await rerender(<FolhaEmail aberta={false} aoFechar={() => {}} />);
    await rerender(<FolhaEmail aberta aoFechar={() => {}} />);
    expect(campoNovo().props.value).toBe("");
    expect(campoSenha().props.value).toBe("");
  });
});
