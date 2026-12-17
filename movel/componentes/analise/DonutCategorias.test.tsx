import { fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import DonutCategorias from "./DonutCategorias";

const fatias = [
  { categoria: "Alimentação", valor: 15000, pct: 60, quantidade: 4 },
  { categoria: "Transporte", valor: 10000, pct: 40, quantidade: 1 },
];
const eur = (c: number) => `€ ${(c / 100).toFixed(2).replace(".", ",")}`;

beforeEach(() => {
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
});

describe("DonutCategorias", () => {
  it("desenha o total ao centro e a lista com valores e quantidade de lançamentos", async () => {
    await render(
      <DonutCategorias
        fatias={fatias}
        total={25000}
        formatar={eur}
        formatarLido={eur}
        discreto={false}
      />,
    );
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getByText("€ 250,00")).toBeTruthy();
    expect(screen.getByText("4 lançamentos · 60%")).toBeTruthy();
    expect(screen.getByText("1 lançamento · 40%")).toBeTruthy();
  });

  it("tocar numa categoria destaca a fatia ao centro e segundo toque volta ao total", async () => {
    await render(
      <DonutCategorias
        fatias={fatias}
        total={25000}
        formatar={eur}
        formatarLido={eur}
        discreto={false}
      />,
    );
    const linha = screen.getByRole("button", { name: /^Transporte, / });
    await fireEvent.press(linha);
    expect(screen.getByText("40%")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Transporte, / })).toBeSelected();

    await fireEvent.press(screen.getByRole("button", { name: /^Transporte, / }));
    expect(screen.getByText("Total")).toBeTruthy();
  });

  it("respeita o modo discreto na tela e no leitor de ecrã", async () => {
    await render(
      <DonutCategorias
        fatias={fatias}
        total={25000}
        formatar={() => "••••"}
        formatarLido={() => "valor oculto"}
        discreto
      />,
    );
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/€ ?\d/);
    expect(screen.getByLabelText("Total por categorias: valor oculto")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Transporte, 1 lançamento · 40%, valor oculto" }),
    ).toBeTruthy();
  });
});
