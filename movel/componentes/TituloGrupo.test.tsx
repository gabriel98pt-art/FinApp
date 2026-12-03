import { render, screen } from "@testing-library/react-native";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import { escuro } from "../tema";
import TituloGrupo from "./TituloGrupo";

beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));

describe("TituloGrupo", () => {
  it("é um cabeçalho com o texto suave do tema", async () => {
    await render(<TituloGrupo titulo="Cartões de crédito" />);
    expect(screen.getByRole("header", { name: "Cartões de crédito" })).toHaveStyle({
      color: escuro.textoSuave,
    });
  });
});
