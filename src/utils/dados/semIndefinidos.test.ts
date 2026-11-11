import { describe, expect, test } from "vitest";
import { semIndefinidos } from "./semIndefinidos";

describe("semIndefinidos", () => {
  test("tira as chaves undefined e mantém null, zero e texto vazio", () => {
    expect(semIndefinidos({ a: 1, b: undefined, c: null, d: 0, e: "" })).toEqual({
      a: 1,
      c: null,
      d: 0,
      e: "",
    });
  });

  test("só mexe no nível de cima", () => {
    const r = semIndefinidos({ a: { b: undefined } });
    expect(Object.keys(r.a)).toEqual(["b"]);
  });
});
