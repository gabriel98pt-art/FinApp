import { render, screen } from "@testing-library/react-native";
import { escuro } from "../tema";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import LinhaDetalhe from "./LinhaDetalhe";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota escuro (`escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));

describe("LinhaDetalhe", () => {
  it("é uma só frase para o leitor de ecrã: rótulo e valor", async () => {
    await render(<LinhaDetalhe rotulo="Por mês" valor="100,00 €" />);
    expect(screen.getByLabelText("Por mês: 100,00 €")).toBeTruthy();
    expect(screen.getByText("Por mês")).toBeTruthy();
    expect(screen.getByText("100,00 €")).toBeTruthy();
  });

  it("um valor escondido pelo modo discreto diz «valor oculto»", async () => {
    await render(<LinhaDetalhe rotulo="Falta pagar" valor="••••" />);
    expect(screen.getByLabelText("Falta pagar: valor oculto")).toBeTruthy();
  });

  it("a primeira não leva fio; as outras sim; a cor do valor é a pedida", async () => {
    await render(
      <>
        <LinhaDetalhe rotulo="A" valor="1" primeira />
        <LinhaDetalhe rotulo="B" valor="2" cor="#123456" />
      </>,
    );
    expect(screen.getByLabelText("A: 1")).toHaveStyle({ borderTopWidth: 0 });
    expect(screen.getByLabelText("B: 2")).toHaveStyle({ borderTopWidth: 1 });
    expect(screen.getByText("2")).toHaveStyle({ color: "#123456" });
    expect(screen.getByText("1")).toHaveStyle({ color: escuro.texto });
  });

  it("cumpre o alvo de toque de 44", async () => {
    await render(<LinhaDetalhe rotulo="A" valor="1" />);
    expect(screen.getByLabelText("A: 1")).toHaveStyle({ minHeight: 44 });
  });
});

describe("LinhaDetalhe com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  it("com letra normal o valor fica à direita do rótulo", async () => {
    await render(<LinhaDetalhe rotulo="Falta pagar" valor="€ 1,00" />);
    expect(screen.getByLabelText("Falta pagar: € 1,00")).toHaveStyle({ flexDirection: "row" });
    expect(screen.getByText("€ 1,00")).toHaveStyle({ textAlign: "right" });
  });

  it("com letra muito grande o valor passa para baixo do rótulo, com o texto todo", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<LinhaDetalhe rotulo="Falta pagar" valor="€ 1,00" />);
    expect(screen.getByLabelText("Falta pagar: € 1,00")).toHaveStyle({
      flexDirection: "column",
      alignItems: "flex-start",
    });
    expect(screen.getByText("€ 1,00")).toHaveStyle({ textAlign: "left" });
    expect(screen.getByText("Falta pagar")).toBeTruthy();
  });
});
