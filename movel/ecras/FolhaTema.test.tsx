// A folha «Tema» (lote B5): 6 linhas `radio`, o visto no atual, tocar aplica o tema e a folha fica
// aberta, sem vibrar quando se toca no atual.
import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import FolhaTema from "./definicoes/FolhaTema";

jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const NOMES = ["Anel laranja", "Terracota", "Noite azul", "Papel e tinta", "Petróleo", "Ameixa"];

beforeEach(() => {
  jest.clearAllMocks();
  useTemaEscolhidoStore.setState({ tema: "anel-laranja" });
});

describe("FolhaTema", () => {
  it("mostra os 6 temas como opções de um grupo, pela ordem", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    // Sem `accessible`, para os radios continuarem a ser elementos próprios do leitor de ecrã.
    expect(screen.getByLabelText("Tema").props.accessibilityRole).toBe("radiogroup");
    expect(screen.getAllByRole("radio").map((r) => r.props.accessibilityLabel)).toEqual(NOMES);
  });

  it("só o tema atual está marcado e leva o visto", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(screen.getByRole("radio", { name: "Anel laranja" })).toBeChecked();
    for (const nome of NOMES.slice(1)) {
      expect(screen.getByRole("radio", { name: nome })).not.toBeChecked();
    }
    await fireEvent.press(screen.getByRole("radio", { name: "Petróleo" }));
    expect(screen.getByRole("radio", { name: "Petróleo" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Anel laranja" })).not.toBeChecked();
  });

  it("tocar aplica o tema, vibra a seleção e não fecha a folha", async () => {
    const aoFechar = jest.fn();
    await render(<FolhaTema aberta aoFechar={aoFechar} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Ameixa" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("ameixa");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: "Ameixa" })).toBeTruthy();
  });

  it("tocar no tema atual não muda nada nem vibra", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Anel laranja" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("anel-laranja");
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it("a pré-visualização fica fora do leitor de ecrã (o nome e o estado bastam)", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(screen.getAllByText("12", { includeHiddenElements: true })).toHaveLength(6);
    expect(screen.queryByText("12")).toBeNull();
  });
});
