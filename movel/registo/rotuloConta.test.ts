import { contaMigrada, contaPorMigrar } from "./contaContasDeTeste";
import { rotuloContaComTipo } from "./rotuloConta";

describe("rotuloContaComTipo", () => {
  it("põe «crédito» ao lado do cartão de crédito", () => {
    expect(rotuloContaComTipo(contaMigrada(), "Nubank")).toBe("Nubank · crédito");
  });

  it("põe «conta» ao lado da conta de débito", () => {
    expect(rotuloContaComTipo(contaPorMigrar(), "Carteira")).toBe("Carteira · conta");
  });

  it("não repete o tipo quando o nome já o diz", () => {
    const cfg = contaMigrada();
    expect(rotuloContaComTipo(cfg, "Itaú · Crédito")).toBe("Itaú · Crédito");
    expect(rotuloContaComTipo(cfg, "Itaú")).toBe("Itaú · Débito");
  });

  it("um id que já não existe fica como está, tratado como conta", () => {
    expect(rotuloContaComTipo(contaMigrada(), "Velho")).toBe("Velho · conta");
  });
});
