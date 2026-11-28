import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import CartaoAnalise from "./CartaoAnalise";

describe("CartaoAnalise", () => {
  it("título, apoio à direita e conteúdo", async () => {
    await render(
      <CartaoAnalise titulo="Gasto por semana" apoio="média € 443">
        <Text>dentro</Text>
      </CartaoAnalise>,
    );
    expect(screen.getByRole("header", { name: "Gasto por semana" })).toBeTruthy();
    expect(screen.getByText("média € 443")).toBeTruthy();
    expect(screen.getByText("dentro")).toBeTruthy();
  });

  it("o apoio pode dizer outra coisa ao leitor de ecrã e não aparece sem texto", async () => {
    await render(
      <CartaoAnalise titulo="A" apoio="média ••••" apoioLido="média valor oculto">
        <Text>x</Text>
      </CartaoAnalise>,
    );
    expect(screen.getByLabelText("média valor oculto")).toBeTruthy();
    await screen.unmount();
    await render(
      <CartaoAnalise titulo="B" apoio={null}>
        <Text>x</Text>
      </CartaoAnalise>,
    );
    expect(screen.queryByText("média")).toBeNull();
  });

  it("o subtítulo aparece numa segunda linha, fora do cabeçalho", async () => {
    await render(
      <CartaoAnalise titulo="Receitas e despesas" subtitulo="últimos 6 meses">
        <Text>x</Text>
      </CartaoAnalise>,
    );
    expect(screen.getByRole("header", { name: "Receitas e despesas" })).toBeTruthy();
    expect(screen.getByText("últimos 6 meses")).toBeTruthy();
  });
});
