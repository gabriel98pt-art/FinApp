import type { Abastecimento, LinhaAnalisada, LinhaExtrato } from "@partilhado/types";
import { analisarExtrato } from "@partilhado/utils/importacao/analisarExtrato";
import { marcarCarregamentos, redeDaDescricao, REDES } from "./redesCarregamento";

/** Linhas como a análise partilhada as entrega, com uma conta vazia (dados fictícios). */
function analisar(brutas: LinhaExtrato[], locais: string[] = []): LinhaAnalisada[] {
  const r = analisarExtrato(brutas, {
    cfg: { categoriasDespesa: ["Veículo", "Outros"], locaisCarregamento: locais },
    receitas: [],
    despesas: [],
    parcelas: [],
    cargas: [],
    despesasVeiculo: [],
    transferencias: [],
    despesasFixas: [],
  });
  if (!r.ok) throw new Error(r.erro);
  return r.linhas;
}

const saida = (descricao: string, valor = -1250): LinhaExtrato => ({
  data: "2026-11-20",
  descricao,
  valor,
});

describe("redeDaDescricao", () => {
  it.each([
    ["ATLANTE PORTUGAL", "Atlante"],
    ["Compra MOBI.E 123", "Mobi.E"],
    ["MOBIE CARREG", "Mobi.E"],
    ["IONITY GMBH", "Ionity"],
    ["Tesla Inc", "Tesla Supercharger"],
    ["SUPERCHARGER ALBUFEIRA", "Tesla Supercharger"],
    ["Galp Electric 123", "Galp Electric"],
    ["GALP ELETRIC LISBOA", "Galp Electric"],
    ["EDP CHARGE", "EDP Charge"],
    ["EDP Mobilidade Elétrica", "EDP Charge"],
    ["POWERDOT PT", "Powerdot"],
    ["Power Dot Lisboa", "Powerdot"],
    ["PRIO.E AVEIRO", "Prio"],
    ["Prio Electric", "Prio"],
    ["MIIO APP", "Miio"],
    ["FASTNED", "Fastned"],
    ["EVIO MOBILITY", "Evio"],
    ["CHARGEPOINT", "ChargePoint"],
    ["VOLTACHARGE", "Voltacharge"],
    ["ELECTRA PORTO", "Electra"],
    ["ZUNDER", "Zunder"],
  ])("%s dá %s", (descricao, rede) => {
    expect(redeDaDescricao(descricao)).toBe(rede);
  });

  it("cada rede da lista é reconhecida pelo próprio nome", () => {
    for (const r of REDES) expect(redeDaDescricao(r.palavras[0])).toBe(r.nome);
  });

  it.each([
    "GALP AREIAS",
    "galp",
    "EDP COMERCIAL",
    "edp",
    "PRIO ENERGY",
    "prio",
    "IBERDROLA",
    "CARREGAMENTO TELEMOVEL",
    "Recarga MEO",
    "ATLANTEX",
  ])("%s não é carregamento", (descricao) => {
    expect(redeDaDescricao(descricao)).toBeNull();
  });

  it("maiúsculas, minúsculas e acentos não contam", () => {
    expect(redeDaDescricao("atlânte")).toBe("Atlante");
    expect(redeDaDescricao("aTlAnTe")).toBe("Atlante");
    expect(redeDaDescricao("GALP ÉLECTRIC")).toBe("Galp Electric");
  });
});

describe("marcarCarregamentos", () => {
  it("uma saída Atlante passa a carga com o Local da rede e sem kWh sem histórico", () => {
    const [l] = marcarCarregamentos(analisar([saida("ATLANTE PORTUGAL")]), []);
    expect(l).toMatchObject({ destino: "carga", localCarga: "Atlante", kwhCarga: "" });
  });

  it("estima os kWh pelo preço da última carga na mesma rede", () => {
    const cargas: Abastecimento[] = [
      { id: "c1", data: "2026-10-01", kwh: 20, custo: 1000, precoKwh: 50, local: "Atlante" },
    ];
    const [l] = marcarCarregamentos(analisar([saida("ATLANTE PORTUGAL", -1250)]), cargas);
    expect(l?.kwhCarga).toBe("25");
  });

  it("uma entrada de dinheiro não muda", () => {
    const linhas = analisar([saida("ATLANTE REEMBOLSO", 1250)]);
    expect(marcarCarregamentos(linhas, [])).toEqual(linhas);
  });

  it("uma linha de transferência ou de pagamento de fatura não muda", () => {
    const linhas = analisar([saida("ATLANTE PORTUGAL"), saida("TESLA INC")]).map(
      (l, i): LinhaAnalisada => ({
        ...l,
        destino: i === 0 ? "transferencia_cartao" : "pagamento_fatura",
      }),
    );
    expect(marcarCarregamentos(linhas, [])).toEqual(linhas);
  });

  it("um local já reconhecido fica", () => {
    const linhas = analisar([saida("ATLANTE MATOSINHOS")], ["Atlante Matosinhos"]);
    expect(linhas[0]?.localCarga).toBe("Atlante Matosinhos");
    expect(marcarCarregamentos(linhas, [])).toEqual(linhas);
  });

  it("Galp ou EDP sozinhos continuam despesa normal", () => {
    const linhas = analisar([saida("GALP AREIAS"), saida("EDP COMERCIAL")]);
    expect(marcarCarregamentos(linhas, []).map((l) => l.destino)).toEqual([
      "lancamento",
      "lancamento",
    ]);
  });
});
