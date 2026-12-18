// Os quatro cenários da diferença entre o total do Início e o do Extrato (18/12/2026).
import { describe, expect, test } from "vitest";
import type { DadosVeiculo, DespesaCorrente, DespesaFixa, Parcela } from "../../types";
import { despesaPorCategoriaRegistradaMes, totalDasFatias } from "./despesaPorCategoria";
import { kpisDeDespesas } from "./kpisDeLista";
import { despesaRegistradaMes, previstoDoMes, saidasDoMes } from "./resumoMensal";

const semVeiculo: DadosVeiculo = {
  cargas: [],
  despesas: [],
  despesasFixas: [],
  quilometragem: [],
};
const tv: Parcela = {
  id: "p1",
  descricao: "TV",
  total: 30000,
  numParcelas: 3,
  primeiroMes: "2026-10",
  categoria: "Compras",
  cartao: "visa",
  autoDebit: true,
  diaVencimento: 10,
  pagoPorMes: {},
};
const renda: DespesaFixa = {
  id: "f1",
  descricao: "Renda",
  valor: 50000,
  categoria: "Casa",
  pagoPorMes: {},
};
const MES = "2026-12";
const HOJE = "2026-12-18";

function contas(
  d: { despesas?: DespesaCorrente[]; fixas?: DespesaFixa[]; parcelas?: Parcela[] },
  ym: `${number}-${number}` = MES,
) {
  const despesas = d.despesas ?? [];
  const fixas = d.fixas ?? [];
  const parcelas = d.parcelas ?? [];
  const caixa = {
    despesasCorrentes: despesas,
    despesasFixas: fixas,
    parcelas,
    veiculo: semVeiculo,
  };
  const inicio = despesaRegistradaMes(despesas, fixas, semVeiculo, ym, MES, HOJE, parcelas);
  const extrato = kpisDeDespesas({
    despesas,
    despesasFixas: fixas,
    parcelas,
    veiculo: semVeiculo,
    orcamentos: {},
    mes: ym,
    mesReal: MES,
    hoje: HOJE,
  });
  const donut = totalDasFatias(
    despesaPorCategoriaRegistradaMes(despesas, fixas, semVeiculo, ym, MES, HOJE, parcelas),
  );
  // Início, quadro e rodapé do Extrato e donut: sempre o mesmo número.
  expect([extrato.totalKpi, extrato.totalLista, donut]).toEqual([inicio, inicio, inicio]);
  return {
    total: inicio,
    previsto: previstoDoMes(caixa, ym, MES, HOJE),
    saidas: saidasDoMes(caixa, ym, MES, HOJE),
  };
}

const espelhoDaTv = (extra: Partial<DespesaCorrente>): DespesaCorrente => ({
  id: "e1",
  descricao: "TV",
  valor: 10000,
  data: "2026-12-05",
  categoria: "Compras",
  origem: "parc",
  parcelaId: "p1",
  parcelaMes: "2026-12",
  ...extra,
});

describe("1. parcela em débito automático sem lançamento", () => {
  test("vencida entra no total, no dia do vencimento", () => {
    const r = contas({ parcelas: [tv] });
    expect(r.total).toBe(10000);
    expect(r.previsto).toBe(0);
    expect(r.saidas).toMatchObject([{ tipo: "parcela", data: "2026-12-10" }]);
  });

  test("por vencer fica só no previsto", () => {
    const r = contas({ parcelas: [{ ...tv, diaVencimento: 25 }] });
    expect(r).toMatchObject({ total: 0, previsto: 10000 });
  });

  test("sem débito automático, só a marca de pago não põe dinheiro a sair", () => {
    const manual = { ...tv, autoDebit: false, pagoPorMes: { "2026-12": true as const } };
    expect(contas({ parcelas: [manual] })).toMatchObject({ total: 0, previsto: 0 });
  });

  test("a web (congelada) só conta as parcelas com lançamento", () => {
    expect(despesaRegistradaMes([], [], semVeiculo, MES, MES, HOJE, [tv])).toBeGreaterThan(0);
    expect(despesaRegistradaMes([], [], semVeiculo, MES, MES, HOJE, [tv], true)).toBe(0);
  });

  test("com lançamento gravado conta uma vez", () => {
    const r = contas({
      despesas: [espelhoDaTv({})],
      parcelas: [{ ...tv, pagoPorMes: { "2026-12": "fatura" } }],
    });
    expect(r).toMatchObject({ total: 10000, previsto: 0 });
  });

  test("pagamento parcial da fatura: conta o que saiu, o resto é previsto", () => {
    const r = contas({
      despesas: [espelhoDaTv({ valor: 4000, fatPagId: "x" })],
      parcelas: [tv],
    });
    expect(r).toMatchObject({ total: 4000, previsto: 6000 });
  });

  test("liquidação antecipada: os meses liquidados não voltam a contar", () => {
    const quit = espelhoDaTv({
      valor: 20000,
      data: "2026-11-20",
      parcelaMes: "quit",
      mesesQuitados: ["2026-11", "2026-12"],
    });
    const p = { ...tv, pagoPorMes: { "2026-11": true, "2026-12": true } as const };
    expect(contas({ despesas: [quit], parcelas: [p] })).toMatchObject({ total: 0, previsto: 0 });
    expect(contas({ despesas: [quit], parcelas: [p] }, "2026-11").total).toBe(20000);
    // Liquidação antiga, sem a lista de meses.
    const antiga = { ...quit, mesesQuitados: undefined };
    expect(contas({ despesas: [antiga], parcelas: [p] }).total).toBe(0);
    expect(contas({ despesas: [antiga], parcelas: [tv] }).total).toBe(10000);
  });

  test("mês dividido no cartão: a parcela original e o seu lançamento não somam", () => {
    const fatia: Parcela = {
      ...tv,
      id: "p2",
      primeiroMes: "2026-12",
      numParcelas: 2,
      total: 10000,
      divisaoDeParcela: "p1",
      divisaoDeMes: "2026-12",
    };
    const r = contas({ despesas: [espelhoDaTv({})], parcelas: [tv, fatia] });
    expect(r.total).toBe(5000);
    expect(r.previsto).toBe(0);
  });
});

describe("2. conta de um mês paga no seguinte", () => {
  const pagaTarde: DespesaCorrente = {
    id: "e2",
    descricao: "Renda",
    valor: 50000,
    data: "2026-12-02",
    categoria: "Casa",
    origem: "fixa",
    fixaId: "f1",
    fixaMes: "2026-11",
  };
  const fixa = { ...renda, pagoPorMes: { "2026-11": true as const } };

  test("conta no mês em que o dinheiro saiu", () => {
    expect(contas({ despesas: [pagaTarde], fixas: [fixa] }, "2026-11")).toMatchObject({
      total: 0,
      previsto: 0,
    });
    expect(contas({ despesas: [pagaTarde], fixas: [fixa] })).toMatchObject({
      total: 50000,
      previsto: 50000,
    });
  });

  test("o mesmo com uma parcela", () => {
    const tarde = espelhoDaTv({ data: "2026-12-02", parcelaMes: "2026-11" });
    const p = { ...tv, autoDebit: false, pagoPorMes: { "2026-11": true as const } };
    expect(contas({ despesas: [tarde], parcelas: [p] }, "2026-11").total).toBe(0);
    expect(contas({ despesas: [tarde], parcelas: [p] })).toMatchObject({
      total: 10000,
      previsto: 10000,
    });
  });
});

describe("3. meses passados e futuros", () => {
  const manual = { ...tv, autoDebit: false };

  test("passado sem pagar: nada saiu, tudo é previsto", () => {
    const r = contas({ fixas: [renda], parcelas: [manual] }, "2026-11");
    expect(r).toMatchObject({ total: 0, previsto: 60000 });
  });

  test("futuro: mesmo com débito automático, só previsto", () => {
    const p = { ...tv, numParcelas: 6, total: 60000 };
    const r = contas({ fixas: [renda], parcelas: [p] }, "2027-01");
    expect(r).toMatchObject({ total: 0, previsto: 60000 });
  });

  test("passado em débito automático: saiu", () => {
    expect(contas({ parcelas: [tv] }, "2026-11")).toMatchObject({ total: 10000, previsto: 0 });
  });
});

test("4. quadro e rodapé do Extrato somam o mesmo, com todos os tipos de saída", () => {
  const debito = { ...renda, id: "f2", autoDebit: true, contaCartao: "visa", diaVencimento: 5 };
  const r = contas({
    despesas: [
      { id: "d1", descricao: "Café", valor: 100, data: "2026-12-01", categoria: "Alimentação" },
      {
        id: "d2",
        descricao: "Fatura",
        valor: 999,
        data: "2026-12-01",
        categoria: "Cartão",
        origem: "fat",
      },
    ],
    fixas: [renda, debito],
    parcelas: [tv],
  });
  expect(r).toMatchObject({ total: 100 + 50000 + 10000, previsto: 50000 });
});
