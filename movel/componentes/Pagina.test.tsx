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

  it("tituloVisivel=false esconde o título à vista mas deixa-o para o leitor de ecrã", async () => {
    await render(<Pagina titulo="Início" tituloVisivel={false} />);
    const titulo = screen.getByRole("header");
    expect(titulo).toHaveTextContent("Início");
    expect(titulo).toHaveStyle({ opacity: 0, width: 1, height: 1 });
  });

  it("título grande à vista, com margem lateral de 16", async () => {
    await render(<Pagina titulo="Receitas" testID="p" />);
    expect(screen.getByRole("header")).toHaveStyle({ fontSize: 34, fontWeight: "700" });
    const rolagem = screen.getByTestId("p");
    expect(rolagem.props.contentContainerStyle[0]).toMatchObject({ padding: 16, gap: 24 });
  });

  it("o título tem o teto de escala do cromo (senão parte-se a meio da palavra com a letra no máximo)", async () => {
    await render(<Pagina titulo="Receitas" />);
    expect(screen.getByRole("header")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
  });
});
