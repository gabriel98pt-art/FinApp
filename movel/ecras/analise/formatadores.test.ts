import { formatadoresDaAnalise } from "./formatadores";

describe("formatadoresDaAnalise", () => {
  it("normal: euros inteiros e com cêntimos, iguais para ver e para ouvir", () => {
    const f = formatadoresDaAnalise("EUR", false);
    expect(f.inteiro(132800)).toBe("€ 1.328");
    expect(f.exato(45800)).toBe("€ 458,00");
    expect(f.lidoInteiro(132800)).toBe("€ 1.328");
    expect(f.lidoExato(45800)).toBe("€ 458,00");
  });

  it("discreto: bolinhas à vista e «valor oculto» para o leitor de ecrã", () => {
    const f = formatadoresDaAnalise("EUR", true);
    expect(f.inteiro(132800)).toBe("••••");
    expect(f.exato(45800)).toBe("••••");
    expect(f.lidoInteiro(132800)).toBe("valor oculto");
    expect(f.lidoExato(45800)).toBe("valor oculto");
  });
});
