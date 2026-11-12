import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { ESCALA_MAXIMA_CROMO } from "../componentes/useLetraGrande";
import CabecalhoSecao from "./CabecalhoSecao";

describe("CabecalhoSecao", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const montar = () =>
    render(
      <CabecalhoSecao titulo="Abastecimentos">
        <Text>apoio</Text>
      </CabecalhoSecao>,
    );

  it("é um título (cabeçalho) com o que mexe na secção ao lado", async () => {
    await montar();
    expect(screen.getByRole("header", { name: "Abastecimentos" })).toBeTruthy();
    expect(screen.getByText("apoio")).toBeTruthy();
    // Text do título > contentor do título e do que mexe nela.
    expect(screen.getByText("Abastecimentos").parent).toHaveStyle({
      flexDirection: "row",
      alignItems: "center",
    });
  });

  it("o título tem teto de escala: com letra enorme uma palavra comprida não se parte a meio", async () => {
    await montar();
    expect(screen.getByText("Abastecimentos").props.maxFontSizeMultiplier).toBe(
      ESCALA_MAXIMA_CROMO,
    );
  });

  it("com letra muito grande o que mexe na secção passa para baixo do título", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await montar();
    expect(screen.getByText("Abastecimentos").parent).toHaveStyle({
      flexDirection: "column",
      alignItems: "flex-start",
    });
    expect(screen.getByText("apoio")).toBeTruthy();
  });
});
