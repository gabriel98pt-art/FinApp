import { describe, expect, it } from "vitest";
import { descreverResumo } from "./resumoBackup";

describe("descreverResumo", () => {
  it("diz a data em pt-BR e as três contagens", () => {
    const r = descreverResumo({
      exportadoEm: "2026-08-12T12:00:00.000Z",
      totalLancamentos: 7,
      contas: 2,
      categorias: 9,
    });
    // O meio-dia UTC cai a 12 de agosto em qualquer fuso comum; a hora depende do fuso.
    expect(r.titulo).toMatch(/^Backup de 12 de agosto de 2026/);
    expect(r.detalhe).toBe("7 lançamentos · 2 contas · 9 categorias");
  });

  it("concorda no singular e só nomeia o que o ficheiro traz", () => {
    const r = descreverResumo({
      exportadoEm: null,
      totalLancamentos: 1,
      contas: 1,
      categorias: null,
    });
    expect(r.titulo).toBe("Backup sem data de exportação");
    expect(r.detalhe).toBe("1 lançamento · 1 conta");
  });

  it("sem contas nem categorias fica só com os lançamentos (zero no plural)", () => {
    expect(
      descreverResumo({ exportadoEm: null, totalLancamentos: 0, contas: null, categorias: null })
        .detalhe,
    ).toBe("0 lançamentos");
  });
});
