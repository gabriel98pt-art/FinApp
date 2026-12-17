import { fireEvent, render, screen } from "@testing-library/react-native";
import type { PontoMes } from "@partilhado/utils/analise/analise";
import { ESCALA_MAXIMA_NUMERO } from "../useLetraGrande";
import GraficoLinhas from "./GraficoLinhas";

const mes = (ym: string, receitas: number, despesas: number): PontoMes => ({
  mes: ym,
  receitas,
  despesas,
  saldo: receitas - despesas,
  taxa: null,
});
const meses = [
  mes("2026-04", 230000, 138500),
  mes("2026-05", 200000, 229500),
  mes("2026-06", 245000, 149500),
];
const eur = (c: number) => `€ ${c / 100}`;

type No = { type?: string; props?: Record<string, unknown>; children?: unknown };
function nos(tipo: string): Record<string, unknown>[] {
  const achados: Record<string, unknown>[] = [];
  const visitar = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    const no = n as No;
    if (no.type === tipo && no.props) achados.push(no.props);
    for (const f of Array.isArray(no.children) ? no.children : []) visitar(f);
  };
  const raiz = screen.toJSON();
  for (const r of Array.isArray(raiz) ? raiz : [raiz]) visitar(r);
  return achados;
}

describe("GraficoLinhas", () => {
  it("legenda, rótulos dos meses e o resumo no nome acessível", async () => {
    await render(<GraficoLinhas meses={meses} formatar={eur} />);
    for (const t of ["Receitas", "Despesas", "abr", "mai", "jun"]) {
      expect(screen.getByText(t)).toBeTruthy();
    }
    expect(
      screen.getByLabelText(
        "Receitas e despesas de abr a jun. No último mês, receitas € 2450 e despesas € 1495. As receitas foram de € 2000 a € 2450, as despesas de € 1385 a € 2295.",
      ),
    ).toBeTruthy();
  });

  it("desenha duas linhas, duas áreas e um marcador no último mês de cada série", async () => {
    await render(<GraficoLinhas meses={meses} formatar={eur} />);
    expect(nos("RNSVGPath").filter((p) => p.strokeWidth === 2.4)).toHaveLength(2);
    expect(nos("RNSVGPath").filter((p) => String(p.d).endsWith("L326 110 L0 110Z"))).toHaveLength(
      2,
    );
    const marcadores = nos("RNSVGCircle");
    expect(marcadores).toHaveLength(2);
    expect(marcadores.map((m) => m.cx)).toEqual([326, 326]);
  });

  it("escala à largura medida, sem esticar (a altura segue a proporção 326 × 110) e deixa folga para o marcador do último mês", async () => {
    await render(<GraficoLinhas meses={meses} formatar={eur} />);
    const medida = screen.getByLabelText(/^Receitas e despesas de/);
    await fireEvent(medida, "layout", { nativeEvent: { layout: { width: 163, height: 0 } } });
    const [svg] = nos("RNSVGSvgView");
    // 163 × 55 de desenho mais a folga de 8 unidades do quadro (4 pt) em cada lado.
    expect(svg.bbWidth).toBe(171);
    expect(svg.bbHeight).toBe(63);
    expect(svg.vbWidth).toBe(342);
    expect(svg.vbHeight).toBe(126);
    expect(svg.minX).toBe(-8);
  });

  it("os rótulos dos meses levam o teto da escala dos números, para não se cortarem", async () => {
    await render(<GraficoLinhas meses={meses} formatar={eur} />);
    for (const m of ["abr", "mai", "jun"]) {
      expect(screen.getByText(m)).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_NUMERO);
    }
  });

  it("ao tocar e arrastar mostra o mês e os valores daquele ponto e move os marcadores", async () => {
    await render(<GraficoLinhas meses={meses} formatar={eur} />);
    const area = screen.getByLabelText(/^Receitas e despesas de/);
    await fireEvent(area, "layout", { nativeEvent: { layout: { width: 326, height: 110 } } });
    await fireEvent(area, "responderGrant", { nativeEvent: { locationX: 0 } });
    expect(screen.getByText("abril 2026")).toBeTruthy();
    expect(screen.getByText("€ 2300")).toBeTruthy();
    expect(screen.getByText("€ 1385")).toBeTruthy();
    expect(nos("RNSVGCircle").map((m) => m.cx)).toEqual([0, 0]);

    await fireEvent(area, "responderMove", { nativeEvent: { locationX: 163 } });
    expect(screen.getByText("maio 2026")).toBeTruthy();
    expect(screen.getByText("€ 2000")).toBeTruthy();
    expect(screen.getByText("€ 2295")).toBeTruthy();
    expect(nos("RNSVGCircle").map((m) => m.cx)).toEqual([163, 163]);

    await fireEvent(area, "responderRelease");
    expect(screen.getByText("Receitas")).toBeTruthy();
    expect(nos("RNSVGCircle").map((m) => m.cx)).toEqual([326, 326]);
  });
});
