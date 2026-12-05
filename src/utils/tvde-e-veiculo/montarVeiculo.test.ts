import { describe, expect, test } from "vitest";
import { canonico, CASOS_VEICULO, ID_FIXO, type CasoVeiculo } from "../../testes/casosRegisto";
import type { Abastecimento, DespesaVeiculo } from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";
import { calcularFatura, type DadosFatura } from "../cartoes-e-parcelas/fatura";
import {
  dimensaoDoVeiculo,
  montarCarga,
  montarDespesaVeiculo,
  palpiteDeQuantidade,
  rotuloAbastecimento,
  type EntradaCarga,
  type EntradaDespesaVeiculo,
} from "./montarVeiculo";

const carga = (e: Partial<EntradaCarga> = {}): EntradaCarga => ({
  dimensao: "eletrico",
  modo: "total",
  valor: 1250,
  quantidade: "25",
  data: "2026-07-15",
  local: "Ionity",
  conta: "",
  contasCartoes: [],
  frota: false,
  ...e,
});

const despesa = (e: Partial<EntradaDespesaVeiculo> = {}): EntradaDespesaVeiculo => ({
  descricao: "Revisão",
  valor: 12000,
  data: "2026-07-15",
  conta: "",
  contasCartoes: [],
  ...e,
});

/** O que a pessoa escreve num caso, passado à função pura que lhe corresponde. */
function montarDoCaso(c: CasoVeiculo) {
  const data = c.data === "hoje" ? "2026-07-15" : c.data === "ontem" ? "2026-07-14" : c.data;
  const valor = Number(c.digitos);
  if (c.tipo === "despesaVeiculo") {
    return montarDespesaVeiculo({
      descricao: c.descricao,
      valor,
      data,
      conta: c.conta,
      contasCartoes: c.contas,
    });
  }
  const dimensao = dimensaoDoVeiculo(c.tipoVeiculo, c.dimensao ?? "eletrico");
  // O palpite preenche a quantidade quando a pessoa não a escreve.
  const quantidade =
    c.quantidade ||
    palpiteDeQuantidade(
      (c.cargasExistentes ?? []) as unknown as Abastecimento[],
      c.local,
      valor,
      dimensao,
      c.modo,
    ) ||
    "";
  return montarCarga({
    dimensao,
    modo: c.modo,
    valor,
    quantidade,
    data,
    local: c.local,
    conta: c.conta,
    contasCartoes: c.contas,
    frota: c.frota === true,
  });
}

describe("montarVeiculo: os casos partilhados com a web e a nativa", () => {
  test.each(CASOS_VEICULO.map((c) => [c.nome, c] as const))("%s", (_nome, c) => {
    const r = montarDoCaso(c);
    if ("erro" in c.esperado) {
      expect(r).toEqual({ ok: false, erro: c.esperado.erro });
      return;
    }
    if (!r.ok) throw new Error(r.erro);
    const caminho =
      c.tipo === "carga" ? `veiculo/cargas/${ID_FIXO}` : `veiculo/despesas/${ID_FIXO}`;
    // O que segue para o banco: sem undefined, no caminho do registo.
    expect(canonico({ [caminho]: semIndefinidos(r.dados) })).toBe(canonico(c.esperado.pacote));
  });
});

describe("montarCarga: o dinheiro e as unidades", () => {
  test("modo total: o preço por kWh arredonda e o custo fica como escrito", () => {
    const r = montarCarga(carga({ valor: 4999, quantidade: "13" }));
    expect(r).toMatchObject({ ok: true, dados: { custo: 4999, precoKwh: 385, kwh: 13 } });
  });

  test("modo unidade: o custo é a quantidade vezes o preço, em cêntimos inteiros", () => {
    const r = montarCarga(carga({ modo: "unidade", valor: 35, quantidade: "7,25" }));
    if (!r.ok) throw new Error(r.erro);
    expect(r.dados.custo).toBe(Math.round(7.25 * 35));
    expect(Number.isInteger(r.dados.custo)).toBe(true);
    expect(r.dados.precoKwh).toBe(35);
  });

  test("aceita ponto ou vírgula, mas só um número escrito normalmente", () => {
    expect(montarCarga(carga({ quantidade: "12.5" }))).toMatchObject({ ok: true });
    expect(montarCarga(carga({ quantidade: "12,5" }))).toMatchObject({ ok: true });
    expect(montarCarga(carga({ quantidade: " 12,5 " }))).toMatchObject({ ok: true });
    // A web, com `parseFloat`, aceitaria estes (12, 100 e 1.234): a nativa recusa-os.
    for (const mau of ["12abc", "1e2", "1,234.5", "-3", "", "abc", "0", "0,00", ","]) {
      expect(montarCarga(carga({ quantidade: mau }))).toEqual({
        ok: false,
        erro: "kWh inválido.",
      });
    }
    expect(montarCarga(carga({ dimensao: "combustao", quantidade: "x" }))).toEqual({
      ok: false,
      erro: "Litros inválido.",
    });
  });

  test("um texto de kWh maior que 10 caracteres é recusado, não cortado", () => {
    expect(montarCarga(carga({ quantidade: "1234567890" }))).toMatchObject({ ok: true });
    expect(montarCarga(carga({ quantidade: "12345678901" }))).toEqual({
      ok: false,
      erro: "kWh inválido.",
    });
    expect(montarCarga(carga({ quantidade: `1${"0".repeat(400)}` }))).toEqual({
      ok: false,
      erro: "kWh inválido.",
    });
  });

  test("zero é válido (carregador grátis); vazio, NaN, negativo e fração não", () => {
    expect(montarCarga(carga({ valor: 0 }))).toMatchObject({
      ok: true,
      dados: { custo: 0, precoKwh: 0 },
    });
    for (const mau of [null, NaN, -1, 12.5, Infinity]) {
      expect(montarCarga(carga({ valor: mau }))).toEqual({
        ok: false,
        erro: "Valor inválido. Use por exemplo 12,50",
      });
    }
  });

  test("com o valor a 0 não pede cartão, nos dois modos, e grava sem contaCartao", () => {
    for (const modo of ["total", "unidade"] as const) {
      const r = montarCarga(carga({ modo, valor: 0, contasCartoes: ["Nubank"] }));
      if (!r.ok) throw new Error(r.erro);
      expect(r.dados).toMatchObject({ custo: 0, precoKwh: 0, kwh: 25 });
      expect(semIndefinidos(r.dados)).not.toHaveProperty("contaCartao");
    }
    expect(
      montarCarga(carga({ valor: 0, conta: "Nubank", contasCartoes: ["Nubank"] })),
    ).toMatchObject({ ok: true, dados: { contaCartao: "Nubank" } });
  });

  test("com valor acima de 0 o cartão continua obrigatório, mesmo que o custo arredonde a 0", () => {
    const recusa = { ok: false, erro: "Escolha o cartão ou conta." };
    expect(montarCarga(carga({ valor: 1, contasCartoes: ["Nubank"] }))).toEqual(recusa);
    expect(
      montarCarga(
        carga({ modo: "unidade", valor: 1, quantidade: "0,1", contasCartoes: ["Nubank"] }),
      ),
    ).toEqual(recusa);
  });

  test("a nota vai aparada; vazia ou só com espaços não cria a chave", () => {
    expect(montarCarga(carga({ nota: "  Cashback " }))).toMatchObject({
      ok: true,
      dados: { nota: "Cashback" },
    });
    for (const nota of [undefined, "", "   "]) {
      const r = montarCarga(carga({ nota }));
      if (!r.ok) throw new Error(r.erro);
      expect(semIndefinidos(r.dados)).not.toHaveProperty("nota");
    }
  });

  test("no modo unidade o erro de valor fala do preço por kWh ou por litro", () => {
    expect(montarCarga(carga({ modo: "unidade", valor: null }))).toEqual({
      ok: false,
      erro: "Preço/kWh inválido.",
    });
    expect(montarCarga(carga({ modo: "unidade", dimensao: "combustao", valor: null }))).toEqual({
      ok: false,
      erro: "Preço/litro inválido.",
    });
  });

  test("um custo que não cabe em cêntimos inteiros seguros é recusado", () => {
    expect(
      montarCarga(carga({ modo: "unidade", valor: 99999999, quantidade: "9999999999" })),
    ).toEqual({ ok: false, erro: "Valor inválido. Use por exemplo 12,50" });
  });

  test("data que não existe é recusada", () => {
    for (const data of ["2026-02-30", "2026-13-01", "ontem", ""]) {
      expect(montarCarga(carga({ data }))).toEqual({
        ok: false,
        erro: "Escolha uma data válida.",
      });
    }
  });

  test("o local só com espaços não conta; o escrito vai sem espaços nas pontas", () => {
    expect(montarCarga(carga({ local: "   " }))).toEqual({
      ok: false,
      erro: "Escolha o local do abastecimento.",
    });
    expect(montarCarga(carga({ local: " Casa " }))).toMatchObject({
      ok: true,
      dados: { local: "Casa" },
    });
  });

  test("não grava quilometragem nem campos vazios: sem undefined depois de semIndefinidos", () => {
    const r = montarCarga(carga());
    if (!r.ok) throw new Error(r.erro);
    const gravado = semIndefinidos(r.dados);
    expect(Object.keys(gravado).sort()).toEqual(["custo", "data", "kwh", "local", "precoKwh"]);
    expect(Object.values(gravado).every((v) => v !== undefined)).toBe(true);
  });
});

describe("montarDespesaVeiculo", () => {
  test.each([
    ["vazio", null],
    ["zero", 0],
    ["negativo", -100],
    ["NaN", NaN],
    ["fração de cêntimo", 10.5],
  ])("valor %s é recusado", (_nome, valor) => {
    expect(montarDespesaVeiculo(despesa({ valor }))).toEqual({
      ok: false,
      erro: "Valor inválido. Use por exemplo 12,50",
    });
  });

  test("descrição só com espaços e data que não existe são recusadas", () => {
    expect(montarDespesaVeiculo(despesa({ descricao: "   " }))).toEqual({
      ok: false,
      erro: "Escreva uma descrição.",
    });
    expect(montarDespesaVeiculo(despesa({ data: "2026-02-30" }))).toEqual({
      ok: false,
      erro: "Escolha uma data válida.",
    });
  });

  test("a categoria é sempre Veículo", () => {
    const r = montarDespesaVeiculo(despesa());
    expect(r).toMatchObject({ ok: true, dados: { categoria: "Veículo" } });
  });
});

describe("palpiteDeQuantidade", () => {
  const cargas = [
    { id: "a", data: "2026-07-01", kwh: 20, precoKwh: 50, custo: 1000, local: "Ionity" },
    { id: "b", data: "2026-07-05", kwh: 20, precoKwh: 40, custo: 800, local: "Ionity" },
    { id: "c", data: "2026-07-03", litros: 30, precoLitro: 150, custo: 4500, local: "Ionity" },
  ] as Abastecimento[];

  test("usa o preço da carga mais recente naquele local e dimensão, com vírgula e 2 casas", () => {
    expect(palpiteDeQuantidade(cargas, "Ionity", 1000, "eletrico", "total")).toBe("25,00");
    expect(palpiteDeQuantidade(cargas, "Ionity", 3000, "combustao", "total")).toBe("20,00");
  });

  test("uma recarga grátis mais recente não apaga o palpite do local", () => {
    const comGratis = [
      ...cargas,
      { id: "d", data: "2026-07-09", kwh: 15, precoKwh: 0, custo: 0, local: "Ionity" },
      { id: "e", data: "2026-07-09", litros: 10, precoLitro: 0, custo: 0, local: "Ionity" },
    ] as Abastecimento[];
    expect(palpiteDeQuantidade(comGratis, "Ionity", 1000, "eletrico", "total")).toBe("25,00");
    expect(palpiteDeQuantidade(comGratis, "Ionity", 3000, "combustao", "total")).toBe("20,00");
  });

  test("sem histórico, sem custo ou no modo preço por unidade não adivinha", () => {
    expect(palpiteDeQuantidade(cargas, "Casa", 1000, "eletrico", "total")).toBeUndefined();
    expect(palpiteDeQuantidade(cargas, "", 1000, "eletrico", "total")).toBeUndefined();
    expect(palpiteDeQuantidade(cargas, "Ionity", null, "eletrico", "total")).toBeUndefined();
    expect(palpiteDeQuantidade(cargas, "Ionity", 0, "eletrico", "total")).toBeUndefined();
    expect(palpiteDeQuantidade(cargas, "Ionity", 1000, "eletrico", "unidade")).toBeUndefined();
  });
});

describe("rótulos e dimensão", () => {
  test("só o veículo 100% elétrico diz «Carga Elétrica»", () => {
    expect(rotuloAbastecimento("eletrico")).toBe("Carga Elétrica");
    expect(rotuloAbastecimento("combustao")).toBe("Abastecimento");
    expect(rotuloAbastecimento("hibrido")).toBe("Abastecimento");
  });

  test("só o híbrido escolhe a dimensão; sem tipo cai em elétrico", () => {
    expect(dimensaoDoVeiculo("hibrido", "combustao")).toBe("combustao");
    expect(dimensaoDoVeiculo("eletrico", "combustao")).toBe("eletrico");
    expect(dimensaoDoVeiculo("combustao", "eletrico")).toBe("combustao");
    expect(dimensaoDoVeiculo(undefined, "combustao")).toBe("eletrico");
  });
});

// A prova das faturas: as funções são as MESMAS que a web usa (`calcularFatura`). Uma carga e uma
// despesa do veículo pagas no cartão entram na fatura do ciclo, e uma recarga da frota não.
describe("a carga e a despesa do veículo na fatura do cartão (mesmas funções da web)", () => {
  const cfg = { diaFechamentoFatura: { Nubank: 31 }, diaVencimentoFatura: { Nubank: 31 } };
  const dados = (cargas: Abastecimento[], despesasVeiculo: DespesaVeiculo[]): DadosFatura => ({
    despesasFixas: [],
    despesasFixasVeiculo: [],
    despesasCorrentes: [],
    parcelas: [],
    transferencias: [],
    cargas,
    despesasVeiculo,
  });
  const criarCarga = (e: Partial<EntradaCarga>): Abastecimento => {
    const r = montarCarga(carga({ conta: "Nubank", contasCartoes: ["Nubank"], ...e }));
    if (!r.ok) throw new Error(r.erro);
    return { id: ID_FIXO, ...r.dados };
  };
  const criarDespesa = (e: Partial<EntradaDespesaVeiculo>): DespesaVeiculo => {
    const r = montarDespesaVeiculo(despesa({ conta: "Nubank", contasCartoes: ["Nubank"], ...e }));
    if (!r.ok) throw new Error(r.erro);
    return { id: "D1", ...r.dados };
  };

  test("a fatura de agosto soma a carga e a despesa de julho pagas no cartão", () => {
    const d = dados([criarCarga({ valor: 1250 })], [criarDespesa({ valor: 12000 })]);
    expect(calcularFatura("Nubank", "2026-08", d, cfg).devido).toBe(13250);
    expect(calcularFatura("Nubank", "2026-07", d, cfg).devido).toBe(0);
    expect(calcularFatura("Nubank", "2026-09", d, cfg).devido).toBe(0);
  });

  test("a recarga da frota fica registada mas não entra na fatura", () => {
    const d = dados([criarCarga({ valor: 1250, frota: true })], []);
    expect(calcularFatura("Nubank", "2026-08", d, cfg).devido).toBe(0);
  });

  test("a carga sem cartão não entra em nenhuma fatura", () => {
    const sem = montarCarga(carga({ valor: 1250 }));
    if (!sem.ok) throw new Error(sem.erro);
    const d = dados([{ id: ID_FIXO, ...sem.dados }], []);
    expect(calcularFatura("Nubank", "2026-08", d, cfg).devido).toBe(0);
  });

  test("custo zero (carregador grátis) não mexe na fatura", () => {
    const d = dados([criarCarga({ valor: 0 })], []);
    expect(calcularFatura("Nubank", "2026-08", d, cfg).devido).toBe(0);
  });
});
