import { metricasPill, raioConcentrico } from "./proporcaoOptica";

describe("proporcaoOptica", () => {
  it("caso canônico de altura 40: raio 20, compensação ~4,29 px e deslocamento de ícone -8 px", () => {
    const m = metricasPill(40, 16, 8);
    expect(m.raio).toBe(20);
    expect(m.areaCorteCanto).toBeCloseTo(85.84, 1);
    expect(m.compensacaoOptica).toBe(4.29);
    expect(m.deslocamentoIcone).toBe(-8);
    expect(m.paddingTexto).toBe(20.29);
  });

  it("escala automaticamente raio e compensação com a altura", () => {
    const alturas = [30, 34, 44, 52, 59];
    const resultados = alturas.map((h) => metricasPill(h));
    resultados.forEach((m, i) => {
      expect(m.altura).toBe(alturas[i]);
      expect(m.raio).toBe(alturas[i] / 2);
      if (i > 0) {
        expect(m.compensacaoOptica).toBeGreaterThan(resultados[i - 1].compensacaoOptica);
      }
    });
  });

  it("calcula raios concêntricos exatos e limita em 0 quando a distância passa do raio externo", () => {
    expect(raioConcentrico(29.5, 7.5)).toBe(22);
    expect(raioConcentrico(20, 5)).toBe(15);
    expect(raioConcentrico(26, 4)).toBe(22);
    expect(raioConcentrico(10, 16)).toBe(0);
  });
});
