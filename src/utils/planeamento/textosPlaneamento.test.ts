import { describe, expect, test } from "vitest";
import type { Parcela } from "../../types";
import { VEICULO_VAZIO } from "../../constants/veiculoPadrao";
import {
  HOJE_DIVISAO,
  MES_REAL_DIVISAO,
  impressEspelhoSetembro,
  parcelasDivididas,
  parcelasSemDivisao,
} from "../../testes/divisaoImpress";
import { celulasDoResumo } from "./textosPlaneamento";

describe("celulasDoResumo: prestação dividida no cartão", () => {
  const setembro = (parcelas?: Parcela[]) =>
    celulasDoResumo(
      {
        receitas: [],
        despesas: [impressEspelhoSetembro],
        fixas: [],
        veiculo: VEICULO_VAZIO,
        parcelas,
      },
      1,
      "2026-09",
      MES_REAL_DIVISAO,
      HOJE_DIVISAO,
    )[0].despesas;

  test("com as parcelas, o mês dividido deixa de contar o espelho; sem elas, o de sempre", () => {
    expect(setembro(parcelasDivididas)).toBe(0);
    expect(setembro(parcelasSemDivisao)).toBe(18203);
    expect(setembro()).toBe(18203);
  });
});
