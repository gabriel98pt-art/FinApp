import { fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import OndeFoiODinheiro from "./OndeFoiODinheiro";

beforeEach(() => {
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
});

const fatias = [
  { categoria: "Alimentação", valor: 35000, pct: 70 },
  { categoria: "Saúde", valor: 15000, pct: 30 },
];

describe("OndeFoiODinheiro", () => {
  it("desenha anéis apenas para as categorias que têm teto em status, e mostra estouro acima de 100%", async () => {
    const aoAbrirOrcamento = jest.fn();
    await render(
      <OndeFoiODinheiro
        fatias={fatias}
        status={[
          { categoria: "Alimentação", gasto: 35000, teto: 30000, pct: 117, estourado: true },
        ]}
        aoAbrirOrcamento={aoAbrirOrcamento}
        moeda="EUR"
        mes="2026-07"
        discreto={false}
      />,
    );
    expect(screen.getByText("117%", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("Passou € 50,00")).toBeTruthy();
    // Saúde não tem teto configurado: não ganha anel de orçamento.
    expect(screen.queryByRole("button", { name: /^Saúde, orçamento/ })).toBeNull();

    await fireEvent.press(
      screen.getByRole("button", { name: "Alimentação, orçamento 117%, Passou € 50,00" }),
    );
    expect(aoAbrirOrcamento).toHaveBeenCalledTimes(1);
  });

  it("sem tetos configurados não desenha nenhum anel de orçamento", async () => {
    await render(
      <OndeFoiODinheiro
        fatias={fatias}
        status={[]}
        aoAbrirOrcamento={jest.fn()}
        moeda="EUR"
        mes="2026-07"
        discreto={false}
      />,
    );
    expect(screen.queryByRole("button", { name: /orçamento/ })).toBeNull();
  });

  it("respeita o modo discreto nos anéis e nas barras", async () => {
    await render(
      <OndeFoiODinheiro
        fatias={fatias}
        status={[
          { categoria: "Alimentação", gasto: 20000, teto: 30000, pct: 67, estourado: false },
        ]}
        aoAbrirOrcamento={jest.fn()}
        moeda="EUR"
        mes="2026-07"
        discreto
      />,
    );
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/€ ?\d/);
    expect(
      screen.getByRole("button", { name: "Alimentação, orçamento 67%, Restam valor oculto" }),
    ).toBeTruthy();
  });
});
