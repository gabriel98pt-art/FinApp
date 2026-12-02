import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { claro, escuro } from "../tema";
import FundoVidro, { useVidroAtivo } from "./FundoVidro";
import { useTemaEscolhidoStore } from "../temaEscolhido";

let aoMudar: ((v: boolean) => void) | undefined;
const remover = jest.fn();

function pedirTransparenciaReduzida(valor: boolean) {
  jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(valor);
  jest.spyOn(AccessibilityInfo, "addEventListener").mockImplementation(((
    _evento: string,
    cb: (v: boolean) => void,
  ) => {
    aoMudar = cb;
    return { remove: remover };
  }) as never);
}

beforeEach(() => {
  aoMudar = undefined;
  remover.mockClear();
  useTemaEscolhidoStore.setState({ tema: "terracota" });
  pedirTransparenciaReduzida(false);
  Platform.OS = "ios";
});
afterEach(() => jest.restoreAllMocks());

const montar = () => render(<FundoVidro corVidro="rgba(1,2,3,0.5)" corSolida="#abcdef" />);

describe("FundoVidro", () => {
  it("no iOS, sem transparência reduzida, desfoca e põe a cor do vidro por cima", async () => {
    await montar();
    expect(screen.getByTestId("fundo-desfocado")).toBeTruthy();
    expect(screen.queryByTestId("fundo-solido")).toBeNull();
    expect(screen.getByTestId("fundo-desfocado")).toHaveProp("tint", "light");
  });

  it("o desfoque segue o tema escolhido", async () => {
    useTemaEscolhidoStore.setState({ tema: "terracota-escura" });
    await montar();
    expect(screen.getByTestId("fundo-desfocado")).toHaveProp("tint", "dark");
    expect(escuro).not.toBe(claro);
  });

  it("com cores do aplicativo o tema já não é `escuro`, mas o desfoque continua a seguir o modo", async () => {
    useTemaEscolhidoStore.setState({ tema: "terracota-escura" });
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, coresApp: { dark: { blu: "#f97316" } } },
    });
    await montar();
    expect(screen.getByTestId("fundo-desfocado")).toHaveProp("tint", "dark");
    await act(async () => useCfgStore.setState({ cfg: CONFIG_PADRAO }));
  });

  it("com transparência reduzida o fundo fica sólido e não há desfoque", async () => {
    pedirTransparenciaReduzida(true);
    await montar();
    await act(async () => {});
    expect(screen.queryByTestId("fundo-desfocado")).toBeNull();
    const solido = screen.getByTestId("fundo-solido");
    expect(StyleSheet.flatten(solido.props.style)).toMatchObject({ backgroundColor: "#abcdef" });
  });

  it("a mudança da definição, com a app aberta, troca logo entre vidro e sólido", async () => {
    await montar();
    expect(screen.getByTestId("fundo-desfocado")).toBeTruthy();
    await act(async () => aoMudar?.(true));
    expect(screen.getByTestId("fundo-solido")).toBeTruthy();
    await act(async () => aoMudar?.(false));
    expect(screen.getByTestId("fundo-desfocado")).toBeTruthy();
  });

  it("no Android é sempre sólido", async () => {
    Platform.OS = "android";
    await montar();
    expect(screen.queryByTestId("fundo-desfocado")).toBeNull();
    expect(screen.getByTestId("fundo-solido")).toBeTruthy();
  });

  it("deixa de escutar ao desmontar", async () => {
    const { unmount } = await montar();
    await unmount();
    expect(remover).toHaveBeenCalledTimes(1);
  });
});

describe("useVidroAtivo", () => {
  function Sonda() {
    return <View testID={useVidroAtivo() ? "ativo" : "inativo"} />;
  }
  it("é verdadeiro só no iOS com a transparência normal", async () => {
    await render(<Sonda />);
    expect(screen.getByTestId("ativo")).toBeTruthy();
    await act(async () => aoMudar?.(true));
    expect(screen.getByTestId("inativo")).toBeTruthy();
  });
});
