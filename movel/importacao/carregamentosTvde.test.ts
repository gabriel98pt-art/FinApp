import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import type { ContaParaAnalise } from "@partilhado/utils/importacao/analisarExtrato";
import {
  MSG_FICHEIRO_TVDE_INVALIDO,
  lerCarregamentosTvde,
  linhasDosCarregamentos,
  type CarregamentoTvde,
} from "./carregamentosTvde";

// Dados fictícios.
const ITEM = {
  id: "-NxExemplo1",
  data: "2026-11-20",
  local: "Atlante Matosinhos",
  kwh: 32.5,
  custoCentimos: 1250,
  precoKwhCentimos: 38,
  nota: "teste",
};
const ficheiro = (carregamentos: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    formato: "meu-tvde-carregamentos",
    versao: 1,
    exportadoEm: "2026-11-29T10:00:00Z",
    moeda: "EUR",
    carregamentos,
    ...extra,
  });

const conta = (m: Partial<ContaParaAnalise> = {}): ContaParaAnalise => ({
  cfg: CONFIG_PADRAO,
  receitas: [],
  despesas: [],
  parcelas: [],
  cargas: [],
  despesasVeiculo: [],
  transferencias: [],
  despesasFixas: [],
  ...m,
});

describe("lerCarregamentosTvde", () => {
  it("lê um ficheiro bom", () => {
    expect(lerCarregamentosTvde(ficheiro([ITEM]))).toEqual({
      ok: true,
      ignorados: 0,
      itens: [
        {
          id: "-NxExemplo1",
          data: "2026-11-20",
          local: "Atlante Matosinhos",
          kwh: 32.5,
          custoCentimos: 1250,
          nota: "teste",
        },
      ],
    });
  });

  it.each([
    ["JSON partido", "{ nada"],
    ["versão 2", ficheiro([ITEM], { versao: 2 })],
    ["outro formato", ficheiro([ITEM], { formato: "outro" })],
    ["outra moeda", ficheiro([ITEM], { moeda: "BRL" })],
    ["sem lista", JSON.stringify({ formato: "meu-tvde-carregamentos", versao: 1, moeda: "EUR" })],
    ["uma lista solta", JSON.stringify([ITEM])],
  ])("recusa o ficheiro inteiro: %s", (_, texto) => {
    expect(lerCarregamentosTvde(texto)).toEqual({ ok: false, erro: MSG_FICHEIRO_TVDE_INVALIDO });
  });

  it("os itens inválidos ficam de fora e contam-se", () => {
    const r = lerCarregamentosTvde(
      ficheiro([
        ITEM,
        { ...ITEM, id: "a/b" },
        { ...ITEM, id: "x".repeat(65) },
        { ...ITEM, id: "k0", kwh: 0 },
        { ...ITEM, id: "k501", kwh: 501 },
        { ...ITEM, id: "dec", custoCentimos: 12.5 },
        { ...ITEM, id: "neg", custoCentimos: -100 },
        { ...ITEM, id: "data", data: "2026-02-30" },
        { ...ITEM, id: "local", local: "  " },
        { ...ITEM, id: "nota", nota: 3 },
        { ...ITEM }, // o mesmo id outra vez
        "texto",
      ]),
    );
    expect(r).toMatchObject({ ok: true, ignorados: 11 });
    if (r.ok) expect(r.itens.map((i) => i.id)).toEqual(["-NxExemplo1"]);
  });
});

describe("linhasDosCarregamentos", () => {
  const item: CarregamentoTvde = {
    id: "-NxExemplo1",
    data: "2026-11-20",
    local: "Atlante Matosinhos",
    kwh: 32.5,
    custoCentimos: 1250,
  };

  it("cada carregamento é uma recarga com local, kWh com vírgula, nota e o id por trás", () => {
    const r = linhasDosCarregamentos([{ ...item, nota: "n" }], conta());
    expect(r).toMatchObject({ ok: true, jaImportados: 0 });
    if (!r.ok) return;
    expect(r.linhas[0]).toMatchObject({
      data: "2026-11-20",
      descricao: "Atlante Matosinhos",
      valor: -1250,
      destino: "carga",
      localCarga: "Atlante Matosinhos",
      kwhCarga: "32,5",
      notaEscolhida: "n",
      idExterno: "-NxExemplo1",
    });
  });

  it("um já importado (a chave tvde_{id} já está nas cargas) nem aparece", () => {
    const cargas = [
      {
        id: "tvde_-NxExemplo1",
        data: "2026-11-20",
        kwh: 32.5,
        custo: 1250,
        precoKwh: 38,
        local: "x",
      },
    ];
    const r = linhasDosCarregamentos([item, { ...item, id: "outro" }], conta({ cargas }));
    expect(r).toMatchObject({ ok: true, jaImportados: 1 });
    if (r.ok) expect(r.linhas.map((l) => l.idExterno)).toEqual(["outro"]);
  });

  it("uma despesa Atlante do extrato com o mesmo valor a 1 dia é possível duplicado", () => {
    const despesas = [
      {
        id: "d1",
        descricao: "ATLANTE PORTUGAL",
        valor: 1250,
        data: "2026-11-21",
        categoria: "Transporte",
      },
    ];
    const r = linhasDosCarregamentos([item], conta({ despesas }));
    if (!r.ok) throw new Error(r.erro);
    expect(r.linhas[0].duplicata.status).not.toBe("new");
    expect(r.linhas[0].duplicata.correspondencia?.id).toBe("d1");
  });

  it("uma carga feita à mão igual também; com outro valor não", () => {
    const cargas = [
      {
        id: "c1",
        data: "2026-11-20",
        kwh: 30,
        custo: 1250,
        precoKwh: 42,
        local: "Atlante Matosinhos",
      },
    ];
    const r = linhasDosCarregamentos([item], conta({ cargas }));
    if (!r.ok) throw new Error(r.erro);
    expect(r.linhas[0].duplicata.correspondencia?.id).toBe("c1");
    const outro = linhasDosCarregamentos([{ ...item, custoCentimos: 2000 }], conta({ cargas }));
    if (!outro.ok) throw new Error(outro.erro);
    expect(outro.linhas[0].duplicata.status).toBe("new");
  });
});
