import { describe, expect, it } from "vitest";
import { aoRetomar, armazem } from "./plataformaOutbox";

describe("plataformaOutbox (web e Capacitor)", () => {
  it("não tem caixa de saída: as gravações vão direto ao banco como sempre", () => {
    expect(armazem()).toBeNull();
  });

  it("não há nada a retomar e desligar é inofensivo", () => {
    let chamado = false;
    const desligar = aoRetomar(
      () => (chamado = true),
      () => {},
    );
    expect(() => desligar()).not.toThrow();
    expect(chamado).toBe(false);
  });
});
