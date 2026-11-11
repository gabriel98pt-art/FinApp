import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { EsqueletoBloco, EsqueletoLista, EsqueletoRegiao } from "./Esqueleto";

const movimento = jest.requireMock("react-native-reanimated").reduzir as {
  valor: boolean;
  repeticoes: number;
};

describe("Esqueleto", () => {
  afterEach(() => {
    movimento.valor = false;
    movimento.repeticoes = 0;
  });

  it("a região diz uma só vez «A carregar …» e está ocupada", async () => {
    await render(
      <EsqueletoRegiao rotulo="lançamentos">
        <Text>filho</Text>
      </EsqueletoRegiao>,
    );
    const regiao = screen.getByLabelText("A carregar lançamentos…");
    expect(regiao).toBeBusy();
  });

  it("os blocos ficam escondidos do leitor de ecrã", async () => {
    await render(<EsqueletoBloco largura={80} altura={12} testID="b" />);
    expect(screen.queryByTestId("b")).toBeNull();
    const bloco = screen.getByTestId("b", { includeHiddenElements: true });
    expect(bloco).toHaveStyle({ width: 80, height: 12 });
  });

  it("a lista tem o número de linhas pedido (54 de altura, como as reais)", async () => {
    await render(<EsqueletoLista linhas={3} />);
    const linhas = screen.getAllByTestId("esqueleto-linha");
    expect(linhas).toHaveLength(3);
    expect(linhas[0]).toHaveStyle({ minHeight: 54 });
  });

  it("pulsa devagar; com movimento reduzido não pulsa", async () => {
    await render(<EsqueletoBloco />);
    expect(movimento.repeticoes).toBe(1);
    movimento.repeticoes = 0;
    movimento.valor = true;
    await render(<EsqueletoBloco />);
    expect(movimento.repeticoes).toBe(0);
  });
});
