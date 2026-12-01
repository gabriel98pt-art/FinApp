import { render, screen } from "@testing-library/react-native";
import { useThemeStore } from "@partilhado/stores/themeStore";
import * as FundoVidro from "./FundoVidro";
import FundoMesh from "./FundoMesh";
import { claro, escuro } from "../tema";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

afterEach(() => jest.restoreAllMocks());

describe("FundoMesh", () => {
  it("desenha o mesh", async () => {
    jest.spyOn(FundoVidro, "useReduzirTransparencia").mockReturnValue(false);
    await render(<FundoMesh />);
    expect(screen.getByTestId("fundo-mesh")).toBeTruthy();
    expect(screen.queryByTestId("fundo-liso")).toBeNull();
  });

  it("com «Reduzir transparência» fica liso, da cor do fundo", async () => {
    useThemeStore.setState({ theme: "light" });
    jest.spyOn(FundoVidro, "useReduzirTransparencia").mockReturnValue(true);
    await render(<FundoMesh />);
    expect(screen.getByTestId("fundo-liso")).toHaveStyle({ backgroundColor: claro.fundo });
    expect(screen.queryByTestId("fundo-mesh")).toBeNull();
  });

  it("o tema escuro tem as suas manchas", () => {
    expect(escuro.fundoMesh).not.toEqual(claro.fundoMesh);
  });
});
