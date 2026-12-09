// O layout do grupo `(conta)`: sessão, espera pela conta e as Definições e a Caixa de saída
// empurradas por cima das abas. Fica aqui e não em `app/`, onde o expo-router trataria o ficheiro como uma rota.
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router as mockRouter } from "expo-router";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { ConfigConta } from "@partilhado/types";
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import { useSyncEstadoStore } from "../sessao/syncEstado";
import { dadosDemo } from "../dev/demo/demo";
import { useFicheiroRecebidoStore } from "./ficheiroRecebido";
import LayoutConta, { unstable_settings } from "../app/(conta)/_layout";

const mockEcras: Record<string, { options?: Record<string, unknown> }> = {};
const mockRedirect = jest.fn();
let mockPronta = true;
let mockRota = "/";
jest.mock("expo-router", () => {
  const Stack = ({ children }: { children: unknown }) => children;
  Stack.Screen = (p: { name: string; options?: Record<string, unknown> }) => {
    mockEcras[p.name] = p;
    return null;
  };
  return {
    Stack,
    Redirect: (p: unknown) => {
      mockRedirect(p);
      return null;
    },
    router: { canGoBack: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn() },
    usePathname: () => mockRota,
  };
});
const mockSync = { ligado: true, ligacaoConfirmada: true };
jest.mock("../sessao/syncEstado", () => {
  const { create } = jest.requireActual("zustand");
  return {
    useContaPronta: () => mockPronta,
    useSyncEstadoStore: create(() => mockSync),
  };
});
jest.mock("../componentes/TopoApp", () => (p: unknown) => {
  mockTopo = p as typeof mockTopo;
  return null;
});
let mockTopo: { rota: string; aoVoltar: () => void };

beforeEach(() => {
  jest.clearAllMocks();
  delete mockEcras.caixa;
  delete mockEcras.definicoes;
  delete mockEcras.conta;
  mockPronta = true;
  mockRota = "/";
  useAuthStore.setState({ status: "autenticado" });
  // Por omissão, uma conta já feita e com rede: os testes de antes não veem o cadastro.
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, cadastroConcluido: true } as ConfigConta,
    carregado: true,
    erro: false,
  });
  useSyncEstadoStore.setState({ ligado: true, ligacaoConfirmada: true });
});

const comMargens = (filho: React.ReactElement) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, left: 0, right: 0, bottom: 34 },
    }}
  >
    {filho}
  </SafeAreaProvider>
);
const ficheiroAEspera = () =>
  useFicheiroRecebidoStore.setState({
    ficheiro: { uri: "file:///docs/Inbox/a.csv", name: "a.csv", pasta: "Documents/Inbox" },
    recebidoEm: Date.now(),
  });

/** A conta lida, com a marca do cadastro (`undefined`: conta antiga, sem marca). */
const contaCom = (marca?: boolean) =>
  useCfgStore.setState({
    cfg: {
      ...CONFIG_PADRAO,
      ...(marca === undefined ? {} : { cadastroConcluido: marca }),
    } as ConfigConta,
    carregado: true,
    erro: false,
  });

describe("cadastro do perfil", () => {
  it.each([
    ["conta nova", false],
    ["conta antiga", undefined],
  ])("%s vai para o cadastro e o Importar espera", async (_n, marca) => {
    contaCom(marca);
    useFicheiroRecebidoStore.setState({
      ficheiro: { uri: "file:///docs/Inbox/a.csv", name: "a.csv", pasta: "Documents/Inbox" },
      recebidoEm: Date.now(),
    });
    await render(<LayoutConta />);
    expect(mockRedirect).toHaveBeenCalledWith({ href: "/cadastro" });
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    useFicheiroRecebidoStore.setState({ ficheiro: null });
  });

  it("feito não volta a aparecer", async () => {
    contaCom(true);
    await render(<LayoutConta />);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("com a conta por ler espera no esqueleto e o Importar não arranca", async () => {
    useCfgStore.setState({ carregado: false });
    ficheiroAEspera();
    await render(comMargens(<LayoutConta />));
    expect(screen.getByTestId("esqueleto-arranque")).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockRouter.navigate).not.toHaveBeenCalled();
    useFicheiroRecebidoStore.setState({ ficheiro: null });
  });

  it("com erro a ler a conta não abre o cadastro", async () => {
    useCfgStore.setState({ cfg: CONFIG_PADRAO, carregado: true, erro: true });
    await render(<LayoutConta />);
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("ainda sem saber se há rede, espera no esqueleto", async () => {
    contaCom(undefined);
    useSyncEstadoStore.setState({ ligado: true, ligacaoConfirmada: false });
    await render(comMargens(<LayoutConta />));
    expect(screen.getByTestId("esqueleto-arranque")).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
  });

  it("sem rede ao abrir entra na app e o cadastro fica para a próxima abertura", async () => {
    contaCom(undefined);
    useSyncEstadoStore.setState({ ligado: false, ligacaoConfirmada: false });
    ficheiroAEspera();
    await render(<LayoutConta />);
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockEcras.caixa).toBeDefined();
    expect(mockRouter.navigate).toHaveBeenCalledWith("/importar");
    // A rede volta a meio: não salta para o cadastro.
    await act(async () => useSyncEstadoStore.setState({ ligado: true, ligacaoConfirmada: true }));
    expect(mockRedirect).not.toHaveBeenCalled();
    useFicheiroRecebidoStore.setState({ ficheiro: null });
  });

  it("modo demo (sem ligação observada) não fica no esqueleto", async () => {
    useCfgStore.setState({ cfg: dadosDemo("2026-11-28").cfg, carregado: true, erro: false });
    useSyncEstadoStore.setState({ ligado: true, ligacaoConfirmada: false });
    await render(<LayoutConta />);
    expect(screen.queryByTestId("esqueleto-arranque")).toBeNull();
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockEcras.caixa).toBeDefined();
  });

  it("feito noutro aparelho enquanto estava no cadastro: sai para o Início", async () => {
    contaCom(false);
    mockRota = "/cadastro";
    await render(<LayoutConta />);
    expect(mockRedirect).not.toHaveBeenCalled();
    await act(async () => contaCom(true));
    expect(mockRedirect).toHaveBeenCalledWith({ href: "/" });
  });

  it("já no cadastro mostra a pilha, e o cadastro não tem gesto de voltar", async () => {
    contaCom(false);
    mockRota = "/cadastro";
    await render(<LayoutConta />);
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockEcras.cadastro.options?.gestureEnabled).toBe(false);
  });
});

describe("layout da conta", () => {
  it("um ficheiro recebido antes do login abre o Importar ao entrar", async () => {
    useFicheiroRecebidoStore.setState({
      ficheiro: { uri: "file:///docs/Inbox/a.csv", name: "a.csv", pasta: "Documents/Inbox" },
      recebidoEm: Date.now(),
    });
    await render(<LayoutConta />);
    expect(mockRouter.navigate).toHaveBeenCalledWith("/importar");
    useFicheiroRecebidoStore.setState({ ficheiro: null });
  });

  it("sem ficheiro à espera fica onde está", async () => {
    await render(<LayoutConta />);
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it("a caixa anima de lado, tem gesto e arranca a frio nas abas", async () => {
    await render(<LayoutConta />);
    const opcoes = mockEcras.caixa.options;
    expect(opcoes?.animation).toBe("default");
    expect(opcoes?.gestureEnabled).toBe(true);
    expect(unstable_settings.anchor).toBe("(abas)");
  });

  it("sem sessão vai para o login", async () => {
    useAuthStore.setState({ status: "deslogado" });
    await render(<LayoutConta />);
    expect(mockRedirect).toHaveBeenCalledWith({ href: "/login" });
  });

  it("espera pela conta pronta, sem mostrar a pilha nem redirecionar", async () => {
    mockPronta = false;
    useAuthStore.setState({ status: "deslogado" });
    await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 47, left: 0, right: 0, bottom: 34 },
        }}
      >
        <LayoutConta />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId("esqueleto-arranque")).toBeTruthy();
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(mockEcras.caixa).toBeUndefined();
  });

  it("«Voltar» recua com histórico e a frio vai para as Definições", async () => {
    await render(<LayoutConta />);
    const header = mockEcras.caixa.options?.header as () => unknown;
    await render(header() as never);
    jest.mocked(mockRouter.canGoBack).mockReturnValue(true);
    mockTopo.aoVoltar();
    expect(mockRouter.back).toHaveBeenCalled();
    jest.mocked(mockRouter.canGoBack).mockReturnValue(false);
    mockTopo.aoVoltar();
    expect(mockRouter.replace).toHaveBeenCalledWith("/definicoes");
  });

  it("as Definições (abrem do avatar) são empurradas como a caixa e a frio voltam ao Início", async () => {
    await render(<LayoutConta />);
    const opcoes = mockEcras.definicoes.options;
    expect(opcoes?.animation).toBe("default");
    expect(opcoes?.gestureEnabled).toBe(true);
    const header = opcoes?.header as () => unknown;
    await render(header() as never);
    expect(mockTopo.rota).toBe("definicoes");
    jest.mocked(mockRouter.canGoBack).mockReturnValue(true);
    mockTopo.aoVoltar();
    expect(mockRouter.back).toHaveBeenCalled();
    jest.mocked(mockRouter.canGoBack).mockReturnValue(false);
    mockTopo.aoVoltar();
    expect(mockRouter.replace).toHaveBeenCalledWith("/");
  });

  it("a Minha conta (abre das Definições) é empurrada como elas e «Voltar» recua ou vai às Definições", async () => {
    await render(<LayoutConta />);
    const opcoes = mockEcras.conta.options;
    expect(opcoes?.animation).toBe("default");
    expect(opcoes?.gestureEnabled).toBe(true);
    const header = opcoes?.header as () => unknown;
    await render(header() as never);
    expect(mockTopo.rota).toBe("conta");
    jest.mocked(mockRouter.canGoBack).mockReturnValue(true);
    mockTopo.aoVoltar();
    expect(mockRouter.back).toHaveBeenCalled();
    jest.mocked(mockRouter.canGoBack).mockReturnValue(false);
    mockTopo.aoVoltar();
    expect(mockRouter.replace).toHaveBeenCalledWith("/definicoes");
  });
});

describe("toque num aviso de um agendado", () => {
  beforeEach(() => {
    mockPronta = true;
    mockRota = "/";
    usePedidoLembretesStore.getState().pedir();
  });
  afterEach(() => usePedidoLembretesStore.getState().limpar());

  it("com a conta pronta entrega o pedido ao ecrã à vista, sem navegar", async () => {
    mockRota = "/definicoes";
    await render(<LayoutConta />);
    expect(usePedidoLembretesStore.getState().pedido).toEqual({ rota: "definicoes" });
    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it("no Início é a rota index", async () => {
    await render(<LayoutConta />);
    expect(usePedidoLembretesStore.getState().pedido).toEqual({ rota: "index" });
  });

  it("espera pela conta pronta", async () => {
    useCfgStore.setState({ carregado: false });
    await render(comMargens(<LayoutConta />));
    expect(usePedidoLembretesStore.getState().pedido).toEqual({ rota: null });
    await act(async () => useCfgStore.setState({ carregado: true }));
    expect(usePedidoLembretesStore.getState().pedido).toEqual({ rota: "index" });
  });
});
