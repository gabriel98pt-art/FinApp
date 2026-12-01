import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import CabecalhoApp from "./CabecalhoApp";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";

jest.mock("./SinoNotificacoes", () => ({
  __esModule: true,
  default: () => {
    const { Text } = jest.requireActual("react-native");
    return <Text>sino</Text>;
  },
}));
jest.mock("./BotaoPerfil", () => ({
  __esModule: true,
  default: () => {
    const { Text } = jest.requireActual("react-native");
    return <Text>perfil</Text>;
  },
}));

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const montar = (rota: string, aoVoltar = jest.fn()) =>
  render(
    <SafeAreaProvider initialMetrics={metricas}>
      <CabecalhoApp rota={rota} aoVoltar={aoVoltar} irPara={jest.fn()} />
    </SafeAreaProvider>,
  );

describe("CabecalhoApp", () => {
  beforeEach(() => useMesVisivelStore.setState({ mes: "2026-07" }));

  it("nos ecrãs por mês mostra o perfil, o seletor de mês e o sino", async () => {
    await montar("receitas");
    expect(screen.getByText("perfil")).toBeTruthy();
    expect(screen.getByText("sino")).toBeTruthy();
    expect(screen.getByLabelText(/Mês exibido: julho 2026/i)).toBeTruthy();
  });

  it("trocar de mês muda o mês de todos os ecrãs (o da loja partilhada)", async () => {
    await montar("index");
    await fireEvent.press(screen.getByLabelText("Mês seguinte"));
    expect(useMesVisivelStore.getState().mes).toBe("2026-08");
  });

  it("as sub-páginas trocam o perfil por «Voltar» e não têm mês", async () => {
    const aoVoltar = jest.fn();
    await montar("definicoes", aoVoltar);
    expect(screen.queryByText("perfil")).toBeNull();
    expect(screen.queryByLabelText(/Mês exibido/)).toBeNull();
    await fireEvent.press(screen.getByLabelText("Voltar"));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
  });

  it("a Minha conta também é sub-página, sem mês", async () => {
    await montar("conta");
    expect(screen.getByLabelText("Voltar")).toBeTruthy();
    expect(screen.queryByLabelText(/Mês exibido/)).toBeNull();
  });

  it("a caixa de saída também é sub-página", async () => {
    await montar("caixa");
    expect(screen.getByLabelText("Voltar")).toBeTruthy();
  });

  it("o importar extrato também é sub-página", async () => {
    await montar("importar");
    expect(screen.getByLabelText("Voltar")).toBeTruthy();
    expect(screen.queryByLabelText(/Mês exibido/)).toBeNull();
  });

  it("o «Voltar» tem 44 de alvo", async () => {
    await montar("definicoes");
    expect(screen.getByLabelText("Voltar")).toHaveStyle({ minHeight: 44 });
  });

  it("o «Voltar» e o mês têm o teto de escala do cromo (altura fixa, ao lado do perfil e do sino)", async () => {
    await montar("definicoes");
    expect(screen.getByText("Voltar")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
    await screen.unmount();
    await montar("receitas");
    expect(screen.getByText("julho 2026")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
  });
});
