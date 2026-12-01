import type { DespesaCorrente, Parcela } from "@partilhado/types";
import {
  impressEspelhoSetembro,
  impressFatia,
  impressOriginal,
} from "@partilhado/testes/divisaoImpress";
import {
  ehFatia,
  faturaJaComPagamentos,
  mesDividido,
  mesParaDividir,
  montarDesfazerDivisao,
  montarDivisao,
  resumoDaDivisao,
  valoresIniciaisDaDivisao,
} from "./divisaoParcela";

const AB = "AB Gold (C)";
const tipoCartao = { [AB]: "credit", "Conta (D)": "debit" } as const;
/** A Impress antes de dividir: setembro pago no AB Gold, sem fatia nenhuma. */
const espelhoNoAB: DespesaCorrente = { ...impressEspelhoSetembro, contaCartao: AB };
const conta = { parcelas: [impressOriginal], despesas: [espelhoNoAB], tipoCartao };
const entrada = {
  original: impressOriginal,
  mes: "2026-09",
  cartao: AB,
  vezes: 3,
  valorCada: 6172,
  primeiroMes: "2026-10",
};

/** Nenhum valor `undefined` em lado nenhum: o RTDB recusa-o. */
const semIndefinidos = (v: unknown): boolean =>
  v !== undefined &&
  (v === null || typeof v !== "object" || Object.values(v as object).every(semIndefinidos));

describe("mesParaDividir", () => {
  it("o último mês pago à mão, com o seu lançamento", () => {
    expect(mesParaDividir(impressOriginal, [impressOriginal], [espelhoNoAB])).toBe("2026-09");
  });

  it("nada quando o mês já está dividido, sem lançamento, ou é uma fatia", () => {
    expect(mesParaDividir(impressOriginal, [impressOriginal, impressFatia], [espelhoNoAB])).toBe(
      null,
    );
    expect(mesParaDividir(impressOriginal, [impressOriginal], [])).toBe(null);
    expect(mesParaDividir(impressFatia, [impressFatia], [])).toBe(null);
  });

  it("um lançamento de pagamento parcial de fatura não conta", () => {
    const parcial = { ...espelhoNoAB, fatPagId: "pg1" };
    expect(mesParaDividir(impressOriginal, [impressOriginal], [parcial])).toBe(null);
  });

  it("um mês pago pela fatura não se divide", () => {
    const pelaFatura: Parcela = { ...impressOriginal, pagoPorMes: { "2026-09": "fatura" } };
    expect(mesParaDividir(pelaFatura, [pelaFatura], [espelhoNoAB])).toBe(null);
  });
});

describe("montarDivisao", () => {
  it("o caso da Impress: a fatia no AB Gold e o lançamento sem cartão, num só pacote", () => {
    const r = montarDivisao(entrada, conta, "novo");
    if (!r.ok) throw new Error(r.erro);
    expect(r.patch).toEqual({
      "parcelas/novo": {
        id: "novo",
        descricao: "Impress parcela setembro",
        total: 18516,
        numParcelas: 3,
        primeiroMes: "2026-10",
        categoria: "Saúde",
        cartao: AB,
        autoDebit: true,
        pagoPorMes: {},
        divisaoDeParcela: "impress",
        divisaoDeMes: "2026-09",
      },
      "despesasCorrentes/esp-impress-09/contaCartao": null,
    });
    expect(semIndefinidos(r.patch)).toBe(true);
  });

  it("sem categoria na original, a fatia fica em Parcelas", () => {
    const semCategoria: Parcela = { ...impressOriginal, categoria: undefined };
    const r = montarDivisao({ ...entrada, original: semCategoria }, conta, "novo");
    expect(r.ok && r.fatia.categoria).toBe("Parcelas");
  });

  it.each([
    ["uma fatia", { original: impressFatia }, "Esta parcela já é a divisão de outra."],
    ["um mês por pagar", { mes: "2026-10" }, "Só se divide um mês já pago, com o seu lançamento."],
    ["um cartão de débito", { cartao: "Conta (D)" }, "Escolha um cartão de crédito."],
    ["1 vez", { vezes: 1 }, "Divida em 2 a 120 vezes."],
    ["121 vezes", { vezes: 121 }, "Divida em 2 a 120 vezes."],
    ["vezes partidas", { vezes: 2.5 }, "Divida em 2 a 120 vezes."],
    ["sem valor", { valorCada: null }, "Escreva o valor de cada vez."],
    ["valor zero", { valorCada: 0 }, "Escreva o valor de cada vez."],
    ["sem primeiro mês", { primeiroMes: "" }, "Escolha o primeiro mês."],
  ])("recusa %s", (_nome, muda, erro) => {
    expect(montarDivisao({ ...entrada, ...muda }, conta, "novo")).toEqual({ ok: false, erro });
  });

  it("recusa um mês já dividido", () => {
    const r = montarDivisao(entrada, { ...conta, parcelas: [impressOriginal, impressFatia] }, "n");
    expect(r).toEqual({ ok: false, erro: "Este mês já está dividido." });
  });
});

describe("o que a folha mostra", () => {
  it("o resumo: 3 x 61,72 = 185,16, juros 3,13", () => {
    expect(resumoDaDivisao(3, 6172, 18203)).toEqual({ total: 18516, juros: 313 });
    expect(resumoDaDivisao(3, 6000, 18203)).toEqual({ total: 18000, juros: 0 });
    expect(resumoDaDivisao(1, 6172, 18203)).toBe(null);
    expect(resumoDaDivisao(3, null, 18203)).toBe(null);
  });

  it("abre no cartão do lançamento, em 3 vezes, a partir do mês seguinte", () => {
    const cfg = { contasCartoes: ["Conta (D)", AB], tipoCartao };
    expect(valoresIniciaisDaDivisao(espelhoNoAB, "2026-09", cfg)).toEqual({
      cartao: AB,
      vezes: 3,
      valorCada: 6068,
      primeiroMes: "2026-10",
    });
    // Lançamento sem cartão de crédito: o primeiro cartão de crédito.
    expect(valoresIniciaisDaDivisao(impressEspelhoSetembro, "2026-12", cfg).primeiroMes).toBe(
      "2027-01",
    );
    expect(valoresIniciaisDaDivisao(impressEspelhoSetembro, "2026-09", cfg).cartao).toBe(AB);
  });

  it("avisa se a fatura do ciclo do lançamento já tem pagamentos", () => {
    // Pago a 15/09 no AB Gold (sem fecho): ciclo de setembro, fatura de outubro.
    const pago = {
      diaFechamentoFatura: {},
      faturasPagas: { [AB]: { "2026-10": { pagamentos: [{ id: "p", data: "", valor: 1 }] } } },
    };
    expect(faturaJaComPagamentos(espelhoNoAB, pago)).toEqual({ cartao: AB, mesFatura: "2026-10" });
    expect(faturaJaComPagamentos(espelhoNoAB, { diaFechamentoFatura: {}, faturasPagas: {} })).toBe(
      null,
    );
    expect(faturaJaComPagamentos(impressEspelhoSetembro, pago)).toBe(null);
  });
});

describe("montarDesfazerDivisao", () => {
  const dividida = {
    parcelas: [impressOriginal, impressFatia],
    despesas: [impressEspelhoSetembro],
  };

  it("apaga a fatia e devolve ao lançamento o cartão por omissão (aqui nenhum)", () => {
    expect(montarDesfazerDivisao(impressFatia, dividida, "2026-09", "2026-09-20")).toEqual({
      ok: true,
      patch: {
        "parcelas/impress-set": null,
        "despesasCorrentes/esp-impress-09/contaCartao": null,
      },
    });
  });

  it("a original paga no cartão (sem débito direto): o lançamento volta a esse cartão", () => {
    const comCartao = { ...impressOriginal, cartao: AB };
    const r = montarDesfazerDivisao(
      impressFatia,
      { ...dividida, parcelas: [comCartao, impressFatia] },
      "2026-09",
      "2026-09-20",
    );
    expect(r.ok && r.patch["despesasCorrentes/esp-impress-09/contaCartao"]).toBe(AB);
  });

  it("bloqueado com um mês da fatia pago, marcado ou já cobrado no cartão", () => {
    const marcado = { ...impressFatia, pagoPorMes: { "2026-10": true } };
    expect(montarDesfazerDivisao(marcado, dividida, "2026-09", "2026-09-20").ok).toBe(false);
    // Em novembro, outubro já saiu do cartão em débito direto.
    expect(montarDesfazerDivisao(impressFatia, dividida, "2026-11", "2026-11-02").ok).toBe(false);
  });

  it("bloqueado sem a original ou numa parcela que não é fatia", () => {
    const semOriginal = { parcelas: [impressFatia], despesas: [] };
    expect(montarDesfazerDivisao(impressFatia, semOriginal, "2026-09", "2026-09-20")).toEqual({
      ok: false,
      erro: "A parcela original já não existe.",
    });
    expect(montarDesfazerDivisao(impressOriginal, dividida, "2026-09", "2026-09-20").ok).toBe(
      false,
    );
  });
});

describe("ehFatia e mesDividido", () => {
  it("só com a ligação válida", () => {
    expect(ehFatia(impressFatia)).toBe(true);
    expect(ehFatia(impressOriginal)).toBe(false);
    expect(ehFatia({ ...impressFatia, divisaoDeMes: "setembro" })).toBe(false);
    expect(mesDividido(impressOriginal, "2026-09", [impressFatia])).toBe(true);
    expect(mesDividido(impressOriginal, "2026-10", [impressFatia])).toBe(false);
  });
});
