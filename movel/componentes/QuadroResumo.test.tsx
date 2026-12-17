import { fireEvent, render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { claro, letra } from "../tema";
import { VALOR_DISCRETO } from "./KpiCard";
import { Kpis, linhasDoVerso, NotaDoQuadro, ValorGrande } from "./QuadroResumo";
import { useTemaEscolhidoStore } from "../temaEscolhido";

beforeEach(() => {
  useTemaEscolhidoStore.setState({ tema: "anel-claro" });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, modoDiscreto: false } });
});

describe("ValorGrande", () => {
  it("parte o valor em símbolo, parte inteira e centavos, com o texto inteiro para o leitor de ecrã", async () => {
    await render(<ValorGrande texto="€ 1.220,50" />);
    expect(screen.getByLabelText("€ 1.220,50")).toBeTruthy();
    expect(screen.getByText("€")).toBeTruthy();
    expect(screen.getByText("1.220")).toBeTruthy();
    expect(screen.getByText(",50")).toBeTruthy();
  });

  it("com letra de acessibilidade o número cresce no máximo 20% (senão não cabia na linha)", async () => {
    await render(<ValorGrande texto="€ 2.291,20" />);
    for (const parte of ["€", "2.291", ",20"]) {
      expect(screen.getByText(parte)).toHaveProp("maxFontSizeMultiplier", 1.2);
    }
  });

  it("tamanhos da escala: inteiro a 34, símbolo e centavos a 19, nome a 22", async () => {
    await render(<ValorGrande texto="€ 2.291,20" />);
    expect(screen.getByText("2.291")).toHaveStyle({ fontSize: letra.pagina });
    expect(screen.getByText("€")).toHaveStyle({ fontSize: letra.cabecalho });
    expect(screen.getByText(",20")).toHaveStyle({ fontSize: letra.cabecalho });
    await render(<ValorGrande texto="Alimentação" />);
    expect(screen.getByText("Alimentação")).toHaveStyle({ fontSize: letra.destaque });
  });

  it("um valor que não é número mostra-se inteiro", async () => {
    await render(<ValorGrande texto="Alimentação" />);
    expect(screen.getByText("Alimentação")).toBeTruthy();
  });

  it("a cor do valor é a pedida", async () => {
    await render(<ValorGrande texto="€ 1,00" cor={claro.verde} />);
    expect(screen.getByText("1")).toHaveStyle({ color: claro.verde });
  });

  it("no modo discreto o valor não se vê nem se lê", async () => {
    await render(<ValorGrande texto="€ 1.220,50" discreto />);
    expect(screen.queryByText("1.220")).toBeNull();
    expect(screen.getByText(VALOR_DISCRETO)).toBeTruthy();
    expect(screen.getByLabelText("Valor oculto")).toBeTruthy();
  });
});

describe("linhasDoVerso", () => {
  it("um só KPI ocupa a linha toda; dois ficam lado a lado; o sobrante fica sozinho", () => {
    expect(linhasDoVerso([1])).toEqual([[1]]);
    expect(linhasDoVerso([1, 2])).toEqual([[1, 2]]);
    expect(linhasDoVerso([1, 2, 3])).toEqual([[1, 2], [3]]);
    expect(linhasDoVerso([1, 2, 3, 4])).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(linhasDoVerso([])).toEqual([]);
  });
});

describe("NotaDoQuadro", () => {
  it("mostra o texto", async () => {
    await render(<NotaDoQuadro>Receitas menos despesas</NotaDoQuadro>);
    expect(screen.getByText("Receitas menos despesas")).toBeTruthy();
  });
});

describe("Kpis", () => {
  const kpis = [
    { rotulo: "Total do mês", valor: "€ 100,00", sub: "inclui tudo", tom: "verde" as const },
    { rotulo: "Maior fonte", valor: "€ 80,00" },
    { rotulo: "vs junho", chave: "vs mês passado", valor: "+7%", sub: "era € 93,00" },
  ];

  it("a carregar mostra formas em vez de números (nunca um zero)", async () => {
    await render(<Kpis pagina="receitas" kpis={kpis} carregando />);
    expect(screen.getByLabelText("A carregar Total do mês…")).toBeTruthy();
    expect(screen.queryByLabelText("€ 100,00")).toBeNull();
    expect(screen.queryByText("inclui tudo")).toBeNull();
  });

  it("sem escolha, o primeiro vai em destaque e os outros em linhas", async () => {
    await render(<Kpis pagina="receitas" kpis={kpis} />);
    expect(screen.getByLabelText("€ 100,00")).toBeTruthy();
    expect(screen.getByText("inclui tudo")).toBeTruthy();
    expect(screen.getByLabelText("Maior fonte: € 80,00")).toBeTruthy();
    expect(screen.getByLabelText("vs junho: +7%")).toBeTruthy();
  });

  it("a escolha da pessoa (kpiDestaque) casa pela chave", async () => {
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, kpiDestaque: { receitas: "vs mês passado" } },
    });
    await render(<Kpis pagina="receitas" kpis={kpis} />);
    expect(screen.getByLabelText("+7%")).toBeTruthy();
    expect(screen.getByLabelText("Total do mês: € 100,00")).toBeTruthy();
  });

  it("uma chave que já não existe cai no primeiro", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, kpiDestaque: { receitas: "não existe" } } });
    await render(<Kpis pagina="receitas" kpis={kpis} />);
    expect(screen.getByLabelText("€ 100,00")).toBeTruthy();
  });

  it("modo discreto: nenhum valor nem detalhe aparece", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, modoDiscreto: true } });
    await render(<Kpis pagina="receitas" kpis={kpis} />);
    expect(screen.queryByText("1")).toBeNull();
    expect(screen.queryByText("era € 93,00")).toBeNull();
    expect(screen.getByLabelText("Maior fonte: valor oculto")).toBeTruthy();
    expect(screen.getByText("Maior fonte")).toBeTruthy();
  });

  it("modo discreto: um KPI semEuros em destaque continua à vista, e o dinheiro em linha não", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, modoDiscreto: true } });
    await render(
      <Kpis
        kpis={[
          { rotulo: "% usado", valor: "145%", semEuros: true },
          { rotulo: "Restam", valor: "€ 5,00" },
        ]}
      />,
    );
    expect(screen.getByLabelText("145%")).toBeTruthy();
    expect(screen.getByLabelText("Restam: valor oculto")).toBeTruthy();
  });

  it("modo discreto: um KPI semEuros em linha continua à vista, e o dinheiro em destaque não", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, modoDiscreto: true } });
    await render(
      <Kpis
        kpis={[
          { rotulo: "Restam", valor: "€ 5,00" },
          { rotulo: "% usado", valor: "145%", semEuros: true },
        ]}
      />,
    );
    expect(screen.getByLabelText("Valor oculto")).toBeTruthy();
    expect(screen.getByLabelText("% usado: 145%")).toBeTruthy();
  });

  it("o destaque pode ser um botão", async () => {
    const aoClicar = jest.fn();
    await render(<Kpis kpis={[{ ...kpis[0], aoClicar }]} />);
    await fireEvent.press(screen.getByRole("button"));
    expect(aoClicar).toHaveBeenCalledTimes(1);
  });

  it("com `recolher` o cartão inteiro é um botão que gira: o verso só se lê depois de tocar", async () => {
    await render(<Kpis pagina="receitas" kpis={kpis} recolher />);
    const botao = screen.getByRole("button", { name: "Ver detalhes" });
    expect(botao).toHaveProp("accessibilityState", { expanded: false });
    expect(screen.getByLabelText("€ 100,00")).toBeTruthy();
    expect(screen.queryByLabelText("Maior fonte: € 80,00")).toBeNull();
    await fireEvent.press(botao);
    const voltar = screen.getByRole("button", { name: "Voltar ao resumo" });
    expect(voltar).toHaveProp("accessibilityState", { expanded: true });
    expect(screen.getByLabelText("Maior fonte: € 80,00")).toBeTruthy();
    expect(screen.getByLabelText("vs junho: +7%")).toBeTruthy();
    expect(screen.queryByLabelText("€ 100,00")).toBeNull();
  });

  it("sem KPIs não desenha nada", async () => {
    await render(<Kpis kpis={[]} />);
    expect(screen.toJSON()).toBeNull();
  });
});
