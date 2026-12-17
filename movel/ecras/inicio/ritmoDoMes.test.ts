import { calcularRitmoDoMes, diasNoMes } from "./ritmoDoMes";

describe("ritmoDoMes", () => {
  it("calcula os dias do mês, incluindo fevereiro bissexto", () => {
    expect(diasNoMes("2026-12")).toBe(31);
    expect(diasNoMes("2026-02")).toBe(28);
    expect(diasNoMes("2024-02")).toBe(29);
  });

  it("sem receitas nem despesas devolve null", () => {
    expect(
      calcularRitmoDoMes({ receitas: 0, despesas: 0, mes: "2026-12", hoje: "2026-12-17" }),
    ).toBeNull();
  });

  it("no mês atual mostra o marcador do dia e classifica o ritmo", () => {
    // Dia 17/31 (~54,8%), gasto 50% -> No ritmo do mês
    const bom = calcularRitmoDoMes({
      receitas: 200000,
      despesas: 100000,
      mes: "2026-12",
      hoje: "2026-12-17",
    });
    expect(bom).toMatchObject({
      pctBarra: 50,
      rotulo: "No ritmo do mês · dia 17 de 31",
      detalhe: "50% gasto",
      estourou: false,
    });
    expect(bom?.pctDia).toBeCloseTo((17 / 31) * 100, 3);

    // Dia 10/31 (~32,2%), gasto 75% -> Ritmo acelerado
    const acelerado = calcularRitmoDoMes({
      receitas: 200000,
      despesas: 150000,
      mes: "2026-12",
      hoje: "2026-12-10",
    });
    expect(acelerado?.rotulo).toBe("Ritmo acelerado · dia 10 de 31");
    expect(acelerado?.detalhe).toBe("75% gasto");

    // Despesas > Receitas -> Acima das receitas
    const estourado = calcularRitmoDoMes({
      receitas: 100000,
      despesas: 120000,
      mes: "2026-12",
      hoje: "2026-12-17",
    });
    expect(estourado).toMatchObject({
      pctBarra: 100,
      rotulo: "Acima das receitas · dia 17 de 31",
      detalhe: "120% gasto",
      estourou: true,
    });
  });

  it("em mês passado omite o marcador do dia e mostra percentagem gasta", () => {
    const passado = calcularRitmoDoMes({
      receitas: 200000,
      despesas: 120000,
      mes: "2026-11",
      hoje: "2026-12-17",
    });
    expect(passado).toEqual({
      pctBarra: 60,
      pctDia: null,
      rotulo: "60% das receitas gasto",
      detalhe: null,
      estourou: false,
    });
  });
});
