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

  test("no cartão de crédito, vence com a fatura", () => {
    const d = conta({ parcelas: [parcela("Cartao")] });
    expect(aPagarLinhas(d, "2027-04", MES_REAL, "2027-03-19").map((l) => l.data)).toEqual([
      "2027-04-21",
    ]);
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

describe("parcela no cartão sem débito direto entra na fatura", () => {
  // Fecha a 2 e vence a 9: a fatura de janeiro cobra 3/12 a 2/01 e a parcela de janeiro.
  const tv = (extra: Partial<Parcela> = {}): Parcela => ({
    id: "tv",
    descricao: "TV",
    total: 30000,
    numParcelas: 3,
    primeiroMes: "2027-01",
    categoria: "Casa",
    cartao: "Cartao",
    pagoPorMes: {},
    ...extra,
  });
  const base = (
    cfg: Partial<ConfigConta> = {},
    parcelas = [tv()],
    outras: DespesaCorrente[] = [],
  ) =>
    conta({
      despesas: [compra("2026-12-10", 20000), ...outras],
      parcelas,
      cfg: {
        diaFechamentoFatura: { Cartao: 2 },
        diaVencimentoFatura: { Cartao: 9 },
        ...cfg,
      },
    });
  const janeiro = (d: DadosDeCaixa) => aPagarLinhas(d, "2027-01", MES_REAL, "2027-01-05");
  const espelho = (data: string): DespesaCorrente => ({
    id: "m1",
    descricao: "TV",
    valor: 10000,
    data,
    categoria: "Casa",
    contaCartao: "Cartao",
    origem: "parc",
    parcelaId: "tv",
    parcelaMes: "2027-01",
  });

  test("uma única fatura de 300 € em «A pagar», com a TV no detalhe", () => {
    const d = base();
    expect(new Set(janeiro(d).map((l) => l.refId))).toEqual(new Set(["Cartao|2027-01"]));
    expect(aPagar(d, "2027-01")).toBe(30000);
    expect(previsto(d, "2027-01")).toBe(30000);
    const f = contarFaturas("Cartao", dadosDaFatura(d, d.cartoes!), d.cartoes!.cfg, "2027-01");
    expect(f.get("2027-01")!.itens.map((i) => i.titulo)).toContain("TV (1/3)");
  });

  test("pagar 150 €: 150 pagos (50 da TV) e 150 em aberto; o saldo passa para fevereiro", () => {
    const faturasPagas = pagamentos({ "2027-01": [{ data: "2027-01-09", valor: 15000 }] });
    const d = base({ faturasPagas });
    expect(pago(d, "2027-01")).toBe(15000);
    expect(aPagar(d, "2027-01")).toBe(15000);
    expect(porCategoria(d, "2027-01")).toEqual({ Restaurantes: 20000, Casa: 10000 });
    expect(
      saidasDoMes(d, "2027-01", MES_REAL, HOJE).find((x) => x.categoria === "Casa")?.valor,
    ).toBe(5000);
    const passado = base({
      faturasPagas,
      faturasAdiadas: { Cartao: { "2027-01": { "2027-02": 15000 } } },
    });
    expect(previsto(passado, "2027-01")).toBe(15000);
    // 150 do saldo mais a parcela de fevereiro.
    expect(previsto(passado, "2027-02")).toBe(25000);
  });

  test.each(["2027-01-02", "2027-01-05"])(
    "marcada como paga à mão no próprio cartão (%s): conta uma só vez, na fatura do seu mês",
    (data) => {
      const d = base({}, [tv({ pagoPorMes: { "2027-01": true } })], [espelho(data)]);
      expect(aPagar(d, "2027-01")).toBe(30000);
      // Fevereiro só tem a 2.ª parcela.
      expect(aPagar(d, "2027-02")).toBe(10000);
    },
  );

  test.each([30000, 15000])(
    "marcada à mão depois do fecho e a fatura paga a seguir (%i): continua na sua fatura",
    (valor) => {
      const faturasPagas = pagamentos({ "2027-01": [{ data: "2027-01-09", valor }] });
      const d = base(
        { faturasPagas },
        [tv({ pagoPorMes: { "2027-01": true } })],
        [espelho("2027-01-05")],
      );
      expect(previsto(d, "2027-01")).toBe(30000);
      expect(aPagar(d, "2027-01")).toBe(30000 - valor);
      // Fevereiro só tem a 2.ª parcela.
      expect(aPagar(d, "2027-02")).toBe(10000);
    },
  );

  const chavePush = (criado: string) => {
    let t = Date.parse(criado);
    let prefixo = "";
    for (let i = 0; i < 8; i++, t = Math.floor(t / 64))
      prefixo =
        "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz"[t % 64] + prefixo;
    return `${prefixo}aaaaaaaaaaaa`;
  };
  const pagaFevereiro = (id: string) => {
    const d = base(
      {
        faturasPagas: {
          Cartao: {
            "2027-02": { pagamentos: [{ id, data: "2026-12-19", valor: 20000, de: "Conta" }] },
          },
        },
      },
      [tv({ pagoPorMes: { "2027-01": true } })],
      [espelho("2027-01-05")],
    );
    return [aPagar(d, "2027-01"), aPagar(d, "2027-02")];
  };

  test.each([chavePush("2026-12-01T10:00:00Z"), "legado-0", "1764583200000"])(
    "lançamento noutra fatura já paga com a regra antiga fica como estava (%s)",
    (id) => {
      // Fevereiro: 2.ª parcela + o lançamento, já cobertos pelos 200 pagos.
      expect(pagaFevereiro(id)).toEqual([20000, 0]);
    },
  );

  test.each([chavePush("2027-01-09T10:00:00Z"), "mig_Cartao_2027-02", "auto_Cartao_2027-02"])(
    "um registo feito depois, mesmo com data atrasada, não muda a fatura da parcela (%s)",
    (id) => {
      // A parcela continua em janeiro; os 200 pagos abatem só a 2.ª parcela.
      expect(pagaFevereiro(id)).toEqual([30000, 0]);
    },
  );

  test("marcada como paga por outra conta continua fora da fatura", () => {
    const fora = { ...espelho("2027-01-05"), contaCartao: "Conta" };
    const d = base({}, [tv({ pagoPorMes: { "2027-01": true } })], [fora]);
    expect(aPagar(d, "2027-01")).toBe(20000);
    expect(pago(d, "2027-01")).toBe(10000);
  });

  test("pagar a fatura toda quita a parcela sem lançamento a duplicar", () => {
    const d = base();
    const cfg = d.cartoes!.cfg;
    const montado = montarPagamentoFatura(
      {
        cartao: "Cartao",
        mes: "2027-01",
        valor: 30000,
        de: "Conta",
        data: "2027-01-09",
        pagamentosAtuais: [],
        devido: 30000,
        parcelas: d.parcelas!,
        despesas: d.despesasCorrentes,
        diaFechamento: 2,
        diaVencimento: 9,
      },
      (p) => p ?? "pg",
    );
    expect(montado.parcelas[0]!.pagoPorMes["2027-01"]).toBe("fatura");
    const depois = {
      ...d,
      despesasCorrentes: montado.despesas,
      parcelas: montado.parcelas,
      cartoes: cartoesDaConta(
        { ...cfg, faturasPagas: { Cartao: { "2027-01": { pagamentos: montado.pagamentos } } } },
        [],
        [],
      ),
    };
    expect(pago(depois, "2027-01")).toBe(30000);
    expect(aPagar(depois, "2027-01")).toBe(0);
  });
});
