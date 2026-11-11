import type { EntradaOutbox } from "@partilhado/services/outbox";
import { descreverEntrada, LINHAS_POR_PACOTE } from "./descreverEntrada";

const entrada = (patch: Record<string, unknown>): EntradaOutbox => ({
  id: "a",
  criadoEm: 1,
  patch,
});

describe("descreverEntrada", () => {
  it("diz o tipo, o nome e o valor do registo", () => {
    const r = descreverEntrada(
      entrada({ "despesasCorrentes/k1": { descricao: "Café", valor: 250 } }),
      "EUR",
    );
    expect(r.linhas).toEqual(["Despesa: Café (€ 2,50)"]);
    expect(r.resto).toBe(0);
  });

  it("apagar um registo", () => {
    expect(descreverEntrada(entrada({ "receitas/r1": null }), "EUR").linhas).toEqual([
      "Receita: apagar",
    ]);
  });

  it("um campo solto da configuração é só «Configuração»", () => {
    expect(
      descreverEntrada(entrada({ "cfg/categoriasDespesa": ["A", "B"] }), "EUR").linhas,
    ).toEqual(["Configuração"]);
  });

  it("uma raiz desconhecida mostra-se como está", () => {
    expect(descreverEntrada(entrada({ "outraCoisa/x": { valor: 100 } }), "EUR").linhas).toEqual([
      "outraCoisa (€ 1,00)",
    ]);
  });

  it("corta nas primeiras linhas e conta as restantes", () => {
    const patch = Object.fromEntries(
      Array.from({ length: LINHAS_POR_PACOTE + 2 }, (_, i) => [`receitas/r${i}`, { valor: 100 }]),
    );
    const r = descreverEntrada(entrada(patch), "EUR");
    expect(r.linhas).toHaveLength(LINHAS_POR_PACOTE);
    expect(r.resto).toBe(2);
  });
});
