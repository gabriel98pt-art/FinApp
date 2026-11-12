import { describe, expect, test } from "vitest";
import { montarEdicaoFixa, montarEncerrarFixa, montarNovaFixa } from "./montarFixaVeiculo";

// A prova principal é `testes/casosVeiculoFixasLocais.ts` (pacotes escritos à mão, iguais na web, na
// nativa e nos serviços). Aqui ficam as regras finas da lógica pura.

const entrada = (e: Partial<Parameters<typeof montarNovaFixa>[0]> = {}) => ({
  valor: 2500,
  descricao: "Lavagem",
  dia: "",
  ...e,
});

describe("montarNovaFixa", () => {
  test("o pacote da web: categoria Veículo, pagoPorMes vazio, sem início e sem dia", () => {
    const r = montarNovaFixa(entrada());
    expect(r).toEqual({
      ok: true,
      dados: { descricao: "Lavagem", valor: 2500, categoria: "Veículo", pagoPorMes: {} },
    });
    if (r.ok) {
      expect(Object.keys(r.dados)).not.toContain("inicio");
      expect(Object.keys(r.dados)).not.toContain("diaVencimento");
      expect(Object.values(r.dados)).not.toContain(undefined);
    }
  });

  test("a descrição vai aparada e o dia é um número", () => {
    const r = montarNovaFixa(entrada({ descricao: "  Portagem  ", dia: " 15 " }));
    expect(r).toMatchObject({ ok: true, dados: { descricao: "Portagem", diaVencimento: 15 } });
  });

  test("a ordem das recusas é a da web: valor, descrição, dia", () => {
    expect(montarNovaFixa({ valor: null, descricao: "", dia: "99" })).toEqual({
      ok: false,
      erro: "Valor inválido.",
    });
    expect(montarNovaFixa({ valor: 0, descricao: "x", dia: "" })).toEqual({
      ok: false,
      erro: "Valor inválido.",
    });
    expect(montarNovaFixa({ valor: 100, descricao: "   ", dia: "99" })).toEqual({
      ok: false,
      erro: "Descrição obrigatória.",
    });
    expect(montarNovaFixa(entrada({ dia: "99" }))).toEqual({
      ok: false,
      erro: "Dia do vencimento deve ser entre 1 e 31.",
    });
  });

  test("uma fração de cêntimo ou um valor negativo é «Valor inválido.»", () => {
    expect(montarNovaFixa(entrada({ valor: 12.5 }))).toMatchObject({ ok: false });
    expect(montarNovaFixa(entrada({ valor: -1 }))).toMatchObject({ ok: false });
    expect(montarNovaFixa(entrada({ valor: Number.NaN }))).toMatchObject({ ok: false });
  });

  test.each(["0", "32", "1e1", "1,5", "1.5", "abc", "-3", "+3", "3 4", "٣"])(
    "o dia «%s» recusa-se",
    (dia) => {
      expect(montarNovaFixa(entrada({ dia }))).toEqual({
        ok: false,
        erro: "Dia do vencimento deve ser entre 1 e 31.",
      });
    },
  );

  test.each([
    ["1", 1],
    ["31", 31],
    ["05", 5],
  ])("o dia «%s» vale %i", (dia, esperado) => {
    expect(montarNovaFixa(entrada({ dia }))).toMatchObject({
      ok: true,
      dados: { diaVencimento: esperado },
    });
  });
});

describe("montarEdicaoFixa", () => {
  test("só descrição, valor, dia, nota e categoria; nunca pagoPorMes, conta nem débito automático", () => {
    const r = montarEdicaoFixa(entrada({ valor: 1800, descricao: "  Lavagem completa ", dia: "" }));
    expect(r).toEqual({
      ok: true,
      campos: {
        descricao: "Lavagem completa",
        valor: 1800,
        diaVencimento: null,
        nota: null,
        categoria: "Veículo",
      },
    });
    if (r.ok) {
      for (const chave of ["pagoPorMes", "contaCartao", "autoDebit", "inicio", "fim"]) {
        expect(Object.keys(r.campos)).not.toContain(chave);
      }
      expect(Object.values(r.campos)).not.toContain(undefined);
    }
  });

  test("o dia escrito grava o número; vazio grava null (apaga)", () => {
    expect(montarEdicaoFixa(entrada({ dia: "5" }))).toMatchObject({
      ok: true,
      campos: { diaVencimento: 5 },
    });
    expect(montarEdicaoFixa(entrada({ dia: "  " }))).toMatchObject({
      ok: true,
      campos: { diaVencimento: null },
    });
  });

  test("as mesmas recusas e as mesmas frases de criar", () => {
    expect(montarEdicaoFixa(entrada({ valor: null }))).toEqual({
      ok: false,
      erro: "Valor inválido.",
    });
    expect(montarEdicaoFixa(entrada({ descricao: "" }))).toEqual({
      ok: false,
      erro: "Descrição obrigatória.",
    });
    expect(montarEdicaoFixa(entrada({ dia: "1e1" }))).toEqual({
      ok: false,
      erro: "Dia do vencimento deve ser entre 1 e 31.",
    });
  });
});

describe("montarEncerrarFixa", () => {
  test("só o fim, no mês dado", () => {
    expect(montarEncerrarFixa("2026-07")).toEqual({ fim: "2026-07" });
  });
});
