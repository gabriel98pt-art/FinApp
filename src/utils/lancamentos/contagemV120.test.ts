// Os casos de aceitação da especificação v1.2.0 («Pago», «A pagar» e «Previsto»), com dados
// fictícios.
import { describe, expect, test } from "vitest";
import type {
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  PagamentoFatura,
  Parcela,
  YearMonth,
} from "../../types";
import { CONFIG_PADRAO } from "../../constants/configPadrao";
import { faturasVencidas } from "../cartoes-e-parcelas/compromissos";
import { debitosPendentes, faturasPorConfirmar } from "../cartoes-e-parcelas/debitoAutomatico";
import { calcularFatura, contarFaturas } from "../cartoes-e-parcelas/fatura";
import { montarPagamentoFatura } from "../cartoes-e-parcelas/pagamentosFatura";
import { avisoDeLimiteDaCompra, textoDoAvisoDaCompra } from "../planeamento/avisoOrcamento";
import { statusOrcamentoMes } from "../planeamento/orcamento";
import { cartoesDaConta, dadosDaFatura } from "./contagemCartoes";
import {
  aPagarLinhas,
  previstoDoMes,
  previstoPorCategoria,
  saidasDoMes,
  totalPrevistoDoMes,
  type DadosDeCaixa,
} from "./resumoMensal";

const VEICULO: DadosVeiculo = { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] };
const MES_REAL: YearMonth = "2027-03";
const HOJE = "2027-03-31";

interface Conta {
  despesas?: DespesaCorrente[];
  fixas?: DespesaFixa[];
  parcelas?: Parcela[];
  cfg?: Partial<ConfigConta>;
}

/** «Cartão» de crédito que fecha a 31 e vence a 21 do mês seguinte, e uma conta à ordem. */
function conta({ despesas = [], fixas = [], parcelas = [], cfg = {} }: Conta): DadosDeCaixa {
  const completo: ConfigConta = {
    ...CONFIG_PADRAO,
    contasCartoes: ["Conta", "Cartao"],
    tipoCartao: { Conta: "debit", Cartao: "credit" },
    diaFechamentoFatura: { Cartao: 31 },
    diaVencimentoFatura: { Cartao: 21 },
    ...cfg,
  };
  return {
    despesasCorrentes: despesas,
    despesasFixas: fixas,
    parcelas,
    veiculo: VEICULO,
    cartoes: cartoesDaConta(completo, [], []),
  };
}

let n = 0;
const compra = (
  data: string,
  valor: number,
  categoria = "Restaurantes",
  contaCartao = "Cartao",
): DespesaCorrente => ({
  id: `d${n++}`,
  descricao: "Compra",
  valor,
  data,
  categoria,
  contaCartao,
});

const pagamentos = (porMes: Record<YearMonth, Omit<PagamentoFatura, "id" | "de">[]>) => ({
  Cartao: Object.fromEntries(
    Object.entries(porMes).map(([mes, lista]) => [
      mes,
      { pagamentos: lista.map((p, i) => ({ id: `p${mes}-${i}`, de: "Conta", ...p })) },
    ]),
  ),
});

const pago = (d: DadosDeCaixa, ym: YearMonth) =>
  saidasDoMes(d, ym, MES_REAL, HOJE).reduce((s, x) => s + x.valor, 0);
const aPagar = (d: DadosDeCaixa, ym: YearMonth) => previstoDoMes(d, ym, MES_REAL, HOJE);
const previsto = (d: DadosDeCaixa, ym: YearMonth) => totalPrevistoDoMes(d, ym, MES_REAL, HOJE);
const porCategoria = (d: DadosDeCaixa, ym: YearMonth) =>
  Object.fromEntries(
    [...previstoPorCategoria(d, ym, MES_REAL, HOJE)].map(([c, x]) => [c, x.pago + x.aPagar]),
  );

describe("débito e cartão", () => {
  test("compra em débito conta no dia, no pago e na categoria", () => {
    const d = conta({ despesas: [compra("2026-12-10", 10000, "Restaurantes", "Conta")] });
    expect(pago(d, "2026-12")).toBe(10000);
    expect(porCategoria(d, "2026-12")).toEqual({ Restaurantes: 10000 });
  });

  test("compra no cartão fica logo a pagar e prevista no mês do vencimento", () => {
    const d = conta({ despesas: [compra("2026-12-10", 10000)] });
    expect([pago(d, "2026-12"), previsto(d, "2026-12")]).toEqual([0, 0]);
    expect([pago(d, "2027-01"), aPagar(d, "2027-01"), previsto(d, "2027-01")]).toEqual([
      0, 10000, 10000,
    ]);
  });

  test("o aviso do limite é o do mês do vencimento", () => {
    const antes = conta({ despesas: [compra("2026-12-01", 4000), compra("2026-12-02", 4000)] });
    const aviso = avisoDeLimiteDaCompra(
      antes,
      { Restaurantes: 16000 },
      compra("2026-12-10", 10000),
      "2026-12",
      "2026-12-10",
    )!;
    expect(aviso).toEqual({ categoria: "Restaurantes", mes: "2027-01", usa: 10000, passa: 2000 });
    expect(textoDoAvisoDaCompra(aviso, "EUR")).toContain("em janeiro e passa");
  });

  test("pagar a fatura passa de a pagar para pago sem mexer no previsto", () => {
    const d = conta({
      despesas: [compra("2026-12-10", 10000)],
      cfg: { faturasPagas: pagamentos({ "2027-01": [{ data: "2027-01-21", valor: 10000 }] }) },
    });
    expect([pago(d, "2027-01"), aPagar(d, "2027-01"), previsto(d, "2027-01")]).toEqual([
      10000, 0, 10000,
    ]);
  });

  test("parcelas e fixa no cartão entram nas faturas e só são pagas com a fatura", () => {
    const parcela: Parcela = {
      id: "par",
      descricao: "Sofá",
      categoria: "Casa",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-12",
      diaVencimento: 21,
      cartao: "Cartao",
      autoDebit: true,
      pagoPorMes: {},
    } as unknown as Parcela;
    const fixa = {
      id: "fx",
      descricao: "Internet",
      categoria: "Casa",
      valor: 3000,
      diaVencimento: 5,
      contaCartao: "Cartao",
      pagoPorMes: {},
      inicio: "2026-12",
    } as unknown as DespesaFixa;
    const d = conta({ parcelas: [parcela], fixas: [fixa] });
    for (const mes of ["2027-01", "2027-02", "2027-03"]) {
      expect(aPagar(d, mes)).toBe(13000);
      expect(pago(d, mes)).toBe(0);
    }
  });
});

describe("atraso, mínimo, juros e arredondamento", () => {
  test("a fatura por pagar fica no seu mês, em atraso; paga depois, sai dele", () => {
    const aberta = conta({ despesas: [compra("2026-12-10", 10000)] });
    const vencidas = faturasVencidas(
      dadosDaFatura(aberta, aberta.cartoes!),
      aberta.cartoes!.cfg,
      "2027-02",
    );
    expect(vencidas).toMatchObject([{ mes: "2027-01", valor: 10000, dia: "2027-01-21" }]);
    const paga = conta({
      despesas: [compra("2026-12-10", 10000)],
      cfg: { faturasPagas: pagamentos({ "2027-01": [{ data: "2027-02-03", valor: 10000 }] }) },
    });
    expect([pago(paga, "2027-02"), previsto(paga, "2027-01")]).toEqual([10000, 0]);
  });

  test("pagamento mínimo reparte por categoria e o resto passa de mês", () => {
    const d = conta({
      despesas: [compra("2026-12-05", 60000, "Supermercado"), compra("2026-12-06", 40000)],
      cfg: {
        faturasPagas: pagamentos({ "2027-01": [{ data: "2027-01-21", valor: 20000 }] }),
        faturasAdiadas: { Cartao: { "2027-01": { "2027-02": 80000 } } },
      },
    });
    expect(porCategoria(d, "2027-01")).toEqual({ Supermercado: 12000, Restaurantes: 8000 });
    expect(porCategoria(d, "2027-02")).toEqual({ Supermercado: 48000, Restaurantes: 32000 });
    const janeiro = contarFaturas(
      "Cartao",
      dadosDaFatura(d, d.cartoes!),
      d.cartoes!.cfg,
      "2027-01",
    ).get("2027-01")!;
    expect(janeiro.transferido).toEqual([{ mes: "2027-02", valor: 80000 }]);
  });

  test("parcelar a fatura: cada mês com a sua parte e os juros à parte quando pagos", () => {
    const d = conta({
      despesas: [compra("2026-12-05", 100000)],
      cfg: {
        faturasAdiadas: { Cartao: { "2027-01": { "2027-02": 50000, "2027-03": 50000 } } },
        faturasPagas: pagamentos({
          "2027-02": [{ data: "2027-02-21", valor: 51000, juros: 1000 }],
        }),
      },
    });
    expect([previsto(d, "2027-01"), previsto(d, "2027-03")]).toEqual([0, 50000]);
    expect(pago(d, "2027-02")).toBe(51000);
    expect(porCategoria(d, "2027-02")).toEqual({
      Restaurantes: 50000,
      "Juros e encargos": 1000,
    });
  });

  test("o rateio fecha ao cêntimo", () => {
    const d = conta({
      despesas: [
        compra("2026-12-01", 34, "A"),
        compra("2026-12-02", 33, "B"),
        compra("2026-12-03", 33, "C"),
      ],
      cfg: { faturasPagas: pagamentos({ "2027-01": [{ data: "2027-01-21", valor: 50 }] }) },
    });
    expect([pago(d, "2027-01"), aPagar(d, "2027-01")]).toEqual([50, 50]);
  });
});

describe("estornos", () => {
  test("antes do fecho reduz a própria fatura", () => {
    const d = conta({ despesas: [compra("2026-12-10", 10000), compra("2026-12-20", -4000)] });
    expect(aPagar(d, "2027-01")).toBe(6000);
  });

  test("depois do fecho reduz a fatura seguinte; a sobra passa adiante e o pago nunca é negativo", () => {
    const d = conta({
      despesas: [
        compra("2026-12-10", 10000),
        compra("2027-01-05", -10000),
        compra("2027-01-06", 3000, "Casa"),
        compra("2027-02-06", 9000, "Casa"),
      ],
    });
    expect([aPagar(d, "2027-01"), aPagar(d, "2027-02"), aPagar(d, "2027-03")]).toEqual([
      10000, 0, 2000,
    ]);
    for (const mes of ["2027-01", "2027-02", "2027-03"])
      expect(pago(d, mes)).toBeGreaterThanOrEqual(0);
  });
});

describe("mês do pagamento e consistência", () => {
  test("compra de novembro paga em dezembro aparece só em dezembro", () => {
    const d = conta({
      despesas: [compra("2026-10-30", 10000)],
      cfg: { faturasPagas: pagamentos({ "2026-11": [{ data: "2026-12-05", valor: 10000 }] }) },
    });
    expect([pago(d, "2026-10"), pago(d, "2026-11"), pago(d, "2026-12")]).toEqual([0, 0, 10000]);
  });

  test("fatura de janeiro paga em dezembro sai do previsto de janeiro", () => {
    const d = conta({
      despesas: [compra("2026-12-02", 10000)],
      cfg: { faturasPagas: pagamentos({ "2027-01": [{ data: "2026-12-18", valor: 10000 }] }) },
    });
    expect([previsto(d, "2027-01"), pago(d, "2026-12")]).toEqual([0, 10000]);
  });

  test("o limite soma pago e a pagar e diz quanto é cada um", () => {
    const d = conta({
      despesas: [compra("2027-01-10", 12000, "Restaurantes", "Conta"), compra("2026-12-10", 8000)],
    });
    expect(pago(d, "2027-01")).toBe(12000);
    const [s] = statusOrcamentoMes(
      d.despesasCorrentes,
      [],
      { Restaurantes: 30000 },
      "2027-01",
      MES_REAL,
      HOJE,
      d,
    );
    expect([s.gasto, s.pago, s.aPagar]).toEqual([20000, 12000, 8000]);
  });

  test("repetir a conta dá os mesmos totais", () => {
    const d = conta({ despesas: [compra("2026-12-10", 10000)] });
    expect(porCategoria(d, "2027-01")).toEqual(porCategoria(d, "2027-01"));
  });
});

describe("débito automático, juros e saldo passado", () => {
  const base = () =>
    conta({
      despesas: [compra("2026-12-10", 10000)],
      cfg: { debitoAutomaticoFatura: { Cartao: { de: "Conta", desde: "2027-01" } } },
    });
  const lida = (d: DadosDeCaixa) => [d.cartoes!.cfg, dadosDaFatura(d, d.cartoes!)] as const;

  test("só há débito a partir do vencimento, uma vez, e não depois de «Não foi debitado»", () => {
    const [cfg, dados] = lida(base());
    expect(debitosPendentes(cfg, dados, "2027-01-20")).toEqual([]);
    expect(debitosPendentes(cfg, dados, "2027-01-21")).toEqual([
      {
        cartao: "Cartao",
        mes: "2027-01",
        data: "2027-01-21",
        valor: 10000,
        de: "Conta",
        id: "auto_Cartao_2027-01",
      },
    ]);
    expect(
      debitosPendentes(
        { ...cfg, debitoFalhado: { Cartao: { "2027-01": true } } },
        dados,
        "2027-01-21",
      ),
    ).toEqual([]);
  });

  test("faturas vencidas sem pagamento pedem confirmação", () => {
    const [cfg, dados] = lida(base());
    expect(faturasPorConfirmar(cfg, dados, "2027-03-31")).toEqual([
      { cartao: "Cartao", mes: "2027-01", data: "2027-01-21", valor: 10000 },
    ]);
  });

  test("os juros não abatem o saldo; o saldo passado sai do devido", () => {
    const d = base();
    const [cfg, dados] = lida(d);
    const montado = montarPagamentoFatura(
      {
        cartao: "Cartao",
        mes: "2027-01",
        valor: 5100,
        juros: 100,
        de: "Conta",
        data: "2027-01-21",
        pagamentosAtuais: [],
        devido: 10000,
        parcelas: [],
      },
      () => "x",
    );
    expect(montado.pagamentos[0]).toMatchObject({ valor: 5100, juros: 100 });
    const depois = {
      ...cfg,
      faturasPagas: { Cartao: { "2027-01": { pagamentos: montado.pagamentos } } },
      faturasAdiadas: { Cartao: { "2027-01": { "2027-02": 5000 } } },
    };
    expect(calcularFatura("Cartao", "2027-01", dados, depois)).toMatchObject({
      devido: 5000,
      pago: 5000,
      restante: 0,
    });
    expect(calcularFatura("Cartao", "2027-02", dados, depois).restante).toBe(5000);
  });
});

describe("parcela fora da fatura e sem dia próprio", () => {
  const parcela = (cartao?: string): Parcela => ({
    id: "p1",
    descricao: "Portátil",
    total: 30000,
    numParcelas: 3,
    primeiroMes: "2027-03",
    pagoPorMes: {},
    cartao,
  });
  const datas = (p: Parcela) =>
    aPagarLinhas(conta({ parcelas: [p] }), "2027-03", MES_REAL, "2027-03-19").map((l) => l.data);

  test("no cartão de crédito, vence no dia do cartão (não no dia 1)", () => {
    expect(datas(parcela("Cartao"))).toEqual(["2027-03-21"]);
  });

  test("sem cartão ou a débito, só atrasa depois do fim do mês", () => {
    expect(datas(parcela())).toEqual(["2027-03-31"]);
    expect(datas(parcela("Conta"))).toEqual(["2027-03-31"]);
  });
});

describe("conta fixa sem dia de vencimento", () => {
  test("geral ou de veículo, só atrasa depois do fim do mês", () => {
    const fixa: DespesaFixa = {
      id: "f1",
      descricao: "Renda",
      valor: 50000,
      categoria: "Casa",
      contaCartao: "Conta",
      pagoPorMes: {},
    };
    const d = conta({ fixas: [fixa] });
    d.veiculo = { ...VEICULO, despesasFixas: [{ ...fixa, id: "v1" }] };
    const linhas = aPagarLinhas(d, "2027-03", MES_REAL, "2027-03-19");
    expect(linhas.map((l) => l.data)).toEqual(["2027-03-31", "2027-03-31"]);
  });
});
