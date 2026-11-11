import { describe, expect, test } from "vitest";
import type { StatusOrcamento } from "./orcamento";
import { avisoDeOrcamento } from "./avisoOrcamento";

const st = (categoria: string, pct: number): StatusOrcamento => ({
  categoria,
  gasto: pct,
  teto: 100,
  pct,
  estourado: pct > 100,
});

describe("avisoDeOrcamento", () => {
  test("nada perto do teto: a linha some", () => {
    expect(avisoDeOrcamento([st("Comida", 50), st("Lazer", 79)])).toBeNull();
    expect(avisoDeOrcamento([])).toBeNull();
  });

  test("só acima do teto", () => {
    expect(avisoDeOrcamento([st("Comida", 120)])).toEqual({
      texto: "1 categoria acima do limite",
      nomes: "Comida",
    });
  });

  test("só perto do teto", () => {
    expect(avisoDeOrcamento([st("Comida", 85), st("Lazer", 90)])).toEqual({
      texto: "2 categorias perto do limite",
      nomes: "Comida, Lazer",
    });
  });

  test("misto: as estouradas vêm primeiro", () => {
    expect(avisoDeOrcamento([st("Comida", 85), st("Lazer", 130)])).toEqual({
      texto: "2 categorias perto ou acima do limite",
      nomes: "Lazer, Comida",
    });
  });
});
