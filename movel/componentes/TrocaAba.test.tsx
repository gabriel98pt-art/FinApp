import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import TrocaAba from "./TrocaAba";

describe("TrocaAba", () => {
  const reanimated = jest.requireMock("react-native-reanimated");

  beforeEach(() => {
    reanimated.reduzir.valor = false;
    reanimated.reduzir.molas = 0;
    reanimated.reduzir.duracoes.length = 0;
  });

  it("não anima no primeiro desenho e desliza com mola ao mudar de aba", async () => {
    const { rerender } = await render(
      <TrocaAba chave="tudo" indice={0} testID="aba">
        <Text>Conteúdo 1</Text>
      </TrocaAba>,
    );
    expect(reanimated.reduzir.molas).toBe(0);
    expect(reanimated.reduzir.duracoes).toEqual([]);

    await rerender(
      <TrocaAba chave="despesas" indice={1} testID="aba">
        <Text>Conteúdo 2</Text>
      </TrocaAba>,
    );
    expect(screen.getByText("Conteúdo 2")).toBeTruthy();
    expect(reanimated.reduzir.molas).toBe(1);
    expect(reanimated.reduzir.duracoes).toEqual([200]);
  });

  it("com movimento reduzido faz apenas fade curto, sem mola", async () => {
    reanimated.reduzir.valor = true;
    const { rerender } = await render(
      <TrocaAba chave="tudo" indice={0}>
        <Text>A</Text>
      </TrocaAba>,
    );
    await rerender(
      <TrocaAba chave="fixas" indice={3}>
        <Text>B</Text>
      </TrocaAba>,
    );
    expect(reanimated.reduzir.molas).toBe(0);
    expect(reanimated.reduzir.duracoes).toEqual([150]);
  });
});
