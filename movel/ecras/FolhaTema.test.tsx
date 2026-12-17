// A folha «Tema» (lotes B5 e T3): duas secções, «Claros» e «Escuros», com os 12 temas em radios, o aro
// e o visto no atual, tocar aplica o tema e a folha fica aberta, sem vibrar quando se toca no atual.
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import * as Haptics from "expo-haptics";
import { TEMAS } from "../tema";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import FolhaTema from "./definicoes/FolhaTema";

// A folha de teste, mais o tamanho que o ecrã pediu.
const mockTamanhos: Record<string, string | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const Real = jest.requireActual("./folhaDeTeste").default as React.ComponentType<object>;
  return {
    __esModule: true,
    default: (props: { titulo: string; tamanho?: string }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      return <Real {...props} />;
    },
  };
});
jest.mock("../componentes/EcraSobreposto", () => {
  const Real = jest.requireActual("./folhaDeTeste").default as React.ComponentType<object>;
  return {
    __esModule: true,
    default: (props: { titulo: string; tamanho?: string }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      return <Real {...props} />;
    },
  };
});
jest.mock("../componentes/PainelFlutuante", () => {
  const Real = jest.requireActual("./folhaDeTeste").default as React.ComponentType<object>;
  return {
    __esModule: true,
    default: (props: { titulo: string; tamanho?: string }) => {
      mockTamanhos[props.titulo] = props.tamanho;
      return <Real {...props} />;
    },
  };
});

const CLAROS = ["Anel claro", "Terracota", "Céu", "Papel e tinta", "Menta", "Lavanda"];
const ESCUROS = ["Anel laranja", "Terracota escura", "Noite azul", "Grafite", "Petróleo", "Ameixa"];
const NOMES = [...CLAROS, ...ESCUROS];

beforeEach(() => {
  jest.clearAllMocks();
  useTemaEscolhidoStore.setState({ tema: "anel-laranja" });
});

const estilo = (el: { props: { style?: unknown } }) =>
  StyleSheet.flatten(el.props.style as never) as Record<string, unknown>;

describe("FolhaTema", () => {
  it("tem as secções Claros e Escuros, com os 12 temas como radios de um só grupo, pela ordem", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    // Sem `accessible`, para os radios continuarem a ser elementos próprios do leitor de ecrã.
    expect(screen.getByLabelText("Tema").props.accessibilityRole).toBe("radiogroup");
    expect(screen.getByRole("header", { name: "Claros" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Escuros" })).toBeTruthy();
    expect(screen.getAllByRole("radio").map((r) => r.props.accessibilityLabel)).toEqual(NOMES);
  });

  it("só o tema atual está marcado, com aro e visto (nunca só a cor)", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(screen.getByRole("radio", { name: "Anel laranja" })).toBeChecked();
    for (const nome of NOMES.filter((n) => n !== "Anel laranja")) {
      expect(screen.getByRole("radio", { name: nome })).not.toBeChecked();
    }
    const aroDe = (id: string) =>
      estilo(screen.getByTestId(`mini:${id}`, { includeHiddenElements: true }));
    expect(aroDe("anel-laranja")).toMatchObject({
      borderWidth: 2,
      borderColor: TEMAS["anel-laranja"].acentoGrafico,
    });
    expect(aroDe("ceu").borderColor).toBe("transparent");
    expect(screen.getAllByTestId(/^visto:/, { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByTestId("visto:anel-laranja", { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole("radio", { name: "Petróleo" }));
    expect(screen.getByRole("radio", { name: "Petróleo" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Anel laranja" })).not.toBeChecked();
    expect(screen.getByTestId("visto:petroleo", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId("visto:anel-laranja", { includeHiddenElements: true })).toBeNull();
  });

  it("cada miniatura usa as cores do próprio tema, claro ou escuro, e não as do tema em uso", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    for (const id of ["ceu", "anel-claro", "ameixa", "grafite"] as const) {
      const mini = screen.getByTestId(`mini:${id}`, { includeHiddenElements: true });
      const numero = within(mini).getByText("12", { includeHiddenElements: true });
      expect(estilo(numero).color).toBe(TEMAS[id].verde);
    }
  });

  it("tocar aplica o tema, vibra a seleção e não fecha a folha", async () => {
    const aoFechar = jest.fn();
    await render(<FolhaTema aberta aoFechar={aoFechar} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Ameixa" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("ameixa");
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    expect(aoFechar).not.toHaveBeenCalled();
    expect(screen.getByRole("radio", { name: "Ameixa" })).toBeTruthy();
    // Do escuro para o claro: a app passa logo ao modo do novo tema.
    await fireEvent.press(screen.getByRole("radio", { name: "Menta" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("menta");
  });

  it("tocar no tema atual não muda nada nem vibra", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    await fireEvent.press(screen.getByRole("radio", { name: "Anel laranja" }));
    expect(useTemaEscolhidoStore.getState().tema).toBe("anel-laranja");
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
  });

  it("a pré-visualização fica fora do leitor de ecrã (o nome e o estado bastam)", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(screen.getAllByText("12", { includeHiddenElements: true })).toHaveLength(12);
    expect(screen.queryByText("12")).toBeNull();
  });

  it("três colunas com a letra normal e duas com letra grande, sempre numa folha que rola", async () => {
    const { unmount } = await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(mockTamanhos.Tema).toBe("grande");
    for (const r of screen.getAllByRole("radio")) {
      expect(estilo(r)).toMatchObject({ width: "31%" });
      expect(estilo(r).minHeight).toBeGreaterThanOrEqual(44);
    }
    await unmount();
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(mockTamanhos.Tema).toBe("grande");
    for (const r of screen.getAllByRole("radio")) expect(estilo(r)).toMatchObject({ width: "47%" });
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });

  it("o nome do tema atual leva o destaque de texto do tema em uso", async () => {
    await render(<FolhaTema aberta aoFechar={() => {}} />);
    expect(estilo(screen.getByText("Anel laranja")).color).toBe(
      TEMAS["anel-laranja"].destaqueTexto,
    );
    expect(estilo(screen.getByText("Céu")).color).toBe(TEMAS["anel-laranja"].texto);
  });
});
