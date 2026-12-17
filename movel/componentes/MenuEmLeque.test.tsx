import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Car, TrendingDown, TrendingUp } from "lucide-react-native";
import { alvo, claro, duracao, espaco } from "../tema";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import MenuEmLeque, { posicaoNoArco, type ItemLeque } from "./MenuEmLeque";

const movimento = jest.requireMock("react-native-reanimated").reduzir as {
  valor: boolean;
  molas: number;
  duracoes: (number | undefined)[];
  atrasos: number[];
};

beforeEach(() => {
  // O relógio falso vem primeiro: depois de `useRealTimers` este ambiente (jest-expo) fica sem
  // `setTimeout`, que o tema escolhido usa ao gravar.
  jest.useFakeTimers();
  // Estes testes medem as cores do Terracota claro; o tema de omissão é o Anel laranja.
  useTemaEscolhidoStore.setState({ tema: "terracota" });
  Object.assign(movimento, { valor: false, molas: 0, duracoes: [], atrasos: [] });
});
afterEach(() => jest.useRealTimers());

const avancar = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

const itens = (aoEscolher: () => void = () => {}): ItemLeque[] => [
  {
    id: "despesa",
    rotulo: "Nova despesa",
    dica: "Compra, conta ou saída de dinheiro",
    Icone: TrendingDown,
    cor: "#ef4444",
    aoEscolher,
  },
  { id: "receita", rotulo: "Nova receita", Icone: TrendingUp, cor: "#22c55e", aoEscolher },
  { id: "veiculo", rotulo: "Veículo", Icone: Car, cor: "#3b82f6", aoEscolher },
];

const propsBase = { topoDaBarra: 80, margemLateral: 19, aoFechar: () => {} } as const;

describe("posicaoNoArco", () => {
  it("três botões: o do meio no centro e mais alto, as pontas na base, a um passo de distância", () => {
    const [a, b, c] = [0, 1, 2].map((i) => posicaoNoArco(i, 3));
    expect(b.x).toBe(0);
    expect(a.x).toBe(-c.x);
    expect(c.x - b.x).toBeGreaterThanOrEqual(88 + espaco.medio);
    expect(a.y).toBe(0);
    expect(c.y).toBe(0);
    expect(b.y).toBeGreaterThan(0);
  });

  it("dois botões ficam lado a lado, simétricos, à mesma altura", () => {
    const [a, b] = [0, 1].map((i) => posicaoNoArco(i, 2));
    expect(a.x).toBe(-b.x);
    expect(b.x).toBeGreaterThan(0);
    expect(a.y).toBe(0);
    expect(b.y).toBe(0);
  });

  it("quatro botões: simétricos, os dois do meio mais altos que as pontas", () => {
    const p = [0, 1, 2, 3].map((i) => posicaoNoArco(i, 4));
    expect(p[0].x).toBe(-p[3].x);
    expect(p[1].x).toBe(-p[2].x);
    expect(p[1].y).toBe(p[2].y);
    expect(p[1].y).toBeGreaterThan(p[0].y);
    expect(p[0].y).toBe(0);
  });
});

describe("MenuEmLeque", () => {
  it("fechado, não desenha nada", async () => {
    await render(<MenuEmLeque {...propsBase} aberto={false} forma="arco" itens={itens()} />);
    expect(screen.queryByTestId("leque-arco", { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByLabelText("Nova despesa", { includeHiddenElements: true })).toBeNull();
  });

  it("aberto, cada botão tem papel, nome e dica, e o toque chama a ação", async () => {
    const aoEscolher = jest.fn();
    await render(<MenuEmLeque {...propsBase} aberto forma="arco" itens={itens(aoEscolher)} />);
    expect(screen.getAllByRole("button", { name: /Nova|Veículo/ })).toHaveLength(3);
    const despesa = screen.getByRole("button", { name: "Nova despesa" });
    expect(despesa).toHaveProp("accessibilityHint", "Compra, conta ou saída de dinheiro");
    await fireEvent.press(despesa);
    expect(aoEscolher).toHaveBeenCalledTimes(1);
  });

  it("cada botão tem pelo menos 44 de altura, no arco e na coluna", async () => {
    const { rerender } = await render(
      <MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />,
    );
    for (const b of screen.getAllByRole("button", { name: /Nova|Veículo/ })) {
      expect(StyleSheet.flatten(b.props.style).minHeight).toBeGreaterThanOrEqual(alvo);
    }
    await rerender(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={itens()} />);
    for (const b of screen.getAllByRole("button", { name: /Nova|Veículo/ })) {
      expect(StyleSheet.flatten(b.props.style).minHeight).toBeGreaterThanOrEqual(alvo);
    }
  });

  it("um toque fora dos botões (o véu, «Fechar menu» para o leitor) fecha", async () => {
    const aoFechar = jest.fn();
    await render(
      <MenuEmLeque {...propsBase} aoFechar={aoFechar} aberto forma="coluna" itens={itens()} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Fechar menu" }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("é modal para o leitor de ecrã e o gesto de escapar fecha", async () => {
    const aoFechar = jest.fn();
    await render(
      <MenuEmLeque {...propsBase} aoFechar={aoFechar} aberto forma="arco" itens={itens()} />,
    );
    const leque = screen.getByTestId("leque-arco");
    expect(leque).toHaveProp("accessibilityViewIsModal", true);
    expect(leque).toHaveProp("pointerEvents", "box-none");
    await act(async () => leque.props.onAccessibilityEscape());
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("o botão selecionado diz-se selecionado e veste o texto de destaque", async () => {
    const lista = itens().map((i, n) => (n === 0 ? { ...i, selecionado: true } : i));
    await render(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={lista} />);
    const selecionado = screen.getByRole("button", { name: "Nova despesa" });
    expect(selecionado).toHaveProp("accessibilityState", { selected: true });
    expect(StyleSheet.flatten(screen.getByText("Nova despesa").props.style).color).toBe(
      claro.destaqueTexto,
    );
    // Sem `selecionado` (o leque do «+») não há estado de seleção para anunciar.
    expect(
      screen.getByRole("button", { name: "Nova receita" }).props.accessibilityState.selected,
    ).toBeUndefined();
    expect(StyleSheet.flatten(screen.getByText("Nova receita").props.style).color).toBe(
      claro.texto,
    );
  });

  it("abre em mola, um botão de cada vez: no arco da esquerda para a direita, na coluna de baixo para cima", async () => {
    const { unmount } = await render(
      <MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />,
    );
    expect(movimento.molas).toBe(3);
    expect(movimento.atrasos).toEqual([0, 1, 2].map((n) => n * duracao.escalonarMenu));
    await unmount();
    movimento.atrasos = [];
    await render(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={itens()} />);
    // O primeiro da lista fica no cimo da pilha: é o último a entrar.
    expect(movimento.atrasos).toEqual([2, 1, 0].map((n) => n * duracao.escalonarMenu));
  });

  it("ao fechar recolhem ao contrário, saem da vista do leitor logo e da árvore depois da saída", async () => {
    const { rerender } = await render(
      <MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />,
    );
    movimento.atrasos = [];
    await rerender(<MenuEmLeque {...propsBase} aberto={false} forma="arco" itens={itens()} />);
    expect(movimento.atrasos).toEqual([2, 1, 0].map((n) => n * duracao.escalonarMenu));
    // A recolher: ainda montado, mas já sem leitor, sem modal e sem apanhar toques.
    expect(screen.queryByLabelText("Nova despesa")).toBeNull();
    const leque = screen.getByTestId("leque-arco", { includeHiddenElements: true });
    expect(leque).toHaveProp("accessibilityViewIsModal", false);
    expect(leque).toHaveProp("pointerEvents", "none");
    const saida = duracao.mola + 2 * duracao.escalonarMenu;
    await avancar(saida - 1);
    expect(screen.queryByTestId("leque-arco", { includeHiddenElements: true })).not.toBeNull();
    await avancar(1);
    expect(screen.queryByTestId("leque-arco", { includeHiddenElements: true })).toBeNull();
  });

  it("voltar a abrir a meio da saída mantém o leque e não o desmonta", async () => {
    const { rerender } = await render(
      <MenuEmLeque {...propsBase} aberto forma="coluna" itens={itens()} />,
    );
    await rerender(<MenuEmLeque {...propsBase} aberto={false} forma="coluna" itens={itens()} />);
    await avancar(100);
    await rerender(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={itens()} />);
    await avancar(duracao.mola * 2);
    expect(screen.getByLabelText("Nova despesa")).toBeTruthy();
    expect(screen.getByTestId("leque-coluna")).toHaveProp("accessibilityViewIsModal", true);
  });

  it("com movimento reduzido só aparece e desaparece em 150 ms: sem mola, sem escalonar", async () => {
    movimento.valor = true;
    const { rerender } = await render(
      <MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />,
    );
    expect(movimento.molas).toBe(0);
    expect(movimento.atrasos).toEqual([]);
    expect(movimento.duracoes).toContain(duracao.rapido);
    expect(movimento.duracoes).not.toContain(duracao.saida);
    await rerender(<MenuEmLeque {...propsBase} aberto={false} forma="arco" itens={itens()} />);
    expect(movimento.molas).toBe(0);
    await avancar(duracao.rapido);
    expect(screen.queryByTestId("leque-arco", { includeHiddenElements: true })).toBeNull();
  });
});
