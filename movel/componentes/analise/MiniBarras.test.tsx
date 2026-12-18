import { render, screen } from "@testing-library/react-native";
import { StyleSheet, type StyleProp, type ViewStyle } from "react-native";
import MiniBarras from "./MiniBarras";

const barras = () => {
  const raiz = screen.toJSON() as unknown as {
    children: { props: { style: StyleProp<ViewStyle> } }[];
  };
  return raiz.children.map((b) => StyleSheet.flatten(b.props.style) ?? {});
};

describe("MiniBarras", () => {
  it("o mês atual cheio, os outros esbatidos; alturas de 3 a 22", async () => {
    await render(<MiniBarras serie={[0, 50, 100]} />);
    const b = barras();
    expect(b.map((x) => x.height)).toEqual([3, 11, 22]);
    expect(b.map((x) => x.opacity)).toEqual([0.35, 0.35, 1]);
    expect(b.every((x) => x.width === 5)).toBe(true);
  });

  it("com muitos meses as barras estreitam e tudo a zero não rebenta", async () => {
    await render(<MiniBarras serie={[0, 0, 0, 0, 0, 0, 0, 0, 0]} />);
    expect(barras().every((x) => x.width === 4 && x.height === 3)).toBe(true);
  });

  it("não se lê no leitor de ecrã (o resumo está na linha onde está)", async () => {
    await render(<MiniBarras serie={[1, 2]} />);
    expect(screen.toJSON()).toMatchObject({ props: { accessibilityElementsHidden: true } });
  });
});
