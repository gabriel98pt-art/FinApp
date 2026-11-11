import { AccessibilityInfo } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useToastStore } from "@partilhado/stores/toastStore";
import Toast from "./Toast";

const movimento = jest.requireMock("react-native-reanimated").reduzir as { valor: boolean };
const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const montar = () =>
  render(
    <SafeAreaProvider initialMetrics={metricas}>
      <Toast />
    </SafeAreaProvider>,
  );

describe("Toast", () => {
  afterEach(async () => {
    movimento.valor = false;
    await act(async () => useToastStore.setState({ mensagem: "", visivel: false }));
    jest.restoreAllMocks();
  });

  it("escondido não é lido pelo leitor de ecrã", async () => {
    await montar();
    expect(screen.queryByText("Guardado")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("mostra a mensagem como alerta e anuncia-a", async () => {
    const anunciar = jest.spyOn(AccessibilityInfo, "announceForAccessibility").mockImplementation();
    await montar();
    await act(async () => useToastStore.setState({ mensagem: "Guardado", visivel: true }));
    expect(screen.getByRole("alert")).toHaveTextContent("Guardado");
    expect(anunciar).toHaveBeenCalledWith("Guardado");
  });

  it("fica por baixo do entalhe", async () => {
    await montar();
    await act(async () => useToastStore.setState({ mensagem: "Guardado", visivel: true }));
    expect(screen.getByTestId("toast")).toHaveStyle({ top: 47 + 8 });
  });

  it("não apanha toques (não tem ações)", async () => {
    await montar();
    await act(async () => useToastStore.setState({ mensagem: "Guardado", visivel: true }));
    expect(screen.getByTestId("toast").props.pointerEvents).toBe("none");
  });

  it("com movimento reduzido entra só por fade (sem mola)", async () => {
    movimento.valor = true;
    const mola = jest.requireMock("react-native-reanimated").reduzir as { molas: number };
    mola.molas = 0;
    await montar();
    await act(async () => useToastStore.setState({ mensagem: "Guardado", visivel: true }));
    expect(mola.molas).toBe(0);
  });

  it("sem movimento reduzido entra com mola", async () => {
    const mola = jest.requireMock("react-native-reanimated").reduzir as { molas: number };
    mola.molas = 0;
    await montar();
    await act(async () => useToastStore.setState({ mensagem: "Guardado", visivel: true }));
    expect(mola.molas).toBe(1);
  });
});
