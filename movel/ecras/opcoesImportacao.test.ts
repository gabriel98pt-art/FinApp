import { cfgImportacao } from "@partilhado/testes/casosImportacaoEscrita";
import { opcoesImportacao } from "./opcoesImportacao";

describe("opcoesImportacao", () => {
  it("as categorias levam «Cartão de Crédito» e «Transferência»; as fontes só «Transferência»", () => {
    const cfg = cfgImportacao({
      categoriasDespesa: ["Lazer", "Cartão de Crédito"],
      fontesReceita: ["Salário"],
    });
    const o = opcoesImportacao(cfg);
    expect(o.categorias).toEqual(["Lazer", "Cartão de Crédito", "Transferência"]);
    expect(o.fontes).toEqual(["Salário", "Transferência"]);
  });

  it("só os cartões de crédito têm fatura para pagar", () => {
    expect(opcoesImportacao(cfgImportacao()).cartoesCredito).toEqual(["Visa A"]);
    expect(
      opcoesImportacao(cfgImportacao({ contasCartoes: [], tipoCartao: {} })).cartoesCredito,
    ).toEqual([]);
  });
});
