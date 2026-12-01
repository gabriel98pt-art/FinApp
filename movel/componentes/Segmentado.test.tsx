import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { semanasDoMes } from "@partilhado/utils/datas-e-semanas/semanas";
import { claro } from "../tema";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import Segmentado from "./Segmentado";
import SeletorVisao, { SeletorSemana } from "./SeletorVisao";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

beforeEach(() => useThemeStore.setState({ theme: "light" }));

const opcoes = [
  { valor: "a", rotulo: "Correntes" },
  { valor: "b", rotulo: "Fixas" },
] as const;

describe("Segmentado", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  it("com letra muito grande as abas ficam em coluna e o texto não se corta nem se reduz a «…»", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<Segmentado rotulo="Despesas" opcoes={opcoes} valor="a" aoMudar={() => {}} />);
    expect(screen.getByLabelText("Despesas")).toHaveStyle({ flexDirection: "column" });
    expect(screen.getByText("Correntes").props.numberOfLines).toBeUndefined();
  });

  it("com letra normal as abas ficam lado a lado, numa linha só", async () => {
    await render(<Segmentado rotulo="Despesas" opcoes={opcoes} valor="a" aoMudar={() => {}} />);
    expect(screen.getByLabelText("Despesas")).toHaveStyle({ flexDirection: "row" });
    expect(screen.getByText("Correntes").props.numberOfLines).toBe(1);
  });

  it("pílulas: quebram de linha em vez de saírem do ecrã", async () => {
    await render(
      <Segmentado rotulo="Tipo" opcoes={opcoes} valor="a" aoMudar={() => {}} estilo="pilulas" />,
    );
    expect(screen.getByLabelText("Tipo")).toHaveStyle({ flexWrap: "wrap" });
  });

  it("abas: marca a ativa e troca ao tocar", async () => {
    const aoMudar = jest.fn();
    await render(<Segmentado rotulo="Despesas" opcoes={opcoes} valor="a" aoMudar={aoMudar} />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Correntes",
    );
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(aoMudar).toHaveBeenCalledWith("b");
  });

  it("vibra ao mudar de opção e não vibra ao tocar na já escolhida", async () => {
    jest.mocked(Haptics.selectionAsync).mockClear();
    await render(<Segmentado rotulo="Despesas" opcoes={opcoes} valor="a" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByLabelText("Correntes"));
    expect(Haptics.selectionAsync).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it("rolável: a fila rola na horizontal e cada aba ocupa o que o texto pede (sem cortar «Abastecimentos»)", async () => {
    const aoMudar = jest.fn();
    await render(
      <Segmentado
        rolavel
        rotulo="Veículo"
        opcoes={[
          { valor: "a", rotulo: "Resumo" },
          { valor: "b", rotulo: "Abastecimentos" },
        ]}
        valor="a"
        aoMudar={aoMudar}
      />,
    );
    expect(JSON.stringify(screen.toJSON())).toContain("RCTScrollView");
    expect(JSON.stringify(screen.toJSON())).toContain('"horizontal":true');
    expect(screen.getByRole("tab", { selected: true })).toHaveStyle({
      flex: undefined,
      minHeight: 30,
    });
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText("Abastecimentos"));
    expect(aoMudar).toHaveBeenCalledWith("b");
  });

  it("rolável: o alvo de toque de 44 cabe dentro da ScrollView (a folga do hitSlop fica no conteúdo)", async () => {
    await render(
      <Segmentado rolavel rotulo="Veículo" opcoes={opcoes} valor="a" aoMudar={jest.fn()} />,
    );
    const folga = 7;
    const rolagem = JSON.parse(JSON.stringify(screen.toJSON())) as {
      type: string;
      props: { contentContainerStyle?: { paddingVertical?: number } };
    };
    expect(rolagem.type).toBe("RCTScrollView");
    expect(rolagem.props.contentContainerStyle).toMatchObject({
      paddingVertical: folga,
      paddingHorizontal: 16,
    });
    // 30 de aba + a folga dos dois lados são os 44; a ScrollView não os corta.
    const aba = screen.getAllByRole("tab")[0];
    expect(aba.props.hitSlop).toEqual({ top: folga, bottom: folga });
    expect(30 + aba.props.hitSlop.top + aba.props.hitSlop.bottom).toBeGreaterThanOrEqual(44);
    // Sem rolar não há ScrollView, por isso não precisa de folga.
  });

  it("sem rolável, não há ScrollView e as abas dividem a largura", async () => {
    await render(<Segmentado rotulo="Despesas" opcoes={opcoes} valor="a" aoMudar={jest.fn()} />);
    expect(JSON.stringify(screen.toJSON())).not.toContain("RCTScrollView");
    expect(screen.getByRole("tab", { selected: true })).toHaveStyle({ flex: 1 });
  });

  it("pílulas: a ativa é preenchida com a cor do texto", async () => {
    await render(
      <Segmentado
        estilo="pilulas"
        rotulo="Período"
        opcoes={opcoes}
        valor="b"
        aoMudar={jest.fn()}
      />,
    );
    expect(screen.getByRole("radio", { checked: true })).toHaveProp("accessibilityLabel", "Fixas");
    expect(screen.getByRole("radio", { checked: true })).toHaveStyle({
      backgroundColor: claro.texto,
    });
  });

  it("cada opção chega aos 44 de alvo (30 desenhados e 7 de folga em cima e em baixo)", async () => {
    await render(<Segmentado rotulo="Despesas" opcoes={opcoes} valor="a" aoMudar={jest.fn()} />);
    const aba = screen.getByLabelText("Fixas");
    expect(aba).toHaveStyle({ height: 30 });
    expect(aba).toHaveProp("hitSlop", { top: 7, bottom: 7 });
  });
});

describe("Segmentado: fundo que desliza", () => {
  const reanimated = jest.requireMock("react-native-reanimated");
  const medir = async (rotulo: string, x: number) =>
    fireEvent(screen.getByLabelText(rotulo), "layout", {
      nativeEvent: { layout: { x, y: 3, width: 80, height: 30 } },
    });

  beforeEach(() => {
    reanimated.reduzir.valor = false;
    reanimated.reduzir.molas = 0;
  });

  it("antes de medir a aba ativa pinta o seu fundo; depois de medir é o fundo único que a pinta", async () => {
    const { rerender } = await render(
      <Segmentado rotulo="D" opcoes={opcoes} valor="a" aoMudar={jest.fn()} />,
    );
    expect(screen.queryByTestId("segmentado-fundo")).toBeNull();
    expect(screen.getByLabelText("Correntes")).toHaveStyle({ backgroundColor: claro.abaAtiva });
    await medir("Correntes", 3);
    await medir("Fixas", 85);
    expect(screen.getByTestId("segmentado-fundo")).toBeTruthy();
    expect(screen.getByLabelText("Correntes")).toHaveStyle({ backgroundColor: "transparent" });
    // A primeira medida pousa; a troca seguinte desliza com mola.
    expect(reanimated.reduzir.molas).toBe(0);
    await rerender(<Segmentado rotulo="D" opcoes={opcoes} valor="b" aoMudar={jest.fn()} />);
    expect(reanimated.reduzir.molas).toBe(2);
    expect(screen.getByTestId("segmentado-fundo").props.style).toBeTruthy();
  });

  it("com movimento reduzido o fundo salta, sem mola", async () => {
    reanimated.reduzir.valor = true;
    const { rerender } = await render(
      <Segmentado rotulo="D" opcoes={opcoes} valor="a" aoMudar={jest.fn()} />,
    );
    await medir("Correntes", 3);
    await medir("Fixas", 85);
    await rerender(<Segmentado rotulo="D" opcoes={opcoes} valor="b" aoMudar={jest.fn()} />);
    expect(reanimated.reduzir.molas).toBe(0);
  });

  it("pílulas não têm fundo deslizante", async () => {
    await render(
      <Segmentado estilo="pilulas" rotulo="P" opcoes={opcoes} valor="a" aoMudar={jest.fn()} />,
    );
    await medir("Correntes", 0);
    expect(screen.queryByTestId("segmentado-fundo")).toBeNull();
  });
});

describe("SeletorVisao e SeletorSemana", () => {
  const semanas = semanasDoMes("2026-07", 1);

  it("só mostra as semanas com «Semana» escolhida", async () => {
    const { rerender } = await render(
      <SeletorVisao
        valor="mes"
        aoMudar={jest.fn()}
        semanas={semanas}
        semanaIdx={2}
        aoMudarSemana={jest.fn()}
      />,
    );
    expect(screen.queryByLabelText("Semana anterior")).toBeNull();
    await rerender(
      <SeletorVisao
        valor="semana"
        aoMudar={jest.fn()}
        semanas={semanas}
        semanaIdx={2}
        aoMudarSemana={jest.fn()}
      />,
    );
    expect(screen.getByText("13/07 – 19/07")).toBeTruthy();
  });

  it("as setas andam entre semanas e desligam nas pontas", async () => {
    const aoMudar = jest.fn();
    const { rerender } = await render(
      <SeletorSemana semanas={semanas} indice={2} aoMudar={aoMudar} />,
    );
    await fireEvent.press(screen.getByLabelText("Próxima semana"));
    expect(aoMudar).toHaveBeenCalledWith(3);
    await fireEvent.press(screen.getByLabelText("Semana anterior"));
    expect(aoMudar).toHaveBeenCalledWith(1);
    await rerender(<SeletorSemana semanas={semanas} indice={0} aoMudar={aoMudar} />);
    expect(screen.getByLabelText("Semana anterior")).toBeDisabled();
    await rerender(
      <SeletorSemana semanas={semanas} indice={semanas.length - 1} aoMudar={aoMudar} />,
    );
    expect(screen.getByLabelText("Próxima semana")).toBeDisabled();
  });

  it("as setas têm 44 de alvo", async () => {
    await render(<SeletorSemana semanas={semanas} indice={1} aoMudar={jest.fn()} />);
    expect(screen.getByLabelText("Próxima semana")).toHaveStyle({ width: 44, height: 44 });
  });
});
