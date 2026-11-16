import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import Pagina from "./Pagina";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";

describe("Pagina", () => {
  it("mostra o título como cabeçalho, a ação e o conteúdo", async () => {
    await render(
      <Pagina titulo="Despesas" acao={<Text>Seletor de mês</Text>}>
        <Text>Conteúdo</Text>
      </Pagina>,
    );
    expect(screen.getByRole("header")).toHaveTextContent("Despesas");
    expect(screen.getByText("Seletor de mês")).toBeTruthy();
    expect(screen.getByText("Conteúdo")).toBeTruthy();
  });

  it("por omissão o título fica escondido à vista mas deixado ao leitor de ecrã", async () => {
    await render(<Pagina titulo="Início" />);
    const titulo = screen.getByRole("header");
    expect(titulo).toHaveTextContent("Início");
    expect(titulo).toHaveStyle({ opacity: 0, width: 1, height: 1 });
  });

  it("título grande à vista, com margem lateral de 16", async () => {
    await render(<Pagina titulo="Receitas" tituloVisivel testID="p" />);
    expect(screen.getByRole("header")).toHaveStyle({ fontSize: 34, fontWeight: "700" });
    const rolagem = screen.getByTestId("p");
    expect(rolagem.props.contentContainerStyle[0]).toMatchObject({ padding: 16, gap: 24 });
  });

  it("o título tem o teto de escala do cromo (senão parte-se a meio da palavra com a letra no máximo)", async () => {
    await render(<Pagina titulo="Receitas" tituloVisivel />);
    expect(screen.getByRole("header")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
  });
});
