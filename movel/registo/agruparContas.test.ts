import type { ConfigConta } from "@partilhado/types";
import { contaMigrada } from "./contaContasDeTeste";
import { agruparContasECartoes, contasParaTransferir } from "./agruparContas";

const cfgMista = (): ConfigConta => ({
  ...contaMigrada(),
  contasCartoes: ["Nubank", "Carteira", "Visa", "Revolut"],
  tipoCartao: { Nubank: "credit", Carteira: "debit", Visa: "credit", Revolut: "debit" },
});

describe("agruparContasECartoes", () => {
  it("separa contas de cartões e mantém a ordem dentro de cada grupo", () => {
    expect(agruparContasECartoes(cfgMista())).toEqual({
      contas: ["Carteira", "Revolut"],
      cartoes: ["Nubank", "Visa"],
    });
  });

  it("um grupo sem ninguém vem vazio", () => {
    const cfg = { ...cfgMista(), contasCartoes: ["Carteira"] };
    expect(agruparContasECartoes(cfg)).toEqual({ contas: ["Carteira"], cartoes: [] });
  });

  it("um id sem tipo conta como conta", () => {
    const cfg = { ...cfgMista(), contasCartoes: ["Velho"], tipoCartao: {} };
    expect(agruparContasECartoes(cfg).contas).toEqual(["Velho"]);
  });
});

describe("contasParaTransferir", () => {
  it("oferece só contas, sem cartões de crédito", () => {
    expect(contasParaTransferir(cfgMista(), ["", ""])).toEqual(["Carteira", "Revolut"]);
  });

  it("uma transferência antiga com um cartão continua a mostrá-lo", () => {
    expect(contasParaTransferir(cfgMista(), ["Nubank", "Revolut"])).toEqual([
      "Carteira",
      "Revolut",
      "Nubank",
    ]);
  });

  it("não repete uma conta que já está na lista", () => {
    expect(contasParaTransferir(cfgMista(), ["Carteira", "Carteira"])).toEqual([
      "Carteira",
      "Revolut",
    ]);
  });
});
