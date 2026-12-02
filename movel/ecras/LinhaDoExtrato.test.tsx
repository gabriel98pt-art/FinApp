import { fireEvent, render, screen } from "@testing-library/react-native";
import { linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { escuro } from "../tema";
import LinhaDoExtrato from "./LinhaDoExtrato";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota escuro (`escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));

const base = {
  moeda: "EUR" as const,
  temContas: true,
  status: "atencao" as const,
  primeira: true,
  discreto: false,
  somenteLeitura: false,
};
const linha = linhaDe({
  id: 3,
  descricao: "Café Exemplo",
  valor: -350,
  categoriaEscolhida: "Lazer",
});

describe("LinhaDoExtrato", () => {
  it("diz descrição, data, valor, sugestão e estado, e o que falta", async () => {
    await render(<LinhaDoExtrato {...base} l={linha} aoMarcar={jest.fn()} aoAbrir={jest.fn()} />);
    expect(screen.getByText("Café Exemplo")).toBeTruthy();
    expect(screen.getByText("14/07 · Lazer")).toBeTruthy();
    expect(screen.getByText("Atenção · Falta conta")).toBeTruthy();
    expect(
      screen.getByLabelText(/^Café Exemplo, 14\/07, .*3,50.*, Lazer, Atenção, Falta conta$/),
    ).toBeTruthy();
  });

  it("a caixa tem alvo de 44 e muda a ação; o resto da linha abre a folha", async () => {
    const aoMarcar = jest.fn();
    const aoAbrir = jest.fn();
    await render(<LinhaDoExtrato {...base} l={linha} aoMarcar={aoMarcar} aoAbrir={aoAbrir} />);
    const caixa = screen.getByRole("checkbox", { name: "Importar Café Exemplo" });
    expect(caixa.props.accessibilityState.checked).toBe(true);
    const estilo = [caixa.props.style].flat(Infinity).reduce((a, s) => ({ ...a, ...s }), {});
    expect(estilo.width).toBeGreaterThanOrEqual(44);
    expect(estilo.height).toBeGreaterThanOrEqual(44);
    await fireEvent.press(caixa);
    expect(aoMarcar).toHaveBeenCalledWith(3, false);
    await fireEvent.press(screen.getByRole("button", { name: /^Café Exemplo,/ }));
    expect(aoAbrir).toHaveBeenCalledWith(3);
  });

  it("uma linha de fora fica mais apagada (cor suave do tema)", async () => {
    const { rerender } = await render(
      <LinhaDoExtrato {...base} l={linha} aoMarcar={jest.fn()} aoAbrir={jest.fn()} />,
    );
    const cor = () =>
      [screen.getByText("Café Exemplo").props.style].flat().find((s) => s?.color)?.color;
    expect(cor()).toBe(escuro.texto);
    await rerender(
      <LinhaDoExtrato
        {...base}
        l={{ ...linha, acao: "skip" }}
        aoMarcar={jest.fn()}
        aoAbrir={jest.fn()}
      />,
    );
    expect(cor()).toBe(escuro.textoSuave);
    expect(screen.getByRole("checkbox").props.accessibilityState.checked).toBe(false);
  });

  it("só de leitura (rascunho selado): sem caixa e sem toque", async () => {
    await render(
      <LinhaDoExtrato
        {...base}
        somenteLeitura
        l={linha}
        aoMarcar={jest.fn()}
        aoAbrir={jest.fn()}
      />,
    );
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByLabelText(/^Café Exemplo,/)).toBeTruthy();
  });

  it("modo discreto: o valor não se vê nem se lê", async () => {
    await render(
      <LinhaDoExtrato {...base} discreto l={linha} aoMarcar={jest.fn()} aoAbrir={jest.fn()} />,
    );
    expect(screen.getByText("••••")).toBeTruthy();
    expect(screen.queryByText(/3,50/)).toBeNull();
    expect(screen.getByLabelText(/valor oculto/)).toBeTruthy();
  });

  it("uma entrada leva «+» e sem descrição diz «Sem descrição»", async () => {
    await render(
      <LinhaDoExtrato
        {...base}
        l={linhaDe({ id: 1, descricao: "", valor: 500 })}
        aoMarcar={jest.fn()}
        aoAbrir={jest.fn()}
      />,
    );
    expect(screen.getByText("Sem descrição")).toBeTruthy();
    expect(screen.getByText(/^\+/)).toBeTruthy();
  });
});

describe("LinhaDoExtrato com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const montar = () =>
    render(<LinhaDoExtrato {...base} l={linha} aoMarcar={jest.fn()} aoAbrir={jest.fn()} />);
  // Text da descrição > contentor da descrição e do valor.
  const contentor = () => screen.getByText("Café Exemplo").parent;

  it("com letra normal a descrição e o valor ficam lado a lado, a descrição em duas linhas no máximo", async () => {
    await montar();
    expect(contentor()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    expect(screen.getByText("Café Exemplo").props.numberOfLines).toBe(2);
  });

  it("com letra muito grande o valor passa para baixo da descrição, que se lê inteira", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await montar();
    expect(contentor()).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
    expect(screen.getByText("Café Exemplo").props.numberOfLines).toBeUndefined();
  });
});
