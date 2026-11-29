import { fireEvent, render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { irPara } from "../navegacao/irPara";
import { abrirApagarConta, abrirMinhaConta } from "../componentes/BotaoPerfil";
import { URL_PRIVACIDADE, URL_SUPORTE } from "../conta/ligacoes";
import EcraDefinicoes, { resumoDaCaixa, versaoDaApp } from "./EcraDefinicoes";

const mockCaixa = { pendentes: 0, quarentena: [] as unknown[] };
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", ...mockCaixa }),
}));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
jest.mock("../componentes/BotaoPerfil", () => ({
  abrirMinhaConta: jest.fn(),
  abrirApagarConta: jest.fn(),
}));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
const variante = (v: string) => {
  jest.requireMock("expo-constants").default.expoConfig.extra = { variante: v };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockCaixa.pendentes = 0;
  mockCaixa.quarentena = [];
  variante("production");
});

describe("resumoDaCaixa", () => {
  it("diz o estado da caixa em poucas palavras", () => {
    expect(resumoDaCaixa(0, 0)).toBe("Tudo enviado");
    expect(resumoDaCaixa(1, 0)).toBe("1 por enviar");
    expect(resumoDaCaixa(4, 0)).toBe("4 por enviar");
    expect(resumoDaCaixa(0, 1)).toBe("1 recusado");
    expect(resumoDaCaixa(2, 3)).toBe("2 por enviar · 3 recusados");
  });
});

describe("versaoDaApp", () => {
  it("junta a versão e a compilação do sistema", () => {
    const config = {
      name: "FinApp",
      slug: "finapp",
      version: "1.0.0",
      ios: { buildNumber: "2" },
      android: { versionCode: 5 },
    };
    expect(versaoDaApp(config, "ios")).toBe("1.0.0 (2)");
    expect(versaoDaApp(config, "android")).toBe("1.0.0 (5)");
    expect(versaoDaApp({ name: "FinApp", slug: "finapp", version: "1.0.0" }, "ios")).toBe("1.0.0");
    expect(versaoDaApp(null, "ios")).toBe("");
  });
});

describe("EcraDefinicoes", () => {
  it("mostra a versão por baixo de Ajuda e suporte, só de leitura", async () => {
    const constantes = jest.requireMock("expo-constants").default;
    constantes.expoConfig = {
      ...constantes.expoConfig,
      version: "1.0.0",
      ios: { buildNumber: "2" },
    };
    try {
      await render(<EcraDefinicoes />);
      const textos = screen.getAllByText(/^(Ajuda e suporte|Versão|1\.0\.0 \(2\))$/);
      expect(textos.map((t) => t.props.children)).toEqual([
        "Ajuda e suporte",
        "Versão",
        "1.0.0 (2)",
      ]);
      expect(screen.queryByRole("button", { name: /Versão/ })).toBeNull();
    } finally {
      constantes.expoConfig = { extra: {} };
    }
  });

  it("tem a porta da Caixa de saída, também fora do modo de desenvolvimento", async () => {
    mockCaixa.pendentes = 2;
    await render(<EcraDefinicoes />);
    const linha = screen.getByLabelText("Caixa de saída, 2 por enviar");
    await fireEvent.press(linha);
    expect(irPara).toHaveBeenCalledWith("caixa");
  });

  it("o que o servidor recusou também se vê aqui", async () => {
    mockCaixa.quarentena = [{}];
    await render(<EcraDefinicoes />);
    expect(screen.getByLabelText("Caixa de saída, 1 recusado")).toBeTruthy();
  });

  it("em produção não mostra as ferramentas de desenvolvimento", async () => {
    await render(<EcraDefinicoes />);
    expect(screen.queryByText("Ecrã de prova")).toBeNull();
    expect(screen.queryByText("Vitrine dos componentes")).toBeNull();
  });

  it("em desenvolvimento mostra o ecrã de prova e a vitrine", async () => {
    variante("development");
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByText("Ecrã de prova"));
    expect(irPara).toHaveBeenCalledWith("prova");
    await fireEvent.press(screen.getByText("Vitrine dos componentes"));
    expect(irPara).toHaveBeenCalledWith("vitrine");
  });

  it("a linha da caixa tem pelo menos 44 de altura", async () => {
    await render(<EcraDefinicoes />);
    expect(screen.getByLabelText(/^Caixa de saída/)).toHaveStyle({ minHeight: 56 });
  });
});

describe("EcraDefinicoes: Idioma", () => {
  it("escolhe-se entre Automático, Português (Portugal) e Português (Brasil) e a app muda na hora", async () => {
    const { useIdiomaStore } = jest.requireActual("../idioma/idioma");
    useIdiomaStore.setState({ preferencia: "pt-PT" });
    await render(<EcraDefinicoes />);
    expect(screen.getByLabelText("Caixa de saída, Tudo enviado")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Idioma, Português (Portugal)"));
    expect(screen.getByLabelText("Automático")).toBeTruthy();
    expect(screen.getByLabelText("Português (Portugal)")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Português (Brasil)"));
    expect(useIdiomaStore.getState().preferencia).toBe("pt-BR");
    expect(screen.getByLabelText("Idioma, Português (Brasil)")).toBeTruthy();
    useIdiomaStore.setState({ preferencia: "automatico" });
  });
});

describe("EcraDefinicoes: Política de privacidade", () => {
  it("abre a página pública da política", async () => {
    const { Linking } = jest.requireActual("react-native");
    const abrir = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByLabelText("Política de privacidade"));
    expect(abrir).toHaveBeenCalledWith(URL_PRIVACIDADE);
    abrir.mockRestore();
  });

  it("Ajuda e suporte abre a página de suporte", async () => {
    const { Linking } = jest.requireActual("react-native");
    const abrir = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByLabelText(/^Ajuda e suporte,/));
    expect(abrir).toHaveBeenCalledWith(URL_SUPORTE);
    abrir.mockRestore();
  });

  it("o cartão da conta e Apagar a conta abrem as folhas da conta", async () => {
    await render(<EcraDefinicoes />);
    await fireEvent.press(screen.getByLabelText(/^Minha conta/));
    expect(abrirMinhaConta).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByLabelText("Apagar a conta"));
    expect(abrirApagarConta).toHaveBeenCalledTimes(1);
  });

  it("o cartão da conta mostra o nome e o e-mail e lê-se como um só botão", async () => {
    useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome: "Ana" } });
    try {
      await render(<EcraDefinicoes />);
      expect(screen.getByText("Ana")).toBeTruthy();
      expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
      expect(screen.getByRole("button", { name: "Minha conta, Ana, ana@exemplo.pt" })).toBeTruthy();
    } finally {
      useAuthStore.setState({ status: "deslogado", sessao: null });
      useCfgStore.setState({ cfg: CONFIG_PADRAO });
    }
  });
});
