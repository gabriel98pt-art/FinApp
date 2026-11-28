import { act, cleanup, fireEvent, render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import { raio } from "../tema";
import SeletorData, {
  dataMaxima,
  foraDosLimites,
  rotuloCurto,
  rotuloDiaCompleto,
} from "./SeletorData";

// Quarta, 15 de julho de 2026.
const AGORA = new Date(2026, 6, 15, 12, 0, 0);

describe("rótulos de data", () => {
  it("rotuloCurto escreve dia/mês/ano", () => {
    expect(rotuloCurto("2026-07-04")).toBe("04/07/2026");
  });
  it("rotuloDiaCompleto escreve o dia por extenso, sem zero à esquerda", () => {
    expect(rotuloDiaCompleto("2026-07-04")).toBe("4 de julho de 2026");
    expect(rotuloDiaCompleto("2026-12-31")).toBe("31 de dezembro de 2026");
  });
});

describe("limites do calendário", () => {
  it("vai de 01/01/2000 a hoje daqui a 5 anos, inclusive", () => {
    expect(dataMaxima("2026-11-28")).toBe("2031-11-28");
    expect(foraDosLimites("1999-12-31", "2026-11-28")).toBe(true);
    expect(foraDosLimites("2000-01-01", "2026-11-28")).toBe(false);
    expect(foraDosLimites("2031-11-28", "2026-11-28")).toBe(false);
    expect(foraDosLimites("2031-11-29", "2026-11-28")).toBe(true);
  });
  it("a partir de 29 de fevereiro o último dia é 28 de fevereiro", () => {
    expect(foraDosLimites("2033-02-28", "2028-02-29")).toBe(false);
    expect(foraDosLimites("2033-03-01", "2028-02-29")).toBe(true);
  });
});

describe("SeletorData", () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: AGORA, doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, diaInicioSemana: 1 }, carregado: true });
  });
  // Desmonta ANTES de repor o relógio: a folha cancela o seu temporizador ao desmontar, e depois de
  // `useRealTimers` o `clearTimeout` global deixa de existir neste ambiente de teste.
  afterEach(async () => {
    await cleanup();
    jest.useRealTimers();
  });

  it("é uma caixa de cantos pequenos como os campos, não uma cápsula", async () => {
    await render(<SeletorData valor="2026-07-01" aoMudar={() => {}} />);
    const caixa = screen.getByText("Hoje").parent?.parent;
    expect(caixa).toHaveStyle({ borderRadius: raio.pequeno, borderWidth: 1 });
  });

  it("com letra muito grande os atalhos ficam em coluna, com o texto inteiro", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<SeletorData valor="2026-07-01" aoMudar={() => {}} />);
    expect(screen.getByText("Hoje").props.numberOfLines).toBeUndefined();
    expect(screen.getByText("Hoje").parent?.parent).toHaveStyle({ flexDirection: "column" });
    await definirEscalaDeLetra(ESCALA_NORMAL);
  });

  it("com letra normal os atalhos têm a largura do texto e só «Escolher data» encolhe", async () => {
    await render(<SeletorData valor="2026-07-15" aoMudar={() => {}} />);
    const estilo = (nome: string) => screen.getByRole("button", { name: nome });
    for (const nome of ["Hoje", "Ontem", "Escolher data"]) {
      expect(estilo(nome)).toHaveStyle({ flexGrow: 1, flexBasis: "auto" });
      expect(estilo(nome)).not.toHaveStyle({ flex: 1 });
    }
    expect(estilo("Hoje")).toHaveStyle({ flexShrink: 0 });
    expect(estilo("Ontem")).toHaveStyle({ flexShrink: 0 });
    expect(estilo("Escolher data")).toHaveStyle({ flexShrink: 1, minWidth: 0 });
  });

  it("Hoje e Ontem escolhem a data num toque", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorData valor="2026-07-01" aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByRole("button", { name: "Hoje" }));
    expect(aoMudar).toHaveBeenLastCalledWith("2026-07-15");
    await fireEvent.press(screen.getByRole("button", { name: "Ontem" }));
    expect(aoMudar).toHaveBeenLastCalledWith("2026-07-14");
  });

  it("marca como escolhido o atalho que corresponde ao valor", async () => {
    await render(<SeletorData valor="2026-07-15" aoMudar={() => {}} />);
    expect(screen.getByRole("button", { name: "Hoje" })).toBeSelected();
    expect(screen.getByRole("button", { name: "Ontem" })).not.toBeSelected();
    expect(screen.getByRole("button", { name: "Escolher data" })).not.toBeSelected();
  });

  it("uma data que não é hoje nem ontem aparece no botão, como dd/mm/aaaa", async () => {
    await render(<SeletorData valor="2026-07-04" aoMudar={() => {}} />);
    expect(screen.getByRole("button", { name: "04/07/2026" })).toBeSelected();
  });

  it("Escolher data abre o calendário do mês da data escolhida", async () => {
    await render(<SeletorData valor="2026-03-10" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "10/03/2026" }));
    expect(screen.getByText("março 2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "10 de março de 2026" })).toBeSelected();
  });

  it("tocar num dia escolhe-o e fecha a folha", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorData valor="2026-07-15" aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByRole("button", { name: "Escolher data" }));
    await fireEvent.press(screen.getByRole("button", { name: "20 de julho de 2026" }));
    expect(aoMudar).toHaveBeenCalledWith("2026-07-20");
  });

  it("as setas mudam de mês", async () => {
    await render(<SeletorData valor="2026-07-15" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "Escolher data" }));
    await fireEvent.press(screen.getByRole("button", { name: "Próximo mês" }));
    expect(screen.getByText("agosto 2026")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Mês anterior" }));
    await fireEvent.press(screen.getByRole("button", { name: "Mês anterior" }));
    expect(screen.getByText("junho 2026")).toBeTruthy();
  });

  it("a semana começa no dia escolhido em Definições", async () => {
    await act(async () =>
      useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, diaInicioSemana: 0 }, carregado: true }),
    );
    await render(<SeletorData valor="2026-07-15" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "Escolher data" }));
    // Domingo primeiro: 1 de julho de 2026 é quarta-feira, por isso há 3 dias de junho antes.
    const dias = screen
      .getAllByRole("button")
      .filter((b) => /^\d+ de /.test(String(b.props.accessibilityLabel)));
    expect(dias[0].props.accessibilityLabel).toBe("28 de junho de 2026");
  });

  it("os botões de dia têm pelo menos 44 de altura", async () => {
    await render(<SeletorData valor="2026-07-15" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "Escolher data" }));
    expect(screen.getByRole("button", { name: "15 de julho de 2026" })).toHaveStyle({
      minHeight: 44,
    });
  });

  it("as 7 colunas cabem na linha: cada uma com menos de 100/7 por cento", async () => {
    await render(<SeletorData valor="2026-07-15" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "Escolher data" }));
    // Com 100/7 exato o arredondamento partia a linha em 6 células (visto no simulador).
    const cabecalho = screen.getAllByText("S", { includeHiddenElements: true })[0];
    const largura = parseFloat(String(cabecalho.props.style.width));
    expect(largura * 7).toBeLessThanOrEqual(100);
    expect(largura).toBeGreaterThan(14);
  });

  it("os dias fora dos limites ficam desativados, com o rótulo a dizê-lo, e a seta para lá também", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorData valor="2000-01-05" aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByRole("button", { name: "05/01/2000" }));
    const antes = screen.getByRole("button", { name: "31 de dezembro de 1999, indisponível" });
    expect(antes).toBeDisabled();
    await fireEvent.press(antes);
    expect(aoMudar).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Mês anterior" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "1 de janeiro de 2000" })).toBeEnabled();
  });

  it("no mês de hoje + 5 anos a seta seguinte desliga e os dias depois de hoje + 5 anos também", async () => {
    await render(<SeletorData valor="2031-07-10" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "10/07/2031" }));
    expect(screen.getByRole("button", { name: "Próximo mês" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "15 de julho de 2031" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: "16 de julho de 2031, indisponível" }),
    ).toBeDisabled();
  });
});
