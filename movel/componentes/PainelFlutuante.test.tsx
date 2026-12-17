import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { reduzir } from "../jest.reanimated-mock";
import PainelFlutuante, { TEMPO_SAIDA_PAINEL_MS } from "./PainelFlutuante";

beforeEach(() => {
  jest.useFakeTimers();
  reduzir.valor = false;
  reduzir.molas = 0;
  reduzir.duracoes = [];
});

afterEach(() => {
  jest.useRealTimers();
});

describe("PainelFlutuante", () => {
  it("não monta nada enquanto está fechado", async () => {
    await render(
      <PainelFlutuante aberta={false} aoFechar={jest.fn()} titulo="Categoria">
        <Text>Alimentação</Text>
      </PainelFlutuante>,
    );
    expect(screen.queryByText("Alimentação")).toBeNull();
  });

  it("abre com o título e o conteúdo, e fecha ao tocar fora ou no X", async () => {
    const aoFechar = jest.fn();
    await render(
      <PainelFlutuante aberta aoFechar={aoFechar} titulo="Categoria" tituloFixo>
        <Text>Alimentação</Text>
      </PainelFlutuante>,
    );
    expect(screen.getByRole("header", { name: "Categoria" })).toBeTruthy();
    expect(screen.getByText("Alimentação")).toBeTruthy();

    await fireEvent.press(screen.getByTestId("painel-flutuante-veu"));
    expect(aoFechar).toHaveBeenCalledTimes(1);

    const botoesFechar = screen.getAllByRole("button", { name: "Fechar" });
    await fireEvent.press(botoesFechar[botoesFechar.length - 1]);
    expect(aoFechar).toHaveBeenCalledTimes(2);
  });

  it("respeita movimento reduzido (sem mola) e desmonta após a saída", async () => {
    reduzir.valor = true;
    const { rerender } = await render(
      <PainelFlutuante aberta aoFechar={jest.fn()} titulo="Ordenar por" tituloFixo>
        <Text>Mais recentes</Text>
      </PainelFlutuante>,
    );
    expect(reduzir.molas).toBe(0);

    await rerender(
      <PainelFlutuante aberta={false} aoFechar={jest.fn()} titulo="Ordenar por" tituloFixo>
        <Text>Mais recentes</Text>
      </PainelFlutuante>,
    );
    await act(async () => {
      jest.advanceTimersByTime(TEMPO_SAIDA_PAINEL_MS);
    });
    expect(screen.queryByText("Mais recentes")).toBeNull();
  });
});
