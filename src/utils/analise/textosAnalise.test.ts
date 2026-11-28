import { describe, expect, test } from "vitest";
import {
  alturasDasBarrasDeSemana,
  alturasDasMiniBarras,
  apoioDasSemanas,
  diaCurto,
  fechoDaArea,
  fraseDaTaxa,
  leituraDoAnel,
  leituraDoChip,
  notaDaMediaDaTaxa,
  preenchimentoDoAnel,
  rotulosDoEixo,
  rotuloPct,
  subDaComparacao,
  tituloDasLinhas,
  periodoDasLinhas,
  subDoMaiorGasto,
  textoDoAnel,
  textoDoChip,
  textoVisivelDoChip,
  tituloVsMedia,
} from "./textosAnalise";
import type { PontoMes } from "./analise";

const eur = (c: number) => `€${c / 100}`;
const mes = (ym: string): PontoMes => ({ mes: ym, receitas: 0, despesas: 0, saldo: 0, taxa: null });

describe("textosAnalise", () => {
  test("a percentagem usa o menos de verdade (U+2212)", () => {
    expect(rotuloPct(-53)).toBe("−53%");
    expect(rotuloPct(41)).toBe("41%");
    expect(textoDoAnel(-15)).toBe("−15%");
    expect(textoDoAnel(null)).toBe("—");
  });

  test("a data curta e o apoio do maior gasto", () => {
    expect(diaCurto("2026-07-05")).toBe("5 jul");
    expect(subDoMaiorGasto({ data: "2026-07-05", categoria: "Casa" })).toBe("5 jul · Casa");
    expect(subDoMaiorGasto({ data: "2026-07-05", categoria: undefined })).toBe("5 jul");
  });

  test("o chip: percentagem, euros ou nada; a seta e a leitura", () => {
    const base = { sentido: 1 as const, pior: true };
    expect(textoDoChip({ pct: -19, euros: null, ...base }, eur)).toBe("19%");
    expect(textoDoChip({ pct: null, euros: 8750, ...base }, eur)).toBe("€87.5");
    expect(textoDoChip({ pct: null, euros: null, sentido: null, pior: null }, eur)).toBe("");
    expect(textoVisivelDoChip(1, "19%")).toBe("▲ 19%");
    expect(textoVisivelDoChip(-1, "19%")).toBe("▼ 19%");
    expect(textoVisivelDoChip(0, "€ 0")).toBe("€ 0");
    expect(leituraDoChip(0, "€ 0", null)).toBe("igual à média");
    expect(leituraDoChip(1, "3%", true)).toBe("3% acima da média, pior");
    expect(leituraDoChip(-1, "3%", false)).toBe("3% abaixo da média, melhor");
    expect(leituraDoChip(-1, "3%", null)).toBe("3% abaixo da média");
  });

  test("a frase da taxa: sem receitas, gastou a mais, guardou", () => {
    const t = { atual: 10, gastouAMais: 0, guardou: 100, receitas: 1000 };
    expect(fraseDaTaxa({ ...t, atual: null }, eur)).toBe("Sem receitas neste mês");
    expect(fraseDaTaxa({ ...t, gastouAMais: 500 }, eur)).toBe("Gastou €5 a mais do que recebeu");
    expect(fraseDaTaxa(t, eur)).toBe("Guardou €1 de €10");
  });

  test("a média da taxa, o apoio e o título no singular e no plural", () => {
    expect(notaDaMediaDaTaxa(27, 1)).toBe("Média dos 1 mês: 27%");
    expect(notaDaMediaDaTaxa(-3, 5)).toBe("Média dos 5 meses: −3%");
    expect(tituloDasLinhas(5)).toBe("Receitas e despesas · últimos 5 meses");
    expect(periodoDasLinhas(5)).toBe("últimos 5 meses");
    expect(apoioDasSemanas(null, eur)).toBeNull();
    expect(apoioDasSemanas(4400, eur)).toBe("média €44");
    expect(subDaComparacao({ media: null }, eur)).toBe("sem média");
    expect(tituloVsMedia("2026-07")).toBe("Julho vs a sua média");
  });

  test("o anel: vazio sem receitas e com taxa negativa, cheio no máximo", () => {
    expect(preenchimentoDoAnel(null)).toBe(0);
    expect(preenchimentoDoAnel(-15)).toBe(0);
    expect(preenchimentoDoAnel(41)).toBe(41);
    expect(preenchimentoDoAnel(130)).toBe(100);
    expect(leituraDoAnel(null)).toBe("Taxa de poupança: sem receitas");
    expect(leituraDoAnel(41)).toBe("Taxa de poupança: 41%");
  });

  test("os rótulos do eixo: todos até 6 meses, de 2 em 2 acima, sempre o último", () => {
    const meses = (n: number) =>
      Array.from({ length: n }, (_, i) => mes(`2026-${String(i + 1).padStart(2, "0")}`));
    expect(rotulosDoEixo(meses(6)).map((r) => r.rotulo)).toEqual([
      "jan",
      "fev",
      "mar",
      "abr",
      "mai",
      "jun",
    ]);
    // 7 meses: do último para trás, de 2 em 2 (jul, mai, mar, jan).
    expect(rotulosDoEixo(meses(7)).map((r) => r.rotulo)).toEqual(["jan", "mar", "mai", "jul"]);
    // 12 meses: dez, out, ago, jun, abr, fev.
    expect(rotulosDoEixo(meses(12)).map((r) => r.rotulo)).toEqual([
      "fev",
      "abr",
      "jun",
      "ago",
      "out",
      "dez",
    ]);
    expect(rotulosDoEixo(meses(3)).map((r) => r.posicao)).toEqual([0, 0.5, 1]);
  });

  test("as alturas: a maior barra a 88%, o mínimo das mini-barras a 3", () => {
    const b = (valor: number) => ({
      rotulo: "S",
      intervalo: "",
      valor,
      estado: "passada" as const,
    });
    expect(alturasDasBarrasDeSemana([b(200), b(100), b(0)])).toEqual([88, 44, 0]);
    // Tudo a zero não divide por zero.
    expect(alturasDasBarrasDeSemana([b(0)])).toEqual([0]);
    expect(alturasDasMiniBarras([0, 50, 100])).toEqual([3, 11, 22]);
    expect(alturasDasMiniBarras([0, 0])).toEqual([3, 3]);
  });

  test("o fecho da área desce ao fundo, volta ao início e fecha", () => {
    expect(
      fechoDaArea(
        [
          { x: 0, y: 5 },
          { x: 100, y: 9 },
        ],
        110,
      ),
    ).toBe("L100 110 L0 110Z");
  });
});
