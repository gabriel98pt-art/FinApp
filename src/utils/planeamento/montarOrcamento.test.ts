import { describe, expect, test } from "vitest";
import { MSG_NOME_COMO_CHAVE } from "../dados/renomear";
import {
  MSG_CATEGORIA_JA_NAO_EXISTE,
  MSG_ESCOLHA_CATEGORIA,
  MSG_TETO_JA_NAO_EXISTE,
  MSG_TETO_MAIOR_QUE_ZERO,
  MSG_TOTAL_NEGATIVO,
  MSG_VALOR_INVALIDO,
  montarApagarTeto,
  montarTeto,
  montarTotal,
  restanteParaAlocar,
} from "./montarOrcamento";

const cfg = {
  categoriasDespesa: ["Casa", "Lazer", "Casa/Jardim"],
  orcamentos: { Lazer: 5000 },
};

describe("montarTeto", () => {
  test("criar e editar devolvem a categoria e os cêntimos", () => {
    expect(montarTeto("Casa", 12345, cfg, "criar")).toEqual({
      ok: true,
      categoria: "Casa",
      valor: 12345,
      modo: "criar",
    });
    expect(montarTeto("Lazer", 1, cfg, "editar")).toEqual({
      ok: true,
      categoria: "Lazer",
      valor: 1,
      modo: "editar",
    });
  });

  test("recusa categoria vazia e valor vazio, zero, negativo ou que não é inteiro", () => {
    expect(montarTeto("", 100, cfg, "criar")).toEqual({ ok: false, erro: MSG_ESCOLHA_CATEGORIA });
    for (const v of [null, 0, -1, -5000]) {
      expect(montarTeto("Casa", v, cfg, "criar")).toEqual({
        ok: false,
        erro: MSG_TETO_MAIOR_QUE_ZERO,
      });
    }
    for (const v of [Number.NaN, 12.5, Number.POSITIVE_INFINITY]) {
      expect(montarTeto("Casa", v, cfg, "criar").ok).toBe(false);
    }
    expect(montarTeto("Casa", 12.5, cfg, "criar")).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
  });

  test("recusa os caracteres que o banco não aceita numa chave, mesmo existindo na lista", () => {
    for (const c of [".", "#", "$", "[", "]", "/"]) {
      expect(montarTeto(`Casa${c}Jardim`, 100, cfg, "criar")).toEqual({
        ok: false,
        erro: MSG_NOME_COMO_CHAVE,
      });
    }
  });

  test("nomes com espaços e acentos passam", () => {
    const c = { categoriasDespesa: ["Casa e Jardim - Água"], orcamentos: {} };
    expect(montarTeto("Casa e Jardim - Água", 100, c, "criar").ok).toBe(true);
  });

  test("editar sem teto agora e criar de uma categoria que já não existe recusam", () => {
    expect(montarTeto("Casa", 100, cfg, "editar")).toEqual({
      ok: false,
      erro: MSG_TETO_JA_NAO_EXISTE,
    });
    expect(montarTeto("Viagens", 100, cfg, "criar")).toEqual({
      ok: false,
      erro: MSG_CATEGORIA_JA_NAO_EXISTE,
    });
  });
});

describe("montarApagarTeto", () => {
  test("só apaga um teto que ainda existe", () => {
    expect(montarApagarTeto("Lazer", cfg)).toEqual({ ok: true });
    expect(montarApagarTeto("Casa", cfg)).toEqual({ ok: false, erro: MSG_TETO_JA_NAO_EXISTE });
    expect(montarApagarTeto("Casa/Jardim", cfg)).toEqual({ ok: false, erro: MSG_NOME_COMO_CHAVE });
  });
});

describe("montarTotal", () => {
  test("vazio e zero apagam; um valor positivo grava", () => {
    expect(montarTotal(null)).toEqual({ ok: true, valor: null });
    expect(montarTotal(0)).toEqual({ ok: true, valor: null });
    expect(montarTotal(150000)).toEqual({ ok: true, valor: 150000 });
    expect(montarTotal(1)).toEqual({ ok: true, valor: 1 });
  });

  test("recusa negativo, NaN e fração", () => {
    expect(montarTotal(-1)).toEqual({ ok: false, erro: MSG_TOTAL_NEGATIVO });
    expect(montarTotal(Number.NaN)).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
    expect(montarTotal(10.5)).toEqual({ ok: false, erro: MSG_VALOR_INVALIDO });
  });
});

describe("restanteParaAlocar", () => {
  test("sem total escrito não há valor; com total, resto ou excesso", () => {
    expect(restanteParaAlocar(null, 65000)).toEqual({
      rotulo: "Restante para alocar",
      valor: null,
      passou: false,
    });
    expect(restanteParaAlocar(100000, 65000)).toEqual({
      rotulo: "Restante para alocar",
      valor: 35000,
      passou: false,
    });
    expect(restanteParaAlocar(50000, 65000)).toEqual({
      rotulo: "Passou do total em",
      valor: 15000,
      passou: true,
    });
    expect(restanteParaAlocar(65000, 65000).passou).toBe(false);
  });
});
