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
  montarApagarFatia,
  montarDesfazerDivisao,
  montarDivisao,
  resumoDaDivisao,
  valoresIniciaisDaDivisao,
} from "./divisaoParcela";

const AB = "AB Gold (C)";
const tipoCartao = { [AB]: "credit", "Conta (D)": "debit" } as const;
/** A Impress antes de dividir: setembro pago no AB Gold, sem fatia nenhuma. */
const espelhoNoAB: DespesaCorrente = { ...impressEspelhoSetembro, contaCartao: AB };
const conta = {
  parcelas: [impressOriginal],
  despesas: [espelhoNoAB],
  tipoCartao,
  mesAtual: "2026-09",
};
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
  it("o último mês pago à mão com um cartão de crédito, com o seu lançamento", () => {
    expect(mesParaDividir(impressOriginal, [impressOriginal], [espelhoNoAB], tipoCartao)).toBe(
      "2026-09",
    );
  });

  it("nada quando o mês já está dividido, sem lançamento, ou é uma fatia", () => {
    const divididas = [impressOriginal, impressFatia];
    expect(mesParaDividir(impressOriginal, divididas, [espelhoNoAB], tipoCartao)).toBe(null);
    expect(mesParaDividir(impressOriginal, [impressOriginal], [], tipoCartao)).toBe(null);
    expect(mesParaDividir(impressFatia, [impressFatia], [], tipoCartao)).toBe(null);
  });

  it("nada quando o mês foi pago por uma conta à ordem ou sem cartão", () => {
    const naConta = { ...espelhoNoAB, contaCartao: "Conta (D)" };
    expect(mesParaDividir(impressOriginal, [impressOriginal], [naConta], tipoCartao)).toBe(null);
    const semCartao = [impressEspelhoSetembro];
    expect(mesParaDividir(impressOriginal, [impressOriginal], semCartao, tipoCartao)).toBe(null);
  });

  it("um lançamento de pagamento parcial de fatura não conta", () => {
    const parcial = { ...espelhoNoAB, fatPagId: "pg1" };
    expect(mesParaDividir(impressOriginal, [impressOriginal], [parcial], tipoCartao)).toBe(null);
  });

  it("um mês pago pela fatura não se divide", () => {
    const pelaFatura: Parcela = { ...impressOriginal, pagoPorMes: { "2026-09": "fatura" } };
    expect(mesParaDividir(pelaFatura, [pelaFatura], [espelhoNoAB], tipoCartao)).toBe(null);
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

  it("o primeiro mês pode ser o de hoje, nunca um que já passou", () => {
    expect(montarDivisao({ ...entrada, primeiroMes: "2026-09" }, conta, "n").ok).toBe(true);
    expect(montarDivisao({ ...entrada, primeiroMes: "2026-08" }, conta, "n")).toEqual({
      ok: false,
      erro: "O primeiro mês já passou. Escolha este mês ou um dos seguintes.",
    });
  });

  it.each([
    ["uma fatia", { original: impressFatia }, "Esta parcela já é a divisão de outra."],
    [
      "um mês por pagar",
      { mes: "2026-10" },
      "Só se divide um mês já pago com um cartão de crédito, com o seu lançamento.",
    ],
    ["outro cartão", { cartao: "Outro (C)" }, "Divide-se no cartão com que este mês foi pago."],
    ["1 vez", { vezes: 1 }, "Divida em 2 a 120 vezes."],
    ["121 vezes", { vezes: 121 }, "Divida em 2 a 120 vezes."],
    ["vezes partidas", { vezes: 2.5 }, "Divida em 2 a 120 vezes."],
    ["sem valor", { valorCada: null }, "Escreva o valor de cada vez."],
    ["valor zero", { valorCada: 0 }, "Escreva o valor de cada vez."],
    ["sem primeiro mês", { primeiroMes: "" }, "Escolha o primeiro mês."],
  ])("recusa %s", (_nome, muda, erro) => {
    expect(montarDivisao({ ...entrada, ...muda }, conta, "novo")).toEqual({ ok: false, erro });
  });

  it("recusa um mês pago por uma conta à ordem: o saldo dela subia sem razão", () => {
    const naConta = { ...espelhoNoAB, contaCartao: "Conta (D)" };
    const r = montarDivisao({ ...entrada, cartao: AB }, { ...conta, despesas: [naConta] }, "n");
    expect(r).toEqual({
      ok: false,
      erro: "Só se divide um mês já pago com um cartão de crédito, com o seu lançamento.",
    });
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
    expect(valoresIniciaisDaDivisao(espelhoNoAB, "2026-09", "2026-09")).toEqual({
      cartao: AB,
      vezes: 3,
      valorCada: 6068,
      primeiroMes: "2026-10",
    });
    expect(valoresIniciaisDaDivisao(espelhoNoAB, "2026-12", "2026-12").primeiroMes).toBe("2027-01");
  });

  it("se o mês seguinte ao dividido já passou, abre no mês de hoje", () => {
    expect(valoresIniciaisDaDivisao(espelhoNoAB, "2026-09", "2026-12").primeiroMes).toBe("2026-12");
  });

  it("avisa se a fatura do ciclo do lançamento já tem pagamentos", () => {
    // Pago a 15/09 no AB Gold (sem fecho): ciclo de setembro, fatura de outubro.
    const pago = {
      diaFechamentoFatura: {},
      diaVencimentoFatura: {},
      faturasPagas: { [AB]: { "2026-10": { pagamentos: [{ id: "p", data: "", valor: 1 }] } } },
    };
    expect(faturaJaComPagamentos(espelhoNoAB, pago)).toEqual({ cartao: AB, mesFatura: "2026-10" });
    expect(
      faturaJaComPagamentos(espelhoNoAB, {
        diaFechamentoFatura: {},
        diaVencimentoFatura: {},
        faturasPagas: {},
      }),
    ).toBe(null);
    expect(faturaJaComPagamentos(impressEspelhoSetembro, pago)).toBe(null);
  });

  it("cartão que vence depois de fechar: a fatura do ciclo é a do próprio mês (a partir de dez/2026)", () => {
    // Fecha 2, vence 9: compra a 15/12 cai no ciclo de janeiro, fatura de janeiro.
    const espelho = { ...espelhoNoAB, data: "2026-12-15" };
    const cfg = {
      diaFechamentoFatura: { [AB]: 2 },
      diaVencimentoFatura: { [AB]: 9 },
      faturasPagas: { [AB]: { "2027-01": { pagamentos: [{ id: "p", data: "", valor: 1 }] } } },
    };
    expect(faturaJaComPagamentos(espelho, cfg)).toEqual({ cartao: AB, mesFatura: "2027-01" });
    // Ciclo de nov/2026 (3/10 a 2/11): nenhuma fatura o cobra, nada a avisar.
    expect(faturaJaComPagamentos({ ...espelhoNoAB, data: "2026-10-15" }, cfg)).toBe(null);
  });
});

describe("montarDesfazerDivisao", () => {
  // Depois de dividir: o lançamento de setembro ficou sem cartão.
  const dividida = {
    parcelas: [impressOriginal, impressFatia],
    despesas: [impressEspelhoSetembro],
  };

  it("apaga a fatia e devolve ao lançamento o cartão onde se dividiu (a Impress não tem cartão)", () => {
    expect(montarDesfazerDivisao(impressFatia, dividida, "2026-09", "2026-09-20")).toEqual({
      ok: true,
      patch: {
        "parcelas/impress-set": null,
        "despesasCorrentes/esp-impress-09/contaCartao": AB,
      },
    });
  });

  it("bloqueado com um mês da fatia pago, marcado ou já cobrado no cartão", () => {
    const marcado = { ...impressFatia, pagoPorMes: { "2026-10": true } };
    expect(montarDesfazerDivisao(marcado, dividida, "2026-09", "2026-09-20").ok).toBe(false);
    // Em novembro, outubro já saiu do cartão em débito direto.
    expect(montarDesfazerDivisao(impressFatia, dividida, "2026-11", "2026-11-02").ok).toBe(false);
  });

  it("sem a original, o lançamento volta ao cartão e solta-se: conta uma vez, como despesa", () => {
    const semOriginal = { parcelas: [impressFatia], despesas: [impressEspelhoSetembro] };
    expect(montarDesfazerDivisao(impressFatia, semOriginal, "2026-09", "2026-09-20")).toEqual({
      ok: true,
      patch: {
        "parcelas/impress-set": null,
        "despesasCorrentes/esp-impress-09/contaCartao": AB,
        "despesasCorrentes/esp-impress-09/origem": null,
        "despesasCorrentes/esp-impress-09/parcelaId": null,
        "despesasCorrentes/esp-impress-09/parcelaMes": null,
      },
    });
  });

  it("numa parcela que não é fatia, recusa", () => {
    expect(montarDesfazerDivisao(impressOriginal, dividida, "2026-09", "2026-09-20").ok).toBe(
      false,
    );
  });
});

describe("montarApagarFatia", () => {
  const dividida = {
    parcelas: [impressOriginal, impressFatia],
    despesas: [impressEspelhoSetembro],
  };
  const paga: Parcela = { ...impressFatia, pagoPorMes: { "2026-10": true } };

  it("sem meses pagos é o mesmo que desfazer, num só pacote", () => {
    const r = montarApagarFatia(impressFatia, dividida, "2026-09", "2026-09-20");
    const desfeita = montarDesfazerDivisao(impressFatia, dividida, "2026-09", "2026-09-20");
    expect(desfeita.ok && r).toEqual({ efeito: "desfaz", patch: desfeita.ok && desfeita.patch });
  });

  it("com meses pagos e a original na conta: apaga-se como sempre e a original volta a contar", () => {
    expect(montarApagarFatia(paga, dividida, "2026-11", "2026-11-02")).toEqual({
      efeito: "volta",
      patch: null,
    });
  });

  it("sem a original e com meses pagos: o lançamento solta-se SEM voltar ao cartão", () => {
    // A Impress e a fatia acabaram e apagam-se as duas: devolver o AB Gold ao lançamento de
    // setembro contava-o a dobrar e reabria a fatura de outubro, já paga. A fatia pagou-se com um
    // «Pagar tudo»: o lançamento dela solta-se também.
    const quit: DespesaCorrente = {
      ...impressEspelhoSetembro,
      id: "quit",
      parcelaId: "impress-set",
      parcelaMes: "quit",
    };
    const semOriginal = { parcelas: [paga], despesas: [impressEspelhoSetembro, quit] };
    const r = montarApagarFatia(paga, semOriginal, "2026-11", "2026-11-02");
    expect(r).toEqual({
      efeito: "soltaSemCartao",
      patch: {
        "parcelas/impress-set": null,
        "despesasCorrentes/esp-impress-09/origem": null,
        "despesasCorrentes/esp-impress-09/parcelaId": null,
        "despesasCorrentes/esp-impress-09/parcelaMes": null,
        "despesasCorrentes/quit/origem": null,
        "despesasCorrentes/quit/parcelaId": null,
        "despesasCorrentes/quit/parcelaMes": null,
      },
    });
    expect(r?.patch).not.toHaveProperty("despesasCorrentes/esp-impress-09/contaCartao");
  });

  it("sem a original e sem meses pagos: o lançamento volta ao cartão como despesa normal", () => {
    const semOriginal = { parcelas: [impressFatia], despesas: [impressEspelhoSetembro] };
    expect(montarApagarFatia(impressFatia, semOriginal, "2026-09", "2026-09-20")).toEqual({
      efeito: "solta",
      patch: {
        "parcelas/impress-set": null,
        "despesasCorrentes/esp-impress-09/contaCartao": AB,
        "despesasCorrentes/esp-impress-09/origem": null,
        "despesasCorrentes/esp-impress-09/parcelaId": null,
        "despesasCorrentes/esp-impress-09/parcelaMes": null,
      },
    });
  });

  it("numa parcela que não é fatia, nada", () => {
    expect(montarApagarFatia(impressOriginal, dividida, "2026-09", "2026-09-20")).toBe(null);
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
