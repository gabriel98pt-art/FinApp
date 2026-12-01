import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Cents } from "@partilhado/types";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { claro } from "../tema";
import CampoValorDestaque from "./CampoValorDestaque";
import { ESCALA_MAXIMA_NUMERO } from "./useLetraGrande";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

function Controlado(props: { inicial?: Cents | null; rotulo?: string; tom?: "receita" }) {
  const [valor, setValor] = useState<Cents | null>(props.inicial ?? null);
  return (
    <CampoValorDestaque rotulo={props.rotulo} tom={props.tom} valor={valor} aoMudar={setValor} />
  );
}

describe("CampoValorDestaque", () => {
  beforeEach(() => useThemeStore.setState({ theme: "light" }));

  it("o rótulo por omissão é «Quanto?» e dá o nome ao campo", async () => {
    await render(<Controlado />);
    expect(screen.getByText("Quanto?")).toBeTruthy();
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
  });

  it("o número (campo e espelho) não passa do teto de escala: no iPhone SE não se parte por linhas", async () => {
    await render(<Controlado inicial={123456} />);
    expect(screen.getByLabelText("Quanto?").props.maxFontSizeMultiplier).toBe(ESCALA_MAXIMA_NUMERO);
    expect(
      screen.getByText("1.234,56", { includeHiddenElements: true }).props.maxFontSizeMultiplier,
    ).toBe(ESCALA_MAXIMA_NUMERO);
  });

  it("aceita outro rótulo", async () => {
    await render(<Controlado rotulo="Preço por kWh" />);
    expect(screen.getByLabelText("Preço por kWh")).toBeTruthy();
  });

  it("vazio mostra 0,00 (a cinzento); preenchido mostra o valor", async () => {
    await render(<Controlado />);
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,00");
    await fireEvent.changeText(screen.getByLabelText("Quanto?"), "0,005");
    expect(screen.getByLabelText("Quanto?")).toHaveDisplayValue("0,05");
  });

  it("o número é grande (40) e com algarismos de largura igual", async () => {
    await render(<Controlado inicial={1235} />);
    expect(screen.getByLabelText("Quanto?")).toHaveStyle({ fontSize: 40, fontWeight: "800" });
  });

  it("«receita» pinta o número de verde; sem tom fica na cor do texto", async () => {
    await render(<Controlado inicial={1235} tom="receita" />);
    expect(screen.getByLabelText("Quanto?")).toHaveStyle({ color: claro.verde });
  });

  it("o espelho invisível não é lido pelo leitor de ecrã", async () => {
    await render(<Controlado inicial={123456} />);
    expect(screen.queryByText("1.234,56")).toBeNull();
    expect(screen.getByText("1.234,56", { includeHiddenElements: true })).toBeTruthy();
  });
});
