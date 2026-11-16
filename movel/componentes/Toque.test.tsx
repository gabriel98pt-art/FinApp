import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { duracao } from "../tema";
import Toque from "./Toque";

const mock = jest.requireMock("react-native-reanimated").reduzir as {
  valor: boolean;
  duracoes: (number | undefined)[];
};
const juntar = (id: string) =>
  Object.assign({}, ...[screen.getByTestId(id).props.style].flat(3)) as Record<string, unknown>;

describe("Toque", () => {
  afterEach(() => {
    mock.valor = false;
    mock.duracoes.length = 0;
  });

  it("encolher: escala 0,97 enquanto se prime, com passagem de 150 ms", async () => {
    await render(
      <Toque resposta="encolher" testID="t">
        <Text>A</Text>
      </Toque>,
    );
    expect(juntar("t").transform).toEqual([{ scale: 1 }]);
    await act(async () => fireEvent(screen.getByTestId("t"), "pressIn"));
    expect(juntar("t").transform).toEqual([{ scale: 0.97 }]);
    expect(mock.duracoes).toContain(duracao.rapido);
    await act(async () => fireEvent(screen.getByTestId("t"), "pressOut"));
    expect(juntar("t").transform).toEqual([{ scale: 1 }]);
  });

  it("fundo: mostra o fundo ao premir e não mexe na escala", async () => {
    await render(
      <Toque resposta="fundo" testID="t" style={{ borderRadius: 9 }}>
        <Text>A</Text>
      </Toque>,
    );
    expect(juntar("t").transform).toBeUndefined();
    const fundo = () =>
      Object.assign({}, ...[screen.getByTestId("toque-fundo").props.style].flat(3));
    expect(fundo().opacity).toBe(0);
    expect(fundo().borderRadius).toBe(9);
    await act(async () => fireEvent(screen.getByTestId("t"), "pressIn"));
    expect(fundo().opacity).toBe(1);
  });

  it("movimento reduzido: sem escala, só opacidade", async () => {
    mock.valor = true;
    await render(
      <Toque resposta="encolher" testID="t">
        <Text>A</Text>
      </Toque>,
    );
    await act(async () => fireEvent(screen.getByTestId("t"), "pressIn"));
    const e = juntar("t");
    expect(e.transform).toBeUndefined();
    expect(e.opacity).toBeCloseTo(0.7);
  });

  it("aceita estilo em função, repassa acessibilidade e dispara onPress", async () => {
    const aoTocar = jest.fn();
    await render(
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel="Abrir"
        accessibilityState={{ selected: true }}
        hitSlop={5}
        onPress={aoTocar}
        style={({ pressed }) => ({ minHeight: 44, opacity: pressed ? 0.9 : 1 })}
      >
        <Text>A</Text>
      </Toque>,
    );
    const b = screen.getByRole("button", { name: "Abrir" });
    expect(b.props.accessibilityState).toMatchObject({ selected: true });
    await fireEvent.press(b);
    expect(aoTocar).toHaveBeenCalledTimes(1);
  });

  it("desativado: não dispara", async () => {
    const aoTocar = jest.fn();
    await render(
      <Toque resposta="encolher" disabled onPress={aoTocar} accessibilityLabel="X">
        <Text>A</Text>
      </Toque>,
    );
    await fireEvent.press(screen.getByLabelText("X"));
    expect(aoTocar).not.toHaveBeenCalled();
  });
});
