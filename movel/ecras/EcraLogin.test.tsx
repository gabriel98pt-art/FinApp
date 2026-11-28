import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking } from "react-native";
import { cadastrar, enviarRecuperacaoSenha, entrar } from "@partilhado/services/authService";
import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { URL_PRIVACIDADE } from "../conta/ligacoes";
import { EcraLogin } from "./EcraLogin";

jest.mock("@partilhado/services/authService", () => ({
  cadastrar: jest.fn(),
  entrar: jest.fn(),
  enviarRecuperacaoSenha: jest.fn(),
  mensagemDeErroAuth: () => "E-mail ou senha incorretos.",
  SENHA_MINIMA: 8,
}));
jest.mock("@partilhado/services/cfgService", () => ({ atualizarConfig: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/services/firebase", () => ({ auth: { currentUser: { uid: "NOVO" } } }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const mockEntrar = jest.mocked(entrar);
const mockRecuperar = jest.mocked(enviarRecuperacaoSenha);
const mockCadastrar = jest.mocked(cadastrar);
const mockAtualizarConfig = jest.mocked(atualizarConfig);
/** No modo criar só há um botão Criar conta: o primário. */
const botaoCriar = () => screen.getByRole("button", { name: "Criar conta" });

async function preencherCriar(senha: string, confirmacao: string) {
  await render(<EcraLogin />);
  await fireEvent.press(screen.getByText("Criar conta"));
  await fireEvent.changeText(screen.getByLabelText("E-mail"), " novo@b.pt ");
  await fireEvent.changeText(screen.getByLabelText("Senha"), senha);
  await fireEvent.changeText(screen.getByLabelText("Confirmar senha"), confirmacao);
}
const botaoPrincipal = () => screen.getByRole("button", { name: /^(Entrar|Enviar link)$/ });
const desativado = () => botaoPrincipal().props.accessibilityState?.disabled;

describe("EcraLogin", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEntrar.mockReset();
    mockRecuperar.mockReset();
    mockCadastrar.mockReset();
    mockAtualizarConfig.mockReset();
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
        "Se esse e-mail tiver conta, enviámos um link para redefinir a senha. Abra o link, escolha a nova senha e volte aqui para entrar.",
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
    await fireEvent.press(screen.getByText("Já tenho conta"));
    expect(screen.queryByText("E-mail ou senha incorretos.")).toBeNull();
    expect(screen.getByLabelText("Senha")).toBeTruthy();
  });

  it("alterna entre entrar, criar conta e recuperar", async () => {
    await render(<EcraLogin />);
    expect(screen.queryByLabelText("Confirmar senha")).toBeNull();
    await fireEvent.press(screen.getByText("Criar conta"));
    expect(screen.getByText("Crie a sua conta")).toBeTruthy();
    expect(screen.getByLabelText("Confirmar senha")).toBeTruthy();
    expect(screen.queryByText("Esqueci a senha")).toBeNull();
    await fireEvent.press(screen.getByText("Já tenho conta"));
    expect(screen.getByText("Entre na sua conta")).toBeTruthy();
    expect(screen.queryByLabelText("Confirmar senha")).toBeNull();
  });

  it("só ao criar conta o campo Senha diz o mínimo de caracteres", async () => {
    await render(<EcraLogin />);
    expect(screen.getByLabelText("Senha").props.placeholder).toBeUndefined();
    await fireEvent.press(screen.getByText("Criar conta"));
    expect(screen.getByLabelText("Senha").props.placeholder).toBe("Pelo menos 8 caracteres");
  });

  it("criar conta recusa senha curta sem ir ao Firebase", async () => {
    await preencherCriar("1234567", "1234567");
    await fireEvent.press(botaoCriar());
    expect(await screen.findByText("A senha precisa de pelo menos 8 caracteres.")).toBeTruthy();
    expect(mockCadastrar).not.toHaveBeenCalled();
  });

  it("criar conta recusa senhas diferentes", async () => {
    await preencherCriar("segredo123", "segredo124");
    await fireEvent.press(botaoCriar());
    expect(await screen.findByText("As senhas não coincidem.")).toBeTruthy();
    expect(mockCadastrar).not.toHaveBeenCalled();
  });

  it("criar conta com sucesso desliga o Veículo só na conta nova", async () => {
    mockCadastrar.mockResolvedValue();
    mockAtualizarConfig.mockResolvedValue();
    await preencherCriar("segredo123", "segredo123");
    await fireEvent.press(botaoCriar());
    await waitFor(() =>
      expect(mockAtualizarConfig).toHaveBeenCalledWith("NOVO", { showVeiculo: false }),
    );
    expect(mockCadastrar).toHaveBeenCalledWith("novo@b.pt", "segredo123");
    expect(mockCadastrar.mock.invocationCallOrder[0]).toBeLessThan(
      mockAtualizarConfig.mock.invocationCallOrder[0],
    );
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("se as definições iniciais falham, avisa e regista, e a conta fica criada", async () => {
    mockCadastrar.mockResolvedValue();
    mockAtualizarConfig.mockRejectedValue(new Error("sem rede"));
    await preencherCriar("segredo123", "segredo123");
    await fireEvent.press(botaoCriar());
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "A conta foi criada, mas não foi possível guardar as definições iniciais.",
      ),
    );
    expect(registrarErro).toHaveBeenCalledWith("NOVO", expect.objectContaining({ url: "login" }));
    // Não aparece erro de autenticação: a conta não é desfeita.
    expect(screen.queryByText("E-mail ou senha incorretos.")).toBeNull();
  });

  it("um erro do Firebase ao criar aparece em português", async () => {
    mockCadastrar.mockRejectedValue(new Error("auth/email-already-in-use"));
    await preencherCriar("segredo123", "segredo123");
    await fireEvent.press(botaoCriar());
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeTruthy();
    expect(mockAtualizarConfig).not.toHaveBeenCalled();
  });

  it("a ligação da política de privacidade abre a página pública", async () => {
    const abrir = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await render(<EcraLogin />);
    await fireEvent.press(screen.getByText("Criar conta"));
    await fireEvent.press(screen.getByRole("link", { name: "Política de privacidade" }));
    expect(abrir).toHaveBeenCalledWith(URL_PRIVACIDADE);
    abrir.mockRestore();
  });
});
