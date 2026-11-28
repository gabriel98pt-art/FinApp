import { render, screen } from "@testing-library/react-native";
import type { BarraSemana } from "@partilhado/utils/analise/analise";
import { ESCALA_MAXIMA_NUMERO } from "../useLetraGrande";
import { duracao } from "../../tema";
import BarrasSemana from "./BarrasSemana";

const reanimated = jest.requireMock("react-native-reanimated").reduzir as {
  valor: boolean;
  atrasos: number[];
};

const barras: BarraSemana[] = [
  { rotulo: "S1", intervalo: "01/06 – 07/06", valor: 20000, estado: "passada" },
  { rotulo: "S2", intervalo: "08/06 – 14/06", valor: 10000, estado: "atual" },
  { rotulo: "S3", intervalo: "15/06 – 21/06", valor: 0, estado: "futura" },
];
const eur = (c: number) => `€ ${c / 100}`;

describe("BarrasSemana", () => {
  it("o conjunto diz o resumo; cada semana mostra o rótulo", async () => {
    await render(<BarrasSemana barras={barras} formatar={eur} />);
    expect(
      screen.getByLabelText(
        "Gasto por semana. S1 (01/06 – 07/06): € 200; S2 (08/06 – 14/06): € 100, semana atual; S3 (15/06 – 21/06): € 0, ainda não começou.",
      ),
    ).toBeTruthy();
    for (const r of ["S1", "S2", "S3"]) expect(screen.getByText(r)).toBeTruthy();
  });

  it("a maior barra fica a 88% do trilho; a futura é só contorno a tracejado", async () => {
    await render(<BarrasSemana barras={barras} formatar={eur} />);
    const json = JSON.stringify(screen.toJSON());
    expect(json).toContain('"height":88');
    expect(json).toContain('"height":44');
    expect(json).toMatch(/"height":4[,}]/); // sem gasto: o mínimo visível
    expect(json).toContain('"borderStyle":"dashed"');
  });

  it("o rótulo da semana leva o teto da escala dos números, para não partir em duas linhas", async () => {
    await render(<BarrasSemana barras={barras} formatar={eur} />);
    expect(screen.getByText("S1")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_NUMERO);
  });

  it("as barras entram uma a uma; com movimento reduzido não há atraso", async () => {
    reanimated.atrasos = [];
    await render(<BarrasSemana barras={barras} formatar={eur} />);
    expect(reanimated.atrasos).toEqual([0, duracao.escalonar, 2 * duracao.escalonar]);
    await screen.unmount();
    reanimated.atrasos = [];
    reanimated.valor = true;
    await render(<BarrasSemana barras={barras} formatar={eur} />);
    expect(reanimated.atrasos).toEqual([]);
    reanimated.valor = false;
  });
});
