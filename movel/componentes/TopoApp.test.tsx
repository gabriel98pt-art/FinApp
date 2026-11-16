import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import TopoApp from "./TopoApp";
import { useTopoStore } from "./topoEstado";

jest.mock("./CabecalhoApp", () => ({
  __esModule: true,
  default: ({ rota }: { rota: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`cabecalho:${rota}`}</Text>;
  },
}));
jest.mock("./FaixaSync", () => ({ __esModule: true, default: () => null }));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const montar = (rota = "index") =>
  render(
    <SafeAreaProvider initialMetrics={metricas}>
      <TopoApp rota={rota} aoVoltar={jest.fn()} irPara={jest.fn()} />
    </SafeAreaProvider>,
  );

beforeEach(() => {
  Platform.OS = "ios";
  jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, "addEventListener").mockReturnValue({ remove: jest.fn() } as never);
  useTopoStore.setState({ altura: 0, rolado: false });
});
afterEach(() => jest.restoreAllMocks());

describe("TopoApp", () => {
  it("em repouso é transparente: o vidro está montado mas com opacidade 0", async () => {
    await montar();
    expect(screen.getByText("cabecalho:index")).toBeTruthy();
    expect(screen.getByTestId("topo-vidro")).toHaveStyle({ opacity: 0 });
  });

  it("se o ecrã já está rolado ao montar, o vidro aparece logo (opacidade 1)", async () => {
    useTopoStore.setState({ rolado: true });
    await montar();
    expect(screen.getByTestId("topo-vidro")).toHaveStyle({ opacity: 1 });
  });

  it("depois de rolar ganha vidro", async () => {
    await montar();
    await act(async () => useTopoStore.getState().definirRolado(true));
    expect(screen.getByTestId("fundo-desfocado")).toBeTruthy();
  });

  it("depois de rolar, com transparência reduzida o fundo é sólido", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    await montar();
    await act(async () => useTopoStore.getState().definirRolado(true));
    expect(screen.queryByTestId("fundo-desfocado")).toBeNull();
    expect(screen.getByTestId("fundo-solido")).toBeTruthy();
  });
});
