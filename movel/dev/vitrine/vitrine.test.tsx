import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useTemaEscolhidoStore } from "../../temaEscolhido";
import Vitrine from "../../app/vitrine";
import { seccoes } from "./indice";

jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
jest.mock("expo-router", () => ({
  Redirect: ({ href }: { href: string }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`redirect:${href}`}</Text>;
  },
  router: { back: jest.fn() },
}));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const montar = () =>
  render(
    <SafeAreaProvider initialMetrics={metricas}>
      <Vitrine />
    </SafeAreaProvider>,
  );

describe("Vitrine", () => {
  const definir = (variante: string) => {
    jest.requireMock("expo-constants").default.expoConfig.extra = { variante };
  };
  afterEach(() => definir(""));

  it("fora de development redireciona para /", async () => {
    definir("production");
    await montar();
    expect(screen.getByText("redirect:/")).toBeTruthy();
  });

  it("em development mostra todas as secções, sem redirecionar", async () => {
    definir("development");
    await montar();
    expect(screen.queryByText("redirect:/")).toBeNull();
    for (const s of seccoes) expect(screen.getByRole("header", { name: s.titulo })).toBeTruthy();
  });

  it("o botão de tema alterna entre claro e escuro", async () => {
    definir("development");
    // Cada tema é claro ou escuro: o botão alterna entre o par do Anel.
    useTemaEscolhidoStore.setState({ tema: "anel-laranja" });
    await montar();
    await fireEvent.press(screen.getByRole("button", { name: "Tema claro" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("anel-claro");
    await fireEvent.press(screen.getByRole("button", { name: "Tema escuro" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("anel-laranja");
  });
});
