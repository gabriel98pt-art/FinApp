import { render } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import BarraCresce from "./BarraCresce";

const reanimated = jest.requireMock("react-native-reanimated");

describe("BarraCresce", () => {
  beforeEach(() => {
    reanimated.reduzir.valor = false;
    reanimated.reduzir.duracoes = [];
  });

  it("cresce até ao valor com a duração de entrada grande e acaba na largura certa", async () => {
    const { getByTestId } = await render(<BarraCresce testID="b" pct={40} style={{ height: 8 }} />);
    expect(StyleSheet.flatten(getByTestId("b").props.style).width).toBe("40%");
    expect(reanimated.reduzir.duracoes).toEqual([500]);
  });

  it("com movimento reduzido fica no valor final sem animar", async () => {
    reanimated.reduzir.valor = true;
    const { getByTestId } = await render(<BarraCresce testID="b" pct={70} style={{ height: 8 }} />);
    expect(StyleSheet.flatten(getByTestId("b").props.style).width).toBe("70%");
    expect(reanimated.reduzir.duracoes).toEqual([]);
  });

  it("só anima de novo quando o valor muda, não a cada re-render", async () => {
    const { rerender, getByTestId } = await render(<BarraCresce testID="b" pct={40} style={{}} />);
    await rerender(<BarraCresce testID="b" pct={40} style={{}} />);
    expect(reanimated.reduzir.duracoes).toHaveLength(1);
    await rerender(<BarraCresce testID="b" pct={60} style={{}} />);
    expect(reanimated.reduzir.duracoes).toHaveLength(2);
    expect(StyleSheet.flatten(getByTestId("b").props.style).width).toBe("60%");
  });
});
