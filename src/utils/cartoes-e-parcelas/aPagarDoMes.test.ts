import { describe, expect, test } from "vitest";
import type { ConfigConta, DespesaCorrente, DespesaFixa, Parcela } from "../../types";
import { kpisDeDespesas } from "../lancamentos/kpisDeLista";
import { aPagarDoMes, aPagarEsteMes } from "./compromissos";
import { montarDadosFatura } from "./fatura";

// Cartão que fecha a 31 e vence a 21 do mês seguinte: o que é de dezembro só se paga a 21/01.
const cfg = {
  contasCartoes: ["c", "banco"],
  tipoCartao: { c: "credit", banco: "debit" },
  diaFechamentoFatura: { c: 31 },
  diaVencimentoFatura: { c: 21 },
  orcamentos: {},
} as unknown as ConfigConta;
const veiculo = { cargas: [], despesas: [], despesasFixas: [] } as never;
const MES = "2026-12";
const HOJE = "2026-12-18";

const fixa = (id: string, valor: number, contaCartao: string, dia: number) =>
  ({
    id,
    descricao: id,
    valor,
    contaCartao,
    autoDebit: true,
    diaVencimento: dia,
    inicio: "2026-12",
    pagoPorMes: {},
  }) as unknown as DespesaFixa;
const compra = {
  id: "d",
  descricao: "compra",
  valor: 500,
  data: "2026-12-10",
  categoria: "x",
  contaCartao: "c",
} as DespesaCorrente;
const parcela = {
  id: "p",
  descricao: "tv",
  cartao: "c",
  autoDebit: true,
  diaVencimento: 28,
  numParcelas: 3,
  total: 900,
  primeiroMes: "2026-12",
  pagoPorMes: {},
} as unknown as Parcela;

const despesas = [compra];
const despesasFixas = [fixa("cartao", 2000, "c", 28), fixa("conta", 7000, "banco", 28)];
const parcelas = [parcela];
const dados = montarDadosFatura({
  despesas,
  despesasFixas,
  parcelas,
  veiculo,
  transferencias: [],
  receitas: [],
});
const caixa = { despesasCorrentes: despesas, despesasFixas, veiculo, parcelas };
const aPagar = (ym: `${number}-${number}`) => aPagarDoMes(caixa, dados, cfg, ym, MES, HOJE);

describe("fatura que fecha a 31 e vence a 21 do mês seguinte", () => {
  test("em dezembro o «a pagar» não leva nada da fatura de janeiro", () => {
    expect(aPagar("2026-12")).toBe(7000);
  });

  test("em janeiro, onde vence, leva-a inteira", () => {
    // Compra 500 + fixa 2000 + parcela 300 de dezembro, e a fixa de janeiro na conta à ordem.
    expect(aPagar("2027-01")).toBe(2800 + 7000);
  });

  test("Extrato e «A pagar este mês» do Início dizem o mesmo", () => {
    const k = kpisDeDespesas({
      despesas,
      despesasFixas,
      parcelas,
      veiculo,
      orcamentos: {},
      mes: MES,
      mesReal: MES,
      hoje: HOJE,
      cartoes: { dados, cfg },
    });
    expect(k.previsto).toBe(aPagarEsteMes(dados, cfg, MES, HOJE).total);
  });
});
