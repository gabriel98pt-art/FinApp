import { render, renderHook, screen } from "@testing-library/react-native";
import { StyleSheet, Text } from "react-native";
import { useTema } from "../../tema";
import SecaoDefinicoes from "./SecaoDefinicoes";

function Cartao({ fundo }: { fundo?: "vidro" | "superficie2" }) {
  return (
    <SecaoDefinicoes titulo="Grupo" rodape="Uma nota por baixo." fundo={fundo}>
      <Text>Primeira</Text>
      <Text>Segunda</Text>
    </SecaoDefinicoes>
  );
}

describe("SecaoDefinicoes", () => {
  it("mostra o título, as linhas e a nota por baixo", async () => {
    await render(<Cartao />);
    expect(screen.getByRole("header", { name: "Grupo" })).toBeTruthy();
    expect(screen.getByText("Primeira")).toBeTruthy();
    expect(screen.getByText("Segunda")).toBeTruthy();
    expect(screen.getByText("Uma nota por baixo.")).toBeTruthy();
  });

  it("sem título nem nota é só o cartão", async () => {
    await render(
      <SecaoDefinicoes>
        <Text>Só uma</Text>
      </SecaoDefinicoes>,
    );
    expect(screen.queryByRole("header")).toBeNull();
    expect(screen.getByText("Só uma")).toBeTruthy();
  });

  it("o fundo «superficie2» é liso e sem sombra, para dentro de folhas", async () => {
    const { result } = await renderHook(() => useTema());
    await render(<Cartao fundo="superficie2" />);
    // O cartão é o primeiro antepassado das linhas com fundo.
    let no = screen.getByText("Primeira").parent;
    while (no && !StyleSheet.flatten(no.props.style)?.backgroundColor) no = no.parent;
    const estilo = StyleSheet.flatten(no?.props.style);
    expect(estilo.backgroundColor).toBe(result.current.superficie2);
    expect(estilo.shadowOpacity).toBeUndefined();
  });
});
