import { haMudancas, type CamposRegisto } from "./registoMudancas";

const base: CamposRegisto = {
  descricao: "Pão",
  valor: 250 as CamposRegisto["valor"],
  data: "2026-11-28",
  etiqueta: "Mercado",
  conta: "Visa",
  reembolso: false,
  reembolsoDe: "",
};

describe("haMudancas", () => {
  it("igual ao que abriu: sem mudanças", () => {
    expect(haMudancas(base, { ...base })).toBe(false);
  });

  it("qualquer campo diferente conta como mudança", () => {
    expect(haMudancas(base, { ...base, descricao: "Pães" })).toBe(true);
    expect(haMudancas(base, { ...base, valor: null })).toBe(true);
    expect(haMudancas(base, { ...base, data: "2026-11-27" })).toBe(true);
    expect(haMudancas(base, { ...base, reembolso: true })).toBe(true);
  });

  it("mudar e voltar ao que estava não conta", () => {
    expect(haMudancas(base, { ...base, descricao: "Pão" })).toBe(false);
  });
});
