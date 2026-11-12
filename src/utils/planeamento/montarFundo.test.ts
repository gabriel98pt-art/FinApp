import { describe, expect, test } from "vitest";
import {
  MSG_CONTRIBUICAO_INVALIDA,
  MSG_META_INVALIDA,
  MSG_NOME_OBRIGATORIO,
  MSG_PRAZO_INVALIDO,
  montarContribuicao,
  montarFundo,
} from "./montarFundo";

describe("montarFundo", () => {
  test("sem prazo não tem a chave (nunca undefined)", () => {
    const r = montarFundo({ nome: "Viagem", alvo: 100000, prazo: "" });
    expect(r).toEqual({ ok: true, dados: { nome: "Viagem", alvo: 100000, atual: 0 } });
    if (r.ok) expect("prazo" in r.dados).toBe(false);
  });

  test("com prazo válido guarda-o; o nome vai sem os espaços das pontas", () => {
    expect(montarFundo({ nome: "  Carro novo  ", alvo: 1, prazo: "2027-02-28" })).toEqual({
      ok: true,
      dados: { nome: "Carro novo", alvo: 1, atual: 0, prazo: "2027-02-28" },
    });
  });

  test("recusa o nome vazio ou só com espaços, antes de olhar para o resto", () => {
    for (const nome of ["", "   ", "\t"]) {
      expect(montarFundo({ nome, alvo: null, prazo: "2026-02-30" })).toEqual({
        ok: false,
        erro: MSG_NOME_OBRIGATORIO,
      });
    }
  });

  test("recusa o alvo que não é inteiro seguro maior que zero, antes do prazo", () => {
    for (const alvo of [null, 0, -1, 12.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53]) {
      expect(montarFundo({ nome: "A", alvo, prazo: "2026-02-30" })).toEqual({
        ok: false,
        erro: MSG_META_INVALIDA,
      });
    }
  });

  test("recusa o prazo que não existe no calendário ou não tem a forma certa", () => {
    for (const prazo of ["2026-02-30", "2026-13-01", "01/02/2027", "amanhã"]) {
      expect(montarFundo({ nome: "A", alvo: 100, prazo })).toEqual({
        ok: false,
        erro: MSG_PRAZO_INVALIDO,
      });
    }
  });

  test("o valor grande mais alto que ainda é seguro passa", () => {
    const alvo = Number.MAX_SAFE_INTEGER;
    expect(montarFundo({ nome: "A", alvo, prazo: "" }).ok).toBe(true);
  });
});

describe("montarContribuicao", () => {
  test("aceita inteiros maiores que zero", () => {
    expect(montarContribuicao(1)).toEqual({ ok: true, valor: 1 });
    expect(montarContribuicao(2500)).toEqual({ ok: true, valor: 2500 });
  });

  test("recusa vazio, zero, negativo, fração e NaN", () => {
    for (const v of [null, 0, -1, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(montarContribuicao(v)).toEqual({ ok: false, erro: MSG_CONTRIBUICAO_INVALIDA });
    }
  });
});
