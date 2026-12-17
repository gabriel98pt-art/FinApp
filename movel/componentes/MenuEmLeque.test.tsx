import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, StyleSheet } from "react-native";
import { Car, TrendingDown, TrendingUp } from "lucide-react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { corDaCategoriaVisual, razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { alvo, claro, duracao, escuro, espaco, opacidadeSombraCor } from "../tema";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import MenuEmLeque, {
  DIAMETRO_BOLHA_ARCO,
  fundoDaBolha,
  LARGURA_ARCO,
  posicaoNoArco,
  type ItemLeque,
} from "./MenuEmLeque";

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
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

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
    expect(c.x - b.x).toBe(LARGURA_ARCO + espaco.medio);
    expect(a.y).toBe(0);
    expect(c.y).toBe(0);
    expect(b.y).toBeGreaterThan(0);
  });

  it("três bolhas e os nomes não se sobrepõem num ecrã de 375 e ficam dentro da margem", () => {
    const [a, b, c] = [0, 1, 2].map((i) => posicaoNoArco(i, 3));
    const passo = LARGURA_ARCO + espaco.medio;
    // As bolhas (círculos) não se tocam, nem as do meio e das pontas, que estão a alturas diferentes.
    for (const [p, q] of [
      [a, b],
      [b, c],
      [a, c],
    ]) {
      expect(Math.hypot(q.x - p.x, q.y - p.y)).toBeGreaterThanOrEqual(
        DIAMETRO_BOLHA_ARCO + espaco.medio,
      );
    }
    // O nome do meio (no máximo `passo` de largura) deixa uma folga até à bolha da ponta.
    expect(b.x - a.x - DIAMETRO_BOLHA_ARCO / 2 - passo / 2).toBeGreaterThanOrEqual(espaco.medio);
    // Com os nomes mais largos possíveis, as pontas ficam dentro do ecrã com a margem da página.
    expect(375 / 2 + a.x - passo / 2).toBeGreaterThanOrEqual(espaco.margem);
    expect(375 / 2 + c.x + passo / 2).toBeLessThanOrEqual(375 - espaco.margem);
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

  it("na coluna a página aberta é uma cápsula de destaque com visto; as outras são de vidro", async () => {
    const lista = itens().map((i, n) => (n === 0 ? { ...i, selecionado: true } : i));
    await render(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={lista} />);
    const aberta = screen.getByRole("button", { name: "Nova despesa" });
    expect(aberta).toHaveProp("accessibilityState", { selected: true });
    expect(StyleSheet.flatten(aberta.props.style)).toMatchObject({
      backgroundColor: claro.destaque,
      borderRadius: 99,
    });
    expect(StyleSheet.flatten(screen.getByText("Nova despesa").props.style).color).toBe(
      claro.sobreDestaque,
    );
    expect(screen.getByTestId("visto-despesa", { includeHiddenElements: true })).toBeTruthy();
    // A bolha da aberta é a tinta sobre o destaque, para se ler em cima da cápsula de destaque.
    expect(
      StyleSheet.flatten(
        screen.getByTestId("bolha-despesa", { includeHiddenElements: true }).props.style,
      ),
    ).toMatchObject({ backgroundColor: claro.sobreDestaque, width: alvo, height: alvo });
    // Sem `selecionado` (o leque do «+») não há estado de seleção para anunciar.
    const outra = screen.getByRole("button", { name: "Nova receita" });
    expect(outra.props.accessibilityState.selected).toBeUndefined();
    expect(StyleSheet.flatten(outra.props.style)).toMatchObject({
      backgroundColor: claro.vidroSolido,
      borderColor: claro.vidroContorno,
    });
    expect(StyleSheet.flatten(screen.getByText("Nova receita").props.style).color).toBe(
      claro.texto,
    );
    expect(screen.queryByTestId("visto-receita", { includeHiddenElements: true })).toBeNull();
  });

  it("na coluna a bolha do ícone vem depois do nome, junto ao «Mais», e tem 44", async () => {
    await render(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={itens()} />);
    const linha = screen.getByRole("button", { name: "Nova despesa" });
    expect(StyleSheet.flatten(linha.props.style).flexDirection).toBe("row");
    const filhos = linha.children.map((f) =>
      typeof f === "string" ? f : (f.props.testID ?? "texto"),
    );
    expect(filhos.indexOf("bolha-despesa")).toBe(filhos.length - 1);
    const bolha = StyleSheet.flatten(
      screen.getByTestId("bolha-despesa", { includeHiddenElements: true }).props.style,
    );
    expect(bolha).toMatchObject({ width: 44, height: 44, borderRadius: 22 });
    // Lisa: a sombra e o fio claro são só das bolhas do arco.
    expect(bolha.shadowColor).toBeUndefined();
  });

  it("no arco cada ação é uma bolha redonda da cor da categoria, com sombra da própria cor e fio claro", async () => {
    await render(<MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />);
    // A cor que o ícone branco lê fica; a que não lê (verde claro) escurece.
    const cores = { despesa: "#ef4444", receita: fundoDaBolha("#22c55e"), veiculo: "#3b82f6" };
    for (const [id, cor] of Object.entries(cores)) {
      const bolha = StyleSheet.flatten(
        screen.getByTestId(`bolha-${id}`, { includeHiddenElements: true }).props.style,
      );
      expect(bolha).toMatchObject({
        width: DIAMETRO_BOLHA_ARCO,
        height: DIAMETRO_BOLHA_ARCO,
        borderRadius: DIAMETRO_BOLHA_ARCO / 2,
        backgroundColor: cor,
        shadowColor: cor,
        shadowOpacity: opacidadeSombraCor,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 6 },
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.25)",
      });
    }
    expect(cores.receita).not.toBe("#22c55e");
    // O ícone é branco e grande (o desenho do lucide leva a cor em `stroke`).
    const bolha = screen.getByTestId("bolha-despesa", { includeHiddenElements: true });
    const icone = bolha.children[0];
    expect(typeof icone === "string" ? icone : icone.props).toMatchObject({
      stroke: "#ffffff",
      width: 32,
      height: 32,
    });
  });

  it("no arco o nome fica numa cápsula de vidro opaco, numa só linha, sem cartão atrás", async () => {
    await render(<MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />);
    const botao = StyleSheet.flatten(
      screen.getByRole("button", { name: "Nova despesa" }).props.style,
    );
    // Sem cartão: nenhum fundo nem contorno no botão; a bolha e o nome juntos são a área de toque.
    expect(botao.backgroundColor).toBeUndefined();
    expect(botao.borderWidth).toBeUndefined();
    const nome = screen.getByText("Nova despesa");
    expect(nome).toHaveProp("numberOfLines", 1);
    expect(StyleSheet.flatten(nome.props.style)).toMatchObject({
      color: claro.texto,
      fontSize: 14,
    });
    const capsula = StyleSheet.flatten(nome.parent?.props.style);
    expect(capsula).toMatchObject({
      backgroundColor: claro.vidroSolido,
      borderColor: claro.vidroContorno,
      borderRadius: 99,
    });
    // A cápsula do nome nunca é mais larga que o passo entre botões (não toca na bolha do vizinho).
    expect(capsula.maxWidth).toBe(LARGURA_ARCO + espaco.medio);
  });

  it("o ícone branco lê-se (3:1) sobre a bolha de cada categoria do registo, tenha ou não escolha da pessoa", () => {
    for (const categoria of ["Despesa", "Receita", "Veículo"]) {
      for (const cfg of [
        CONFIG_PADRAO,
        { ...CONFIG_PADRAO, categoriaCor: { [categoria]: "#fde047" } },
      ]) {
        const fundo = fundoDaBolha(corDaCategoriaVisual(cfg, categoria));
        expect(razaoContraste(fundo, "#ffffff")).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("fundoDaBolha deixa a cor que o ícone branco já lê e escurece só a que não lê", () => {
    expect(fundoDaBolha("#ef4444")).toBe("#ef4444");
    expect(fundoDaBolha("#0f172a")).toBe("#0f172a");
    for (const cor of ["#4ade80", "#fb7185", "#14b8a6", "#fde047", "#ffffff"]) {
      const fundo = fundoDaBolha(cor);
      expect(fundo).not.toBe(cor);
      expect(razaoContraste(fundo, "#ffffff")).toBeGreaterThanOrEqual(3);
    }
    // Uma cor inválida (vinda da base de dados) não rebenta: fica como está.
    expect(fundoDaBolha("vermelho")).toBe("vermelho");
  });

  it("o véu desfoca o que está atrás, com a cor do véu por cima", async () => {
    await render(<MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />);
    const desfoque = screen.getByTestId("veu-desfocado");
    expect(desfoque).toHaveProp("tint", "light");
    expect(desfoque).toHaveProp("intensity", 40);
    expect(desfoque).toHaveProp("pointerEvents", "none");
    expect(StyleSheet.flatten(screen.getByTestId("veu-cor").props.style).backgroundColor).toBe(
      claro.veu,
    );
  });

  it("o desfoque do véu segue o modo do tema escolhido", async () => {
    useTemaEscolhidoStore.setState({ tema: "terracota-escura" });
    await render(<MenuEmLeque {...propsBase} aberto forma="coluna" itens={itens()} />);
    expect(screen.getByTestId("veu-desfocado")).toHaveProp("tint", "dark");
    expect(StyleSheet.flatten(screen.getByTestId("veu-cor").props.style).backgroundColor).toBe(
      escuro.veu,
    );
  });

  it("com «Reduzir transparência» não há desfoque: só o véu liso", async () => {
    jest.spyOn(AccessibilityInfo, "isReduceTransparencyEnabled").mockResolvedValue(true);
    await render(<MenuEmLeque {...propsBase} aberto forma="arco" itens={itens()} />);
    await act(async () => {});
    expect(screen.queryByTestId("veu-desfocado")).toBeNull();
    expect(StyleSheet.flatten(screen.getByTestId("veu-cor").props.style).backgroundColor).toBe(
      claro.veu,
    );
    // O toque fora dos botões continua a fechar.
    expect(screen.getByRole("button", { name: "Fechar menu" })).toBeTruthy();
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
