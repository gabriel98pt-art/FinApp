import { describe, expect, test } from "vitest";
import {
  despesasEscrita,
  HOJE_ESCRITA,
  MES_ESCRITA,
  parcelasEscrita,
} from "../../testes/casosParcelasEscrita";
import type { DespesaCorrente, Parcela } from "../../types";
import { acoesDaParcela, espelhosDoMes, mesEstornavel, quitacaoDesfazivel } from "./acoesParcela";
import { chavesDivididas } from "./parcelas";
import {
  impressEspelhoSetembro,
  impressOriginal,
  parcelasDivididas,
} from "../../testes/divisaoImpress";

const parcela = (id: string) => parcelasEscrita.find((p) => p.id === id)!;
const acoes = (id: string, mes = MES_ESCRITA) =>
  acoesDaParcela(parcela(id), despesasEscrita, mes, HOJE_ESCRITA);

describe("espelhosDoMes", () => {
  test("só os lançamentos de pagamento daquele mês daquela parcela", () => {
    expect(espelhosDoMes(parcela("pB"), "2026-07", despesasEscrita).map((d) => d.id)).toEqual([
      "mB7",
    ]);
    expect(espelhosDoMes(parcela("pB"), "2026-08", despesasEscrita)).toEqual([]);
    // Outra parcela, outro vínculo: nada.
    expect(espelhosDoMes(parcela("pA"), "2026-07", despesasEscrita)).toEqual([]);
  });
});

describe("mesEstornavel: só o último mês pago, e só com o seu lançamento", () => {
  test("o último mês pago com lançamento", () => {
    expect(mesEstornavel(parcela("pB"), despesasEscrita)).toBe("2026-07");
    expect(mesEstornavel(parcela("pI"), despesasEscrita)).toBe("2026-06");
    expect(mesEstornavel(parcela("pL"), despesasEscrita)).toBe("2026-12");
  });

  test("nada pago: nada a estornar", () => {
    expect(mesEstornavel(parcela("pH"), despesasEscrita)).toBeNull();
  });

  test("meses marcados sem lançamento ligado (liquidada à mão) não se estornam", () => {
    // pC tem os três meses marcados e nenhum lançamento.
    expect(mesEstornavel(parcela("pC"), despesasEscrita)).toBeNull();
  });

  test("um mês pago por quitação não se estorna: o lançamento é de vários meses", () => {
    const p: Parcela = {
      ...parcela("pB"),
      pagoPorMes: { "2026-05": true, "2026-06": true, "2026-07": true, "2026-08": true },
    };
    const quit: DespesaCorrente = {
      id: "q1",
      descricao: "Sofá (liquidação)",
      valor: 10000,
      data: "2026-07-15",
      categoria: "Casa",
      origem: "parc",
      parcelaId: "pB",
      parcelaMes: "quit",
    };
    // O último pago é agosto e só há o lançamento de quitação: não se oferece estornar julho.
    expect(mesEstornavel(p, [...despesasEscrita, quit])).toBeNull();
  });

  test("o único espelho ser de um pagamento parcial de fatura: não se estorna", () => {
    // Parcela em débito direto, fatura paga em parte (espelho com fatPagId) e depois «Pagar tudo»:
    // o último mês fica `true` mas o único lançamento desse mês é do pagamento da fatura.
    const p: Parcela = {
      ...parcela("pB"),
      pagoPorMes: { "2026-05": true, "2026-06": true, "2026-07": true },
    };
    const semEspelhos = despesasEscrita.filter(
      (d) => !(d.origem === "parc" && d.parcelaId === "pB"),
    );
    const parcial: DespesaCorrente = {
      id: "fp1",
      descricao: "Sofá",
      valor: 1000,
      data: "2026-07-10",
      categoria: "Casa",
      origem: "parc",
      parcelaId: "pB",
      parcelaMes: "2026-07",
      fatPagId: "pagamento1",
    };
    expect(mesEstornavel(p, [...semEspelhos, parcial])).toBeNull();
    // Com o lançamento normal ao lado, o mês continua a poder estornar-se.
    expect(
      mesEstornavel(p, [...semEspelhos, parcial, { ...parcial, id: "n1", fatPagId: undefined }]),
    ).toBe("2026-07");
  });

  test("um mês quitado pela fatura não se estorna aqui", () => {
    const p: Parcela = { ...parcela("pB"), pagoPorMes: { "2026-05": true, "2026-06": "fatura" } };
    expect(mesEstornavel(p, despesasEscrita)).toBeNull();
  });

  test("com um mês pago mais à frente sem lançamento, não salta para o anterior", () => {
    const p: Parcela = {
      ...parcela("pB"),
      pagoPorMes: { ...parcela("pB").pagoPorMes, "2026-09": true },
    };
    expect(mesEstornavel(p, despesasEscrita)).toBeNull();
  });
});

describe("acoesDaParcela: as condições do menu da web", () => {
  test("nada pago: paga-se o mês, tudo, ajusta-se", () => {
    const a = acoes("pH");
    expect(a).toMatchObject({
      quitada: false,
      pagarMes: "2026-07",
      podeAjustar: true,
      estornar: null,
    });
    // 33,34 + 33,33 + 33,33 = 100,00.
    expect(a.pagarTudo).toEqual({ meses: 3, valor: 10000 });
  });

  test("em débito direto não há «Pagar mês», mas há Pagar tudo (julho e agosto, 2 x 100,00)", () => {
    const a = acoes("pA");
    expect(a.pagarMes).toBeNull();
    expect(a.pagarTudo).toEqual({ meses: 2, valor: 20000 });
    expect(a.podeAjustar).toBe(true);
  });

  test("liquidada: nada se paga nem se ajusta", () => {
    expect(acoes("pC")).toMatchObject({
      quitada: true,
      pagarMes: null,
      pagarTudo: null,
      podeAjustar: false,
    });
  });

  test("o estorno vem do último mês pago", () => {
    expect(acoes("pB").estornar).toBe("2026-07");
    expect(acoes("pB").pagarMes).toBe("2026-08");
  });

  test("o mês do cabeçalho muda o que está em aberto (débito direto)", () => {
    // Em janeiro de 2027 o Portátil (nov a fev, débito direto) só tem janeiro e fevereiro em aberto.
    const a = acoesDaParcela(parcela("pG"), despesasEscrita, "2027-01", HOJE_ESCRITA);
    expect(a.abertos).toEqual(["2027-01", "2027-02"]);
    expect(a.pagarTudo).toEqual({ meses: 2, valor: 30000 });
  });
});

describe("quitacaoDesfazivel: desfazer Pagar tudo", () => {
  // pB (Sofá, maio a outubro, 100,00/mês) com maio a julho pagos à mão e agosto a outubro pela
  // liquidação q1 (300,00).
  const p: Parcela = {
    ...parcela("pB"),
    pagoPorMes: {
      ...parcela("pB").pagoPorMes,
      "2026-08": true,
      "2026-09": true,
      "2026-10": true,
    },
  };
  const q1: DespesaCorrente = {
    id: "q1",
    descricao: "Sofá (liquidação)",
    valor: 30000,
    data: "2026-07-15",
    categoria: "Casa",
    origem: "parc",
    parcelaId: "pB",
    parcelaMes: "quit",
    mesesQuitados: ["2026-08", "2026-09", "2026-10"],
  };

  test("oferece a liquidação e os meses que voltam a ficar por pagar", () => {
    expect(quitacaoDesfazivel(p, [...despesasEscrita, q1])).toEqual({
      despesa: q1,
      meses: ["2026-08", "2026-09", "2026-10"],
    });
    expect(
      acoesDaParcela(p, [...despesasEscrita, q1], MES_ESCRITA, HOJE_ESCRITA).desfazerPagarTudo
        ?.meses,
    ).toEqual(["2026-08", "2026-09", "2026-10"]);
  });

  test("liquidação antiga sem o campo, ou com a lista vazia: nada", () => {
    expect(quitacaoDesfazivel(p, [...despesasEscrita, { ...q1, mesesQuitados: undefined }])).toBe(
      null,
    );
    expect(quitacaoDesfazivel(p, [...despesasEscrita, { ...q1, mesesQuitados: [] }])).toBeNull();
  });

  test("sem liquidação: nada", () => {
    expect(acoes("pB").desfazerPagarTudo).toBeNull();
  });

  test("do banco só entram meses do plano ainda marcados pela liquidação", () => {
    const estranho = {
      ...q1,
      mesesQuitados: ["2026-08", "2030-01", 7, "2026-09"] as unknown as string[],
    };
    const semSetembro: Parcela = { ...p, pagoPorMes: { ...p.pagoPorMes, "2026-09": "fatura" } };
    expect(quitacaoDesfazivel(semSetembro, [estranho])?.meses).toEqual(["2026-08"]);
  });

  test("duas liquidações desfazíveis da mesma parcela: não escolhe às cegas", () => {
    expect(quitacaoDesfazivel(p, [q1, { ...q1, id: "q2" }])).toBeNull();
  });
});

describe("mesEstornavel: um mês dividido no cartão não se estorna", () => {
  const despesas = [impressEspelhoSetembro];

  test("com as chaves divididas, setembro (dividido) fica bloqueado", () => {
    expect(mesEstornavel(impressOriginal, despesas, chavesDivididas(parcelasDivididas))).toBe(null);
    expect(
      acoesDaParcela(
        impressOriginal,
        despesas,
        "2026-12",
        "2026-12-01",
        chavesDivididas(parcelasDivididas),
      ).estornar,
    ).toBe(null);
  });

  test("sem o parâmetro, ou sem divisão, o de sempre", () => {
    expect(mesEstornavel(impressOriginal, despesas)).toBe("2026-09");
    expect(mesEstornavel(impressOriginal, despesas, new Set())).toBe("2026-09");
  });
});
