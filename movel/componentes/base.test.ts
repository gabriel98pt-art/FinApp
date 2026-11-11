import { claro, escuro } from "../tema";
import { comOpacidade, estiloVidro } from "./base";

describe("comOpacidade", () => {
  it("converte #rrggbb em rgba", () => {
    expect(comOpacidade("#e8703a", 0.14)).toBe("rgba(232, 112, 58, 0.14)");
    expect(comOpacidade("#FFFFFF", 1)).toBe("rgba(255, 255, 255, 1)");
  });
  it("outros formatos voltam iguais", () => {
    expect(comOpacidade("rgba(0, 0, 0, 0.5)", 0.2)).toBe("rgba(0, 0, 0, 0.5)");
    expect(comOpacidade("transparent", 0.2)).toBe("transparent");
    expect(comOpacidade("#abc", 0.2)).toBe("#abc");
  });
});

describe("estiloVidro", () => {
  it("usa o vidro, o contorno e a sombra do tema, nos dois temas", () => {
    for (const tema of [claro, escuro]) {
      const e = estiloVidro(tema);
      expect(e.backgroundColor).toBe(tema.vidro);
      expect(e.borderColor).toBe(tema.vidroContorno);
      expect(e.borderRadius).toBe(22);
      expect(e.shadowOpacity).toBe(tema.sombraCartao.shadowOpacity);
    }
  });
});
