import { describe, expect, it } from "vitest";
import {
  DIAS_SEMANA_NOMES,
  MOEDAS,
  MSG_VALOR_INVALIDO,
  montarInicioSemana,
  montarMoeda,
  montarTipoVeiculo,
} from "./montarDefinicoes";

const recusa = { ok: false, erro: MSG_VALOR_INVALIDO };

describe("montarMoeda", () => {
  it.each(MOEDAS.map((m) => m.valor))("aceita %s", (m) => {
    expect(montarMoeda(m)).toEqual({ ok: true, valor: m });
  });
  it.each(["", "eur", "JPY", "EUR ", null, undefined, 1])("recusa %j", (v) => {
    expect(montarMoeda(v)).toEqual(recusa);
  });
});

describe("montarInicioSemana", () => {
  it("há um nome por dia, de domingo a sábado", () => {
    expect(DIAS_SEMANA_NOMES).toHaveLength(7);
    expect(DIAS_SEMANA_NOMES[0]).toBe("Domingo");
    expect(DIAS_SEMANA_NOMES[6]).toBe("Sábado");
  });
  it.each([0, 1, 6, "0", "1", "6"])("aceita %j", (v) => {
    expect(montarInicioSemana(v)).toEqual({ ok: true, valor: Number(v) });
  });
  it.each([
    -1,
    7,
    1.5,
    NaN,
    Infinity,
    "7",
    "01",
    " 1",
    "1.0",
    "-1",
    "",
    "a",
    null,
    undefined,
    true,
  ])("recusa %j", (v) => {
    expect(montarInicioSemana(v)).toEqual(recusa);
  });
});

describe("montarTipoVeiculo", () => {
  it.each(["eletrico", "combustao", "hibrido"])("aceita %s", (t) => {
    expect(montarTipoVeiculo(t)).toEqual({ ok: true, valor: t });
  });
  it.each(["", "Elétrico", "diesel", null, undefined, 0])("recusa %j", (v) => {
    expect(montarTipoVeiculo(v)).toEqual(recusa);
  });
});
