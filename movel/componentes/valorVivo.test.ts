import { easeOutCubic, extrairValorNumerico, interpolarValorTexto } from "./valorVivo";

describe("valorVivo", () => {
  it("extrai cêntimos, sinal e símbolo de textos monetários", () => {
    expect(extrairValorNumerico("€ 1.077,26")).toEqual({
      centimos: 107726,
      simbolo: "€",
      sufixo: "",
      temCentavos: true,
    });
    expect(extrairValorNumerico("−€ 120,50")).toEqual({
      centimos: -12050,
      simbolo: "€",
      sufixo: "",
      temCentavos: true,
    });
    expect(extrairValorNumerico("R$ 450,00")).toEqual({
      centimos: 45000,
      simbolo: "R$",
      sufixo: "",
      temCentavos: true,
    });
    expect(extrairValorNumerico("24%")).toEqual({
      centimos: 2400,
      simbolo: "",
      sufixo: "%",
      temCentavos: false,
    });
    expect(extrairValorNumerico("••••")).toBeNull();
    expect(extrairValorNumerico("Alimentação")).toBeNull();
  });

  it("interpola suavemente entre dois valores e termina no texto exato", () => {
    expect(interpolarValorTexto("€ 100,00", "€ 200,00", 0)).toBe("€ 100,00");
    expect(interpolarValorTexto("€ 100,00", "€ 200,00", 1)).toBe("€ 200,00");
    // Em t=0.5, easeOutCubic(0.5) = 0.875 -> 100 + 87.5 = 187.50
    expect(easeOutCubic(0.5)).toBeCloseTo(0.875, 5);
    expect(interpolarValorTexto("€ 100,00", "€ 200,00", 0.5)).toBe("€ 187,50");
  });

  it("cruza zero preservando o sinal negativo", () => {
    expect(interpolarValorTexto("−€ 100,00", "€ 100,00", 0.1)).toBe("−€ 45,80");
    expect(interpolarValorTexto("−€ 100,00", "€ 100,00", 1)).toBe("€ 100,00");
  });

  it("não interpola quando a moeda muda ou o texto não é número", () => {
    expect(interpolarValorTexto("€ 100,00", "R$ 200,00", 0.5)).toBe("R$ 200,00");
    expect(interpolarValorTexto("Alimentação", "€ 50,00", 0.5)).toBe("€ 50,00");
  });

  it("interpola valores inteiros e percentagens sem acrescentar ,00", () => {
    expect(interpolarValorTexto("€ 100", "€ 200", 0.5)).toBe("€ 188");
    expect(interpolarValorTexto("€ 100", "€ 200", 1)).toBe("€ 200");
    expect(interpolarValorTexto("20%", "40%", 0.5)).toBe("38%");
    expect(interpolarValorTexto("20%", "40%", 1)).toBe("40%");
  });
});
