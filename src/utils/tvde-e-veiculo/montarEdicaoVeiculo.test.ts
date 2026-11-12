import { describe, expect, test } from "vitest";
import type { Abastecimento, DespesaVeiculo } from "../../types";
import { calcularFatura, type DadosFatura } from "../cartoes-e-parcelas/fatura";
import { semIndefinidos } from "../dados/semIndefinidos";
import {
  dimensaoDoAbastecimento,
  juntarDescricao,
  kmParaEditar,
  montarEdicaoCarga,
  montarEdicaoDespesaVeiculo,
  montarKm,
  quantidadeParaEditar,
  type EntradaEdicaoCarga,
} from "./montarEdicaoVeiculo";

// A prova principal é `testes/casosVeiculoEscrita.ts` (pacotes escritos à mão, iguais na web, na
// nativa e nos serviços). Aqui ficam as regras finas da lógica pura.

const CARGA: Abastecimento = {
  id: "c1",
  data: "2026-07-04",
  kwh: 20,
  precoKwh: 30,
  custo: 600,
  local: "Hub",
};
const entradaCarga = (e: Partial<EntradaEdicaoCarga> = {}): EntradaEdicaoCarga => ({
  modo: "total",
  valor: 600,
  quantidade: "20",
  data: "2026-07-04",
  local: "Hub",
  conta: "",
  sessao: "",
  nota: "",
  frota: false,
  ...e,
});

describe("a dimensão do abastecimento é a do próprio registo", () => {
  test("kWh é elétrico; litros, combustível; nenhum dos dois cai em combustível (como a web)", () => {
    expect(dimensaoDoAbastecimento(CARGA)).toBe("eletrico");
    expect(dimensaoDoAbastecimento({ ...CARGA, kwh: undefined, litros: 5 })).toBe("combustao");
    expect(dimensaoDoAbastecimento({ ...CARGA, kwh: undefined })).toBe("combustao");
  });
  test("a quantidade abre com vírgula", () => {
    expect(quantidadeParaEditar({ ...CARGA, kwh: 25.5 })).toBe("25,5");
    expect(quantidadeParaEditar({ ...CARGA, kwh: undefined, litros: 40 })).toBe("40");
  });
});

describe("montarEdicaoCarga", () => {
  test("a quantidade que não se mexeu vale o número do registo, mesmo mais comprida do que o campo", () => {
    const comprida = { ...CARGA, kwh: 12.3456789012, custo: 600 };
    const texto = quantidadeParaEditar(comprida);
    expect(texto.length).toBeGreaterThan(10);
    const r = montarEdicaoCarga(comprida, entradaCarga({ quantidade: texto }));
    expect(r.ok && r.registo.kwh).toBe(12.3456789012);
    // Escrita à mão, a mesma quantidade comprida recusa-se.
    expect(montarEdicaoCarga(comprida, entradaCarga({ quantidade: "12.3456789012" })).ok).toBe(
      false,
    );
  });

  test("ordem das recusas: local, quantidade, custo, data", () => {
    const erro = (e: Partial<EntradaEdicaoCarga>) => {
      const r = montarEdicaoCarga(CARGA, entradaCarga(e));
      return r.ok ? null : r.erro;
    };
    expect(erro({ local: "  ", quantidade: "x", valor: null })).toBe("Escolha o local.");
    expect(erro({ quantidade: "x", valor: null })).toBe("kWh inválido.");
    expect(erro({ valor: null })).toBe("Custo total inválido.");
    expect(erro({ modo: "unidade", valor: null })).toBe("Preço/kWh inválido.");
    expect(erro({ valor: 1.5 })).toBe("Custo total inválido.");
    expect(erro({ valor: -1 })).toBe("Custo total inválido.");
    expect(erro({ data: "2026-02-30" })).toBe("Escolha uma data válida.");
    expect(
      montarEdicaoCarga({ ...CARGA, kwh: undefined, litros: 4 }, entradaCarga({ valor: null })).ok,
    ).toBe(false);
  });

  test("um custo que não cabe em cêntimos inteiros seguros recusa-se", () => {
    const r = montarEdicaoCarga(
      CARGA,
      entradaCarga({ modo: "unidade", valor: Number.MAX_SAFE_INTEGER, quantidade: "2" }),
    );
    expect(r.ok).toBe(false);
  });

  test("o registo sai sem chaves de valor indefinido depois de `semIndefinidos`", () => {
    const r = montarEdicaoCarga(CARGA, entradaCarga());
    if (!r.ok) throw new Error(r.erro);
    const { id, ...resto } = r.registo;
    expect(id).toBe("c1");
    expect(Object.keys(semIndefinidos(resto)).sort()).toEqual([
      "custo",
      "data",
      "kwh",
      "local",
      "precoKwh",
    ]);
  });
});

describe("montarEdicaoDespesaVeiculo", () => {
  const D: DespesaVeiculo = {
    id: "d1",
    data: "2026-07-09",
    valor: 4500,
    categoria: "Manutenção",
    descricao: "Pneus",
    nota: "frente",
  };
  const entrada = { valor: 4500, descricao: "Pneus · frente", data: "2026-07-09", conta: "" };

  test("a categoria passa a Veículo e a nota sai; sem espelho não leva a ligação à fixa", () => {
    const r = montarEdicaoDespesaVeiculo(D, entrada);
    if (!r.ok) throw new Error(r.erro);
    expect(semIndefinidos({ ...r.registo })).toEqual({
      id: "d1",
      data: "2026-07-09",
      valor: 4500,
      categoria: "Veículo",
      descricao: "Pneus · frente",
    });
  });

  test("o espelho de uma fixa mantém origem, fixaId e fixaMes", () => {
    const espelho: DespesaVeiculo = { ...D, origem: "fixa", fixaId: "fx", fixaMes: "2026-07" };
    const r = montarEdicaoDespesaVeiculo(espelho, entrada);
    if (!r.ok) throw new Error(r.erro);
    expect(r.registo).toMatchObject({ origem: "fixa", fixaId: "fx", fixaMes: "2026-07" });
  });

  test("recusas, pela ordem da web: valor, descrição, data", () => {
    const erro = (e: Partial<Omit<typeof entrada, "valor">> & { valor?: number | null }) => {
      const r = montarEdicaoDespesaVeiculo(D, { ...entrada, ...e });
      return r.ok ? null : r.erro;
    };
    expect(erro({ valor: null, descricao: "" })).toBe("Valor inválido.");
    expect(erro({ valor: 0 })).toBe("Valor inválido.");
    expect(erro({ valor: 1.5 })).toBe("Valor inválido.");
    expect(erro({ descricao: "  " })).toBe("Descrição obrigatória.");
    expect(erro({ data: "2026-13-01" })).toBe("Escolha uma data válida.");
  });

  test("juntarDescricao junta nome e nota e ignora o que falta", () => {
    expect(juntarDescricao("Pneus", "frente")).toBe("Pneus · frente");
    expect(juntarDescricao(undefined, "só nota")).toBe("só nota");
    expect(juntarDescricao("Só nome", undefined)).toBe("Só nome");
    expect(juntarDescricao(undefined, undefined)).toBe("");
  });
});

describe("montarKm", () => {
  test("aceita números escritos normalmente, com vírgula ou ponto", () => {
    for (const [texto, km] of [
      ["1234", 1234],
      ["12345,5", 12345.5],
      ["1234.5", 1234.5],
      [",5", 0.5],
      ["5.", 5],
      ["  7 ", 7],
    ] as const) {
      const r = montarKm({ km: texto, data: "2026-07-15" });
      expect(r.ok && r.dados.km).toBe(km);
    }
  });

  test("recusa o que não é um número escrito normalmente, o zero e o que passa de 10 caracteres", () => {
    for (const texto of [
      "",
      "0",
      "0,0",
      "-5",
      "abc",
      "12abc",
      "1e2",
      "1.234,5",
      "10 000",
      "1,2,3",
      "12345678901",
    ]) {
      const r = montarKm({ km: texto, data: "2026-07-15" });
      expect(r.ok ? texto : "recusado").toBe("recusado");
    }
  });

  test("sem data cai em hoje; a data que não existe recusa; a nota aparada ou nenhuma", () => {
    const ok = montarKm({ km: "10", nota: "  Porto " });
    expect(ok.ok && ok.dados.nota).toBe("Porto");
    expect(ok.ok && ok.dados.data).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const semNota = montarKm({ km: "10", data: "2026-07-15", nota: "  " });
    expect(semNota.ok && "nota" in semNota.dados).toBe(false);
    expect(montarKm({ km: "10", data: "2026-02-30" })).toEqual({
      ok: false,
      erro: "Escolha uma data válida.",
    });
  });

  test("o km abre com vírgula", () => {
    expect(kmParaEditar({ id: "k", data: "2026-07-11", km: 12345.5 })).toBe("12345,5");
  });
});

// Apagar um abastecimento pago com cartão de crédito não mexe em mais nada: a fatura é calculada a
// partir do próprio abastecimento (as mesmas funções da web), por isso o total dela desce sozinho.
describe("apagar um abastecimento pago com cartão", () => {
  const cfg = { diaFechamentoFatura: { Visa: 31 }, diaVencimentoFatura: { Visa: 31 } };
  const dados = (cargas: Abastecimento[]): DadosFatura => ({
    despesasFixas: [],
    despesasFixasVeiculo: [],
    despesasCorrentes: [],
    parcelas: [],
    transferencias: [],
    cargas,
    despesasVeiculo: [],
  });
  const comCartao: Abastecimento = { ...CARGA, contaCartao: "Visa", custo: 600 };

  test("a fatura de agosto desce o valor do abastecimento", () => {
    expect(calcularFatura("Visa", "2026-08", dados([comCartao]), cfg).devido).toBe(600);
    expect(calcularFatura("Visa", "2026-08", dados([]), cfg).devido).toBe(0);
  });
});
