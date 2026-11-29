// O layout do grupo `(conta)`: sessão, espera pela conta e as Definições e a Caixa de saída
// empurradas por cima das abas. Fica aqui e não em `app/`, onde o expo-router trataria o ficheiro como uma rota.
import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { router as mockRouter } from "expo-router";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useFicheiroRecebidoStore } from "./ficheiroRecebido";
import LayoutConta, { unstable_settings } from "../app/(conta)/_layout";

const mockEcras: Record<string, { options?: Record<string, unknown> }> = {};
const mockRedirect = jest.fn();
let mockPronta = true;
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
  };
});
jest.mock("../sessao/syncEstado", () => ({ useContaPronta: () => mockPronta }));
jest.mock("../componentes/TopoApp", () => (p: unknown) => {
  mockTopo = p as typeof mockTopo;
  return null;
});
let mockTopo: { rota: string; aoVoltar: () => void };

beforeEach(() => {
  jest.clearAllMocks();
  delete mockEcras.caixa;
  delete mockEcras.definicoes;
  mockPronta = true;
  useAuthStore.setState({ status: "autenticado" });
});

describe("layout da conta", () => {
  it("um ficheiro recebido antes do login abre o Importar ao entrar", async () => {
    useFicheiroRecebidoStore.setState({
      ficheiro: { uri: "file:///docs/Inbox/a.csv", name: "a.csv" },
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
});
