import { describe, expect, test } from "vitest";
import type { PagamentoFatura } from "../../types";
import { mesmosPagamentos } from "./pagamentosFatura";

const p1: PagamentoFatura = { id: "a", data: "2026-07-05", valor: 5000, de: "Conta D" };
const p2: PagamentoFatura = { id: "b", data: "2026-07-12", valor: 3000, de: "Conta D" };

describe("mesmosPagamentos", () => {
  test("duas listas vazias são iguais", () => {
    expect(mesmosPagamentos([], [])).toBe(true);
  });

  test("a mesma lista, mesmo em cópias, é igual", () => {
    expect(mesmosPagamentos([p1, p2], [{ ...p1 }, { ...p2 }])).toBe(true);
  });

  test("um pagamento a mais ou a menos é diferente", () => {
    expect(mesmosPagamentos([p1], [p1, p2])).toBe(false);
    expect(mesmosPagamentos([p1, p2], [p1])).toBe(false);
    expect(mesmosPagamentos([], [p1])).toBe(false);
  });

  test("qualquer campo diferente conta: valor, data, id, de onde saiu", () => {
    expect(mesmosPagamentos([p1], [{ ...p1, valor: 5001 }])).toBe(false);
    expect(mesmosPagamentos([p1], [{ ...p1, data: "2026-07-06" }])).toBe(false);
    expect(mesmosPagamentos([p1], [{ ...p1, id: "z" }])).toBe(false);
    expect(mesmosPagamentos([p1], [{ ...p1, de: "Conta E" }])).toBe(false);
  });

  test("a ordem conta: é a ordem em que estão guardados", () => {
    expect(mesmosPagamentos([p1, p2], [p2, p1])).toBe(false);
  });

  test("de ausente e de undefined são o mesmo (formato antigo sem `from`)", () => {
    const semDe: PagamentoFatura = { id: "x", data: "", valor: 1000 };
    expect(mesmosPagamentos([semDe], [{ ...semDe, de: undefined }])).toBe(true);
    expect(mesmosPagamentos([semDe], [{ ...semDe, de: "Conta D" }])).toBe(false);
  });
});
