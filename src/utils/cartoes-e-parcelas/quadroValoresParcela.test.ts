import { describe, expect, test } from "vitest";
import {
  despesasEscrita,
  HOJE_ESCRITA,
  MES_ESCRITA,
  parcelasEscrita,
} from "../../testes/casosParcelasEscrita";
import { podeGuardarValor, quadroDeValores } from "./quadroValoresParcela";

const quadro = (id: string, mes = MES_ESCRITA) =>
  quadroDeValores(
    parcelasEscrita.find((p) => p.id === id)!,
    despesasEscrita,
    mes,
    HOJE_ESCRITA,
  );

describe("quadroDeValores: a folha «Valores por mês»", () => {
  test("sem acertos: a divisão do total, o resto para a primeira, e a soma bate", () => {
    const q = quadro("pH");
    // 100,00 em 3: 33,34 + 33,33 + 33,33.
    expect(q.meses.map((m) => m.atual)).toEqual([3334, 3333, 3333]);
    expect(q.meses.map((m) => m.ajustado)).toEqual([false, false, false]);
    expect(q).toMatchObject({ total: 10000, soma: 10000, diferenca: 0 });
  });

  test("com acertos: o ajustado manda, o automático fica ao lado e a soma bate", () => {
    const q = quadro("pI");
    // 36,00 + 34,01 = 70,01; o automático seria 35,01 + 35,00.
    expect(q.meses.map((m) => [m.atual, m.automatico, m.ajustado])).toEqual([
      [3600, 3501, true],
      [3401, 3500, true],
    ]);
    expect(q.diferenca).toBe(0);
  });

  test("a máquina de lavar: 125,00 + 130,00 + 120,00 + 125,00 = 500,00", () => {
    const q = quadro("pF");
    expect(q.meses.map((m) => m.atual)).toEqual([12500, 13000, 12000, 12500]);
    expect(q.soma).toBe(50000);
  });

  test("o aviso de cada mês pago diz onde o acerto se reflete", () => {
    // Sofá: julho pago com o lançamento ligado; agosto em aberto.
    expect(quadro("pB").meses.map((m) => m.aviso)).toEqual([
      "espelho",
      "espelho",
      "espelho",
      null,
      null,
      null,
    ]);
    // Telemóvel em débito direto: junho já saiu pela fatura, sem lançamento.
    expect(quadro("pA").meses.map((m) => m.aviso)).toEqual(["debitoDireto", null, null]);
    // Liquidada à mão, sem lançamentos ligados.
    expect(quadro("pC").meses.map((m) => m.aviso)).toEqual([
      "semEspelho",
      "semEspelho",
      "semEspelho",
    ]);
  });
});

describe("podeGuardarValor", () => {
  test("só com um valor positivo e diferente do que já vale", () => {
    expect(podeGuardarValor(3000, 3334)).toBe(true);
    expect(podeGuardarValor(1, 3334)).toBe(true);
    expect(podeGuardarValor(3334, 3334)).toBe(false);
    expect(podeGuardarValor(0, 3334)).toBe(false);
    expect(podeGuardarValor(null, 3334)).toBe(false);
    expect(podeGuardarValor(-5, 3334)).toBe(false);
    expect(podeGuardarValor(12.5, 3334)).toBe(false);
  });
});
