// O ecrã «Minha conta» (lote A2): o que mostra para quem entrou com senha, só pela Apple, só pelo
// Google e sem nome, e o «Sair» e a ligação «Apagar conta». O que grava (foto, nome, senha, apagar) está em
// `EcraContaEscrita.test.tsx`.
import { StyleSheet, type TextStyle, type ViewStyle } from "react-native";
import { act, fireEvent, render, screen, waitFor, renderHook } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { auth } from "@partilhado/services/firebase";
import { sair } from "@partilhado/services/authService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { sairDoGoogle } from "../conta/entrarSocial";
import { useIdiomaStore } from "../idioma/idioma";
import { useTema } from "../tema";
import EcraConta, { perguntaDeSair } from "./EcraConta";

jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: null } }));
jest.mock("@partilhado/services/authService", () => ({
  sair: jest.fn(async () => {}),
  observarSessao: jest.fn(),
  mensagemDeErroAuth: () => "Não foi possível concluir. Tente de novo.",
  SENHA_MINIMA: 8,
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../conta/entrarSocial", () => ({
  ...jest.requireActual("../conta/entrarSocial"),
  sairDoGoogle: jest.fn(async () => {}),
}));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
const mockPendentes = { n: 0 };
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: mockPendentes.n, quarentena: [] }),
}));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/EcraSobreposto", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const sessao = auth as { currentUser: unknown };
const entrouCom = (...ids: string[]) => {
  sessao.currentUser = { uid: "A", providerData: ids.map((providerId) => ({ providerId })) };
};
const comEmail = (email: string) =>
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email } });
const botao = (nome: string | RegExp) => screen.getByRole("button", { name: nome });

/** Quantas setas de navegação (`ChevronRight`) há no ecrã. */
const setas = () => JSON.stringify(screen.toJSON()).split("lucide-chevron-right").length - 1;

beforeEach(() => {
  jest.clearAllMocks();
  mockPendentes.n = 0;
  entrouCom("password");
  comEmail("ana@exemplo.pt");
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, nome: "Ana", foto: "" },
    carregado: true,
    erro: false,
  });
});
afterAll(() => {
  sessao.currentUser = null;
});

describe("EcraConta: quem entrou com e-mail e senha", () => {
  it("mostra o nome, o e-mail, o método e a senha, e nenhuma nota", async () => {
    await render(<EcraConta />);
    expect(botao("Nome, Ana")).toBeTruthy();
    expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
    expect(screen.getByText("E-mail e senha")).toBeTruthy();
    expect(botao("Senha")).toBeTruthy();
    expect(screen.queryByText(/Entrou com/)).toBeNull();
  });

  it("o título da página fica só para o leitor de ecrã", async () => {
    await render(<EcraConta />);
    expect(screen.getByRole("header", { name: "Minha conta" })).toBeTruthy();
  });

  it("o método é só de leitura; o e-mail toca-se e abre a folha «E-mail»", async () => {
    await render(<EcraConta />);
    expect(screen.queryByRole("button", { name: /^Método de entrada/ })).toBeNull();
    await fireEvent.press(botao("E-mail, ana@exemplo.pt"));
    expect(screen.getByLabelText("Folha E-mail")).toBeTruthy();
  });

  it("sem nome a linha diz «Sem nome» e continua a abrir a folha do nome", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome: "", foto: "" } });
    await render(<EcraConta />);
    await fireEvent.press(botao("Nome, Sem nome"));
    expect(screen.getByLabelText("Folha Nome")).toBeTruthy();
  });

  it("«Sair» (pílula neutra) e «Apagar conta» (ligação discreta) no fim, nenhum em vermelho", async () => {
    const { vermelho, textoSuave } = (await renderHook(() => useTema())).result.current;
    await render(<EcraConta />);
    const botoes = screen.getAllByRole("button");
    expect(botoes.at(-1)).toBe(botao("Apagar conta"));
    expect(botoes.at(-2)).toBe(botao("Sair"));
    const estilo = (t: string | RegExp) =>
      StyleSheet.flatten(screen.getByText(t).props.style) as TextStyle;
    expect(estilo("Sair").color).not.toBe(vermelho);
    expect(estilo(/^Para apagar os seus dados/).color).toBe(textoSuave);
    expect(estilo("apague a conta").textDecorationLine).toBe("underline");
  });

  it("«Sair» é o botão primário pequeno e fica centrado (não à esquerda)", async () => {
    const { botao: fundoBotao } = (await renderHook(() => useTema())).result.current;
    await render(<EcraConta />);
    const estilo = StyleSheet.flatten(botao("Sair").props.style) as ViewStyle;
    expect(estilo.alignSelf).toBe("center");
    expect(estilo.backgroundColor).toBe(fundoBotao);
    expect(estilo.minHeight).toBe(34);
  });

  it("tocar em «Apagar conta» abre a folha, e o alvo de toque tem 44 pontos", async () => {
    await render(<EcraConta />);
    const alvoToque = StyleSheet.flatten(botao("Apagar conta").props.style) as {
      minHeight: number;
    };
    expect(alvoToque.minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(botao("Apagar conta"));
    expect(screen.getByLabelText("Folha Apagar a conta")).toBeTruthy();
  });
});

describe("EcraConta: quem entrou só pela Apple ou pelo Google", () => {
  it("Apple: sem linha da senha, método «Apple» e a nota", async () => {
    entrouCom("apple.com");
    await render(<EcraConta />);
    expect(screen.queryByRole("button", { name: /^Senha/ })).toBeNull();
    expect(screen.getByText("Apple")).toBeTruthy();
    expect(
      screen.getByText("Entrou com a Apple. O e-mail e a senha são geridos na sua conta Apple."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^E-mail/ })).toBeNull();
  });

  it("Google: sem linha da senha, método «Google» e a nota", async () => {
    entrouCom("google.com");
    await render(<EcraConta />);
    expect(screen.queryByRole("button", { name: /^Senha/ })).toBeNull();
    expect(screen.getByText("Google")).toBeTruthy();
    expect(
      screen.getByText("Entrou com o Google. O e-mail e a senha são geridos na sua conta Google."),
    ).toBeTruthy();
  });

  it("Apple e Google, sem senha: uma só nota que vale para os dois", async () => {
    entrouCom("google.com", "apple.com");
    await render(<EcraConta />);
    expect(screen.getByText("Apple e Google")).toBeTruthy();
    expect(
      screen.getByText(
        "Entrou com a Apple e o Google. O e-mail e a senha são geridos nas suas contas Apple e Google.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/^Entrou com a Apple\. /)).toBeNull();
  });

  it("o e-mail privado da Apple aparece por extenso", async () => {
    entrouCom("apple.com");
    comEmail("abc123@privaterelay.appleid.com");
    await render(<EcraConta />);
    expect(screen.getByText("E-mail privado da Apple")).toBeTruthy();
    expect(screen.queryByText("abc123@privaterelay.appleid.com")).toBeNull();
  });

  it("com senha e Google: a linha da senha fica e o método junta os dois", async () => {
    entrouCom("google.com", "password");
    await render(<EcraConta />);
    expect(botao("Senha")).toBeTruthy();
    expect(screen.getByText("E-mail e Google")).toBeTruthy();
    expect(screen.queryByText(/Entrou com/)).toBeNull();
  });
});

describe("EcraConta: texto da pessoa e nomes acessíveis", () => {
  afterEach(() => act(async () => useIdiomaStore.setState({ preferencia: "automatico" })));

  it("o nome e o e-mail nunca passam pelo adaptador do PT-BR, nem no nome acessível", async () => {
    useIdiomaStore.setState({ preferencia: "pt-BR" });
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome: "Utilizador", foto: "" } });
    comEmail("utilizador@x.pt");
    await render(<EcraConta />);
    expect(botao("Nome, Utilizador")).toBeTruthy();
    expect(screen.getByText("Utilizador")).toBeTruthy();
    expect(screen.getByText("utilizador@x.pt")).toBeTruthy();
  });

  it("a linha da senha lê-se só «Senha» (os pontos são desenho)", async () => {
    await render(<EcraConta />);
    expect(botao("Senha").props.accessibilityLabel).toBe("Senha");
  });

  it("só nome, e-mail e senha levam seta: «Sair» e «Apagar conta» já não são linhas", async () => {
    await render(<EcraConta />);
    expect(setas()).toBe(3);
  });
});

describe("perguntaDeSair", () => {
  it("sem pacotes por enviar é só a pergunta", () => {
    expect(perguntaDeSair(0)).toBe("Sair da conta?");
  });
  it("com pacotes avisa quantos e que ficam guardados", () => {
    expect(perguntaDeSair(1)).toContain("1 registo por enviar");
    expect(perguntaDeSair(3)).toContain("3 registos por enviar");
    expect(perguntaDeSair(3)).toContain("Ficam guardados no telemóvel");
  });
});

describe("EcraConta: Sair", () => {
  it("pergunta primeiro e sai se confirmar, com o Google a sair antes do Firebase", async () => {
    jest.mocked(confirmarAcao).mockResolvedValue(true);
    await render(<EcraConta />);
    await fireEvent.press(botao("Sair"));
    expect(confirmarAcao).toHaveBeenCalledWith("Sair da conta?", { verbo: "Sair", perigo: false });
    await waitFor(() => expect(sair).toHaveBeenCalledTimes(1));
    // Depois do Firebase já não havia sessão para saber se a conta tem o Google.
    expect(jest.mocked(sairDoGoogle).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(sair).mock.invocationCallOrder[0],
    );
  });

  it("com pacotes por enviar a pergunta avisa, e cancelar não sai", async () => {
    mockPendentes.n = 2;
    jest.mocked(confirmarAcao).mockResolvedValue(false);
    await render(<EcraConta />);
    await fireEvent.press(botao("Sair"));
    await waitFor(() => expect(confirmarAcao).toHaveBeenCalled());
    expect(jest.mocked(confirmarAcao).mock.calls[0][0]).toContain("2 registos por enviar");
    expect(sair).not.toHaveBeenCalled();
  });

  it("uma falha ao sair vai para o aviso", async () => {
    jest.mocked(confirmarAcao).mockResolvedValue(true);
    jest.mocked(sair).mockRejectedValueOnce(new Error("rede"));
    await render(<EcraConta />);
    await fireEvent.press(botao("Sair"));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível concluir. Tente de novo."),
    );
  });
});
