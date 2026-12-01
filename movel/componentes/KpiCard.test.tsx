import { fireEvent, render, screen } from "@testing-library/react-native";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { claro, escuro } from "../tema";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import KpiCard, { corDoTom, VALOR_DISCRETO } from "./KpiCard";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

describe("corDoTom", () => {
  it("cada tom tem a sua cor, em claro e em escuro", () => {
    for (const t of [claro, escuro]) {
      expect(corDoTom(t, "neutro")).toBe(t.texto);
      expect(corDoTom(t, "acento")).toBe(t.destaqueTexto);
      expect(corDoTom(t, "verde")).toBe(t.verde);
      expect(corDoTom(t, "vermelho")).toBe(t.vermelho);
      expect(corDoTom(t, "amarelo")).toBe(t.amarelo);
    }
  });
});

describe("KpiCard", () => {
  beforeEach(() => useThemeStore.setState({ theme: "light" }));

  it("mostra rótulo, detalhe e valor; o nome acessível junta rótulo e valor", async () => {
    await render(<KpiCard rotulo="Despesas" sub="12 lançamentos" valor="€ 1.830,40" />);
    expect(screen.getByText("Despesas")).toBeTruthy();
    expect(screen.getByText("12 lançamentos")).toBeTruthy();
    expect(screen.getByLabelText("Despesas: € 1.830,40")).toBeTruthy();
  });

  it("o valor leva a cor do tom", async () => {
    await render(<KpiCard rotulo="Receitas" valor="€ 10,00" tom="verde" />);
    expect(screen.getByText("€ 10,00")).toHaveStyle({ color: claro.verde });
  });

  it("modo discreto esconde o valor e o detalhe, mas não o rótulo", async () => {
    await render(<KpiCard rotulo="Saldo" sub="€ 5,00 hoje" valor="€ 619,60" discreto />);
    expect(screen.queryByText("€ 619,60")).toBeNull();
    expect(screen.queryByText("€ 5,00 hoje")).toBeNull();
    expect(screen.getAllByText(VALOR_DISCRETO)).toHaveLength(2);
    expect(screen.getByText("Saldo")).toBeTruthy();
    expect(screen.getByLabelText("Saldo: valor oculto")).toBeTruthy();
  });

  it("semEuros: no modo discreto o valor (uma percentagem) e o detalhe continuam à vista", async () => {
    await render(<KpiCard rotulo="% usado" sub="do plano" valor="145%" discreto semEuros />);
    expect(screen.getByText("145%")).toBeTruthy();
    expect(screen.getByText("do plano")).toBeTruthy();
    expect(screen.queryByText(VALOR_DISCRETO)).toBeNull();
    expect(screen.getByLabelText("% usado: 145%")).toBeTruthy();
  });

  it("com aoClicar é um botão com pelo menos 44 de altura; sem ele não é", async () => {
    const aoClicar = jest.fn();
    await render(<KpiCard rotulo="Fatura" valor="€ 1,00" aoClicar={aoClicar} />);
    const botao = screen.getByRole("button", { name: "Fatura: € 1,00" });
    expect(botao).toHaveStyle({ minHeight: 44 });
    await fireEvent.press(botao);
    expect(aoClicar).toHaveBeenCalledTimes(1);
    await render(<KpiCard rotulo="Fatura" valor="€ 1,00" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("o valor nunca quebra em duas linhas", async () => {
    await render(<KpiCard rotulo="Total" valor="€ 1.234.567,89" />);
    expect(screen.getByText("€ 1.234.567,89").props.numberOfLines).toBe(1);
  });

  it("com letra enorme o valor encolhe em vez de ficar com «…»", async () => {
    await render(<KpiCard rotulo="Total" valor="€ 123.456,78" />);
    const valor = screen.getByText("€ 123.456,78");
    expect(valor.props.adjustsFontSizeToFit).toBe(true);
    expect(valor.props.minimumFontScale).toBe(0.6);
  });
});

describe("KpiCard com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  it("com letra normal o rótulo pode quebrar e não encolhe", async () => {
    await render(<KpiCard rotulo="Abastecimentos" valor="€ 1,00" />);
    const rotulo = screen.getByText("Abastecimentos");
    expect(rotulo.props.numberOfLines).toBeUndefined();
    expect(rotulo.props.adjustsFontSizeToFit).toBeFalsy();
  });

  it("com letra muito grande o rótulo leva uma só linha que encolhe, em vez de partir a palavra", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<KpiCard rotulo="Abastecimentos" valor="€ 1,00" />);
    const rotulo = screen.getByText("Abastecimentos");
    expect(rotulo.props.numberOfLines).toBe(1);
    expect(rotulo.props.adjustsFontSizeToFit).toBe(true);
    expect(rotulo.props.minimumFontScale).toBe(0.6);
  });
});
