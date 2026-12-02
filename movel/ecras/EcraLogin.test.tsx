import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Linking, StyleSheet } from "react-native";
import { cadastrar, enviarRecuperacaoSenha, entrar } from "@partilhado/services/authService";
import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import * as AppleAuthentication from "expo-apple-authentication";
import {
  entrarComApple,
  entrarComGoogle,
  fornecedoresAtivos,
  type ResultadoSocial,
} from "../conta/entrarSocial";
import { URL_PRIVACIDADE } from "../conta/ligacoes";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { altura } from "../tema";
import { EcraLogin } from "./EcraLogin";
import { useTemaEscolhidoStore } from "../temaEscolhido";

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
// A lógica de entrar com a Apple e o Google tem o seu teste (`conta/entrarSocial.test.ts`).
jest.mock("../conta/entrarSocial", () => ({
  entrarComApple: jest.fn(),
  entrarComGoogle: jest.fn(),
  fornecedoresAtivos: jest.fn(() => ({ apple: true, google: true })),
}));

const mockEntrar = jest.mocked(entrar);
const mockRecuperar = jest.mocked(enviarRecuperacaoSenha);
const mockCadastrar = jest.mocked(cadastrar);
const mockAtualizarConfig = jest.mocked(atualizarConfig);
/** No modo criar só há um botão Criar conta: o primário. */
const botaoCriar = () => screen.getByRole("button", { name: "Criar conta" });

/** Abre o ecrã já no login por e-mail (o modo inicial só tem os três botões). */
async function abrirEmail() {
  await render(<EcraLogin />);
  await fireEvent.press(screen.getByText("Continuar com e-mail"));
}

async function preencherCriar(senha: string, confirmacao: string) {
  await abrirEmail();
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
    jest.mocked(fornecedoresAtivos).mockReturnValue({ apple: true, google: true });
    useTemaEscolhidoStore.setState({ tema: "anel-claro" });
  });

  it("o botão só fica ativo com e-mail e senha", async () => {
    await abrirEmail();
    expect(desativado()).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    expect(desativado()).toBe(true);
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    expect(desativado()).toBe(false);
  });

  it("entra com o e-mail sem espaços e a senha tal como escrita", async () => {
    mockEntrar.mockResolvedValue();
    await abrirEmail();
    await fireEvent.changeText(screen.getByLabelText("E-mail"), " a@b.pt ");
    await fireEvent.changeText(screen.getByLabelText("Senha"), " segredo ");
    await fireEvent.press(botaoPrincipal());
    await waitFor(() => expect(mockEntrar).toHaveBeenCalledWith("a@b.pt", " segredo "));
  });

  it("Enter na senha entra, e Enter no e-mail passa à senha", async () => {
    mockEntrar.mockResolvedValue();
    await abrirEmail();
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "segredo");
    await fireEvent(screen.getByLabelText("Senha"), "submitEditing");
    await waitFor(() => expect(mockEntrar).toHaveBeenCalledWith("a@b.pt", "segredo"));
  });

  it("mostra o carregamento enquanto entra e não deixa tocar duas vezes", async () => {
    let concluir: () => void = () => {};
    mockEntrar.mockReturnValue(new Promise<void>((r) => (concluir = r)));
    await abrirEmail();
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
    await abrirEmail();
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.changeText(screen.getByLabelText("Senha"), "x");
    await fireEvent.press(botaoPrincipal());
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeTruthy();
  });

  it("recuperar senha só pede o e-mail e dá sempre a mesma resposta", async () => {
    mockRecuperar.mockResolvedValue();
    await abrirEmail();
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
    await abrirEmail();
    await fireEvent.press(screen.getByText("Esqueci a senha"));
    await fireEvent.changeText(screen.getByLabelText("E-mail"), "a@b.pt");
    await fireEvent.press(botaoPrincipal());
    expect(await screen.findByText("E-mail ou senha incorretos.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Voltar a entrar"));
    expect(screen.queryByText("E-mail ou senha incorretos.")).toBeNull();
    expect(screen.getByLabelText("Senha")).toBeTruthy();
  });

  it("alterna entre entrar, criar conta e recuperar", async () => {
    await abrirEmail();
    expect(screen.queryByLabelText("Confirmar senha")).toBeNull();
    await fireEvent.press(screen.getByRole("link", { name: "Criar conta" }));
    expect(screen.getByText("Crie a sua conta")).toBeTruthy();
    expect(screen.getByLabelText("Confirmar senha")).toBeTruthy();
    expect(screen.queryByText("Esqueci a senha")).toBeNull();
    await fireEvent.press(screen.getByText("Já tenho conta"));
    expect(screen.getByText("Esqueci a senha")).toBeTruthy();
    expect(screen.queryByLabelText("Confirmar senha")).toBeNull();
  });

  it("só ao criar conta o campo Senha diz o mínimo de caracteres", async () => {
    await abrirEmail();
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
      expect(mockAtualizarConfig).toHaveBeenCalledWith("NOVO", {
        showVeiculo: false,
        cadastroConcluido: false,
      }),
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
    await abrirEmail();
    await fireEvent.press(screen.getByText("Criar conta"));
    await fireEvent.press(screen.getByRole("link", { name: "Política de privacidade" }));
    expect(abrir).toHaveBeenCalledWith(URL_PRIVACIDADE);
    abrir.mockRestore();
  });
});

describe("EcraLogin: modo inicial", () => {
  const apple = () => screen.getByTestId("BotaoApple");
  const botaoApple = () => apple().children[0] as unknown as { props: Record<string, unknown> };
  const google = () => screen.getByRole("button", { name: "Continuar com o Google" });
  const continuarEmail = () => screen.getByRole("button", { name: "Continuar com e-mail" });
  const opacidade = (el: { props: { style?: unknown } }) =>
    (StyleSheet.flatten(el.props.style as never) as { opacity?: number }).opacity;

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(fornecedoresAtivos).mockReturnValue({ apple: true, google: true });
    useTemaEscolhidoStore.setState({ tema: "anel-claro" });
  });
  afterEach(async () => {
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });

  it("de cima a baixo: o ícone a 96, o nome, Apple, Google, e-mail e a política; sem primário", async () => {
    await render(<EcraLogin />);
    const icone = screen.getByTestId("IconeApp", { includeHiddenElements: true });
    expect(StyleSheet.flatten(icone.props.style)).toMatchObject({
      width: altura.iconeEntrada,
      height: altura.iconeEntrada,
    });
    expect(screen.getByRole("header", { name: "Control Fin" })).toBeTruthy();
    expect(apple()).toBeTruthy();
    expect(google()).toBeTruthy();
    expect(continuarEmail()).toBeTruthy();
    expect(screen.getByRole("link", { name: "Política de privacidade" })).toBeTruthy();
    expect(screen.getByText("Ao continuar aceita a")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Entrar" })).toBeNull();
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });

  it("o botão da Apple é o oficial, Continuar, preto no claro e branco no escuro", async () => {
    await render(<EcraLogin />);
    expect(botaoApple().props).toMatchObject({
      buttonType: AppleAuthentication.AppleAuthenticationButtonType.CONTINUE,
      buttonStyle: AppleAuthentication.AppleAuthenticationButtonStyle.BLACK,
      cornerRadius: 26,
      style: { width: "100%", height: 52 },
    });
    await act(async () => useTemaEscolhidoStore.setState({ tema: "anel-laranja" }));
    expect(botaoApple().props.buttonStyle).toBe(
      AppleAuthentication.AppleAuthenticationButtonStyle.WHITE,
    );
  });

  it("sem a Apple configurada (ou no Android) não há botão da Apple; o resto fica", async () => {
    jest.mocked(fornecedoresAtivos).mockReturnValue({ apple: false, google: true });
    await render(<EcraLogin />);
    expect(screen.queryByTestId("BotaoApple")).toBeNull();
    expect(google()).toBeTruthy();
    expect(continuarEmail()).toBeTruthy();
  });

  it("sem o Google configurado não há botão do Google", async () => {
    jest.mocked(fornecedoresAtivos).mockReturnValue({ apple: false, google: false });
    await render(<EcraLogin />);
    expect(screen.queryByRole("button", { name: "Continuar com o Google" })).toBeNull();
    expect(continuarEmail()).toBeTruthy();
  });

  it("com letra muito grande o ícone passa a 56", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<EcraLogin />);
    const icone = screen.getByTestId("IconeApp", { includeHiddenElements: true });
    expect(StyleSheet.flatten(icone.props.style).width).toBe(altura.iconeEntradaPequeno);
  });

  it("a Apple entra; um erro aparece a vermelho como alerta", async () => {
    jest.mocked(entrarComApple).mockResolvedValue({
      ok: false,
      erro: "Não foi possível entrar com a Apple. Tente outra vez.",
    });
    await render(<EcraLogin />);
    await act(async () => (botaoApple().props.onPress as () => void)());
    expect(entrarComApple).toHaveBeenCalledTimes(1);
    const erro = await screen.findByText("Não foi possível entrar com a Apple. Tente outra vez.");
    expect(erro.props.accessibilityRole).toBe("alert");
  });

  it("cancelar a Apple ou o Google não mostra nada", async () => {
    jest.mocked(entrarComApple).mockResolvedValue({ ok: false, cancelado: true });
    jest.mocked(entrarComGoogle).mockResolvedValue({ ok: false, cancelado: true });
    await render(<EcraLogin />);
    await act(async () => (botaoApple().props.onPress as () => void)());
    await fireEvent.press(google());
    await waitFor(() => expect(entrarComGoogle).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("a carregar o Google, os três botões bloqueiam", async () => {
    let concluir: (r: ResultadoSocial) => void = () => {};
    jest
      .mocked(entrarComGoogle)
      .mockReturnValue(new Promise<ResultadoSocial>((r) => (concluir = r)));
    await render(<EcraLogin />);
    await fireEvent.press(google());
    expect(google().props.accessibilityState?.busy).toBe(true);
    expect(continuarEmail()).toBeDisabled();
    expect(apple().props.pointerEvents).toBe("none");
    expect(opacidade(apple())).toBe(0.5);
    await fireEvent.press(google());
    expect(entrarComGoogle).toHaveBeenCalledTimes(1);
    await act(async () => concluir({ ok: true }));
    await waitFor(() => expect(continuarEmail()).toBeEnabled());
    expect(apple().props.pointerEvents).toBe("auto");
  });

  it("um erro do Google limpa-se ao mudar de modo", async () => {
    jest.mocked(entrarComGoogle).mockResolvedValue({
      ok: false,
      erro: "Este e-mail já tem conta. Entre com e-mail e senha.",
    });
    await render(<EcraLogin />);
    await fireEvent.press(google());
    expect(
      await screen.findByText("Este e-mail já tem conta. Entre com e-mail e senha."),
    ).toBeTruthy();
    await fireEvent.press(continuarEmail());
    expect(screen.queryByText("Este e-mail já tem conta. Entre com e-mail e senha.")).toBeNull();
  });

  it("o e-mail: ícone a 56, campos, um só primário, Esqueci a senha, Criar conta e Voltar", async () => {
    await render(<EcraLogin />);
    await fireEvent.press(continuarEmail());
    const icone = screen.getByTestId("IconeApp", { includeHiddenElements: true });
    expect(StyleSheet.flatten(icone.props.style).width).toBe(altura.iconeEntradaPequeno);
    expect(screen.getByRole("header", { name: "Entre na sua conta" })).toBeTruthy();
    expect(screen.getByLabelText("E-mail")).toBeTruthy();
    expect(screen.getByLabelText("Senha")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Entrar" })).toBeTruthy();
    expect(screen.getByText("Esqueci a senha")).toBeTruthy();
    expect(screen.getByText("Ainda não tem conta?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Criar conta" })).toBeTruthy();
    expect(screen.queryByTestId("BotaoApple")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByTestId("BotaoApple")).toBeTruthy();
    expect(screen.queryByLabelText("E-mail")).toBeNull();
  });

  it("«Crie uma» no modo inicial abre o modo criar", async () => {
    await render(<EcraLogin />);
    expect(screen.getByText("Não tem conta?")).toBeTruthy();
    await fireEvent.press(screen.getByRole("link", { name: "Crie uma" }));
    expect(screen.getByText("Crie a sua conta")).toBeTruthy();
    expect(screen.getByLabelText("Confirmar senha")).toBeTruthy();
  });

  it("a política no modo inicial abre a página pública", async () => {
    const abrir = jest.spyOn(Linking, "openURL").mockResolvedValue();
    await render(<EcraLogin />);
    await fireEvent.press(screen.getByRole("link", { name: "Política de privacidade" }));
    expect(abrir).toHaveBeenCalledWith(URL_PRIVACIDADE);
    abrir.mockRestore();
  });
});
