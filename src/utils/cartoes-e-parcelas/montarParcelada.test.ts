import { describe, expect, test } from "vitest";
import { canonico, CASOS_PARCELADA, ID_FIXO, type CasoParcelada } from "../../testes/casosRegisto";
import type { DadosFatura } from "./fatura";
import type { Parcela } from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";
import { calcularFatura } from "./fatura";
import {
  ATALHOS_PARCELAS,
  debitoDiretoSugerido,
  MAX_PARCELAS,
  montarParcelada,
  OUTROS_NUMEROS_DE_PARCELAS,
  type EntradaParcelada,
} from "./montarParcelada";
import { diaVencimentoEfetivo, mesesDaParcela, totalDaCompra, valorDaParcela } from "./parcelas";
import { vencimentosDeParcelas } from "./vencimentos";

const entrada = (e: Partial<EntradaParcelada> = {}): EntradaParcelada => ({
  descricao: "Telemóvel",
  valor: 60000,
  data: "2026-07-15",
  etiqueta: "Lazer",
  conta: "Nubank",
  opcoes: ["Lazer", "Outros"],
  contasCartoes: ["Nubank", "Carteira"],
  numParcelas: 3,
  modo: "total",
  debitoDireto: true,
  intermediador: "",
  ...e,
});

/** O que a pessoa escreve num caso, passado a entrada da função pura. */
function entradaDoCaso(c: CasoParcelada): EntradaParcelada {
  return entrada({
    descricao: c.descricao,
    valor: Number(c.digitos),
    data: c.data === "hoje" ? "2026-07-15" : c.data,
    etiqueta: c.etiqueta,
    conta: c.conta,
    opcoes: c.categorias,
    contasCartoes: c.contas,
    numParcelas: c.numParcelas,
    modo: c.modo,
    debitoDireto: c.debitoDireto ?? debitoDiretoSugerido(c.conta, c.tipoCartao),
    intermediador: c.intermediador,
  });
}

/** A parcela criada, com id, como a conta a devolve. */
function criar(e: Partial<EntradaParcelada> = {}): Parcela {
  const r = montarParcelada(entrada(e));
  if (!r.ok) throw new Error(r.erro);
  return { id: ID_FIXO, ...r.dados };
}

describe("montarParcelada: os casos partilhados com a web e a nativa", () => {
  // Os casos `soWeb` testam o campo do dia, que a nativa não tem.
  const casos = CASOS_PARCELADA.filter((c) => c.soWeb === undefined);
  test.each(casos.map((c) => [c.nome, c] as const))("%s", (_nome, c) => {
    const r = montarParcelada(entradaDoCaso(c));
    if ("erro" in c.esperado) {
      expect(r).toEqual({ ok: false, erro: c.esperado.erro });
      return;
    }
    if (!r.ok) throw new Error(r.erro);
    // O que segue para o banco: sem undefined, no caminho da parcela.
    expect(canonico({ [`parcelas/${ID_FIXO}`]: semIndefinidos(r.dados) })).toBe(
      canonico(c.esperado.pacote),
    );
  });
});

describe("montarParcelada: o dinheiro", () => {
  test("a soma das prestações dá exatamente o total, para qualquer número de parcelas", () => {
    for (const total of [1, 2, 3, 5599, 10000, 100001, 99999999]) {
      for (let n = 2; n <= MAX_PARCELAS; n++) {
        const p = criar({ valor: total, numParcelas: n });
        const prestacoes = mesesDaParcela(p).map((m) => valorDaParcela(p, m));
        expect(prestacoes).toHaveLength(n);
        expect(prestacoes.reduce((s, v) => s + v, 0)).toBe(total);
        // Cêntimos inteiros, e a diferença entre duas prestações nunca passa de um cêntimo.
        expect(prestacoes.every((v) => Number.isInteger(v) && v >= 0)).toBe(true);
        expect(Math.max(...prestacoes) - Math.min(...prestacoes)).toBeLessThanOrEqual(1);
      }
    }
  });

  test("o resto da divisão fica para as primeiras parcelas, como na web (55,99 em 3x)", () => {
    const p = criar({ valor: 5599 });
    expect(mesesDaParcela(p).map((m) => valorDaParcela(p, m))).toEqual([1867, 1866, 1866]);
  });

  test("um cêntimo em 3 parcelas: 1, 0, 0", () => {
    const p = criar({ valor: 1 });
    expect(mesesDaParcela(p).map((m) => valorDaParcela(p, m))).toEqual([1, 0, 0]);
  });

  test("sei o valor da parcela: o total é a parcela vezes n, sem resto", () => {
    const p = criar({ modo: "parcela", valor: 1999, numParcelas: 6 });
    expect(p.total).toBe(totalDaCompra(1999, 6, "parcela"));
    expect(p.total).toBe(11994);
    expect(mesesDaParcela(p).map((m) => valorDaParcela(p, m))).toEqual(Array(6).fill(1999));
  });

  test.each([
    ["vazio", null],
    ["zero", 0],
    ["negativo", -100],
    ["NaN", NaN],
    ["fração de cêntimo", 12.5],
  ])("valor %s é recusado", (_nome, valor) => {
    expect(montarParcelada(entrada({ valor }))).toEqual({
      ok: false,
      erro: "Valor inválido. Use por exemplo 12,50",
    });
  });
});

describe("montarParcelada: o número de parcelas", () => {
  test.each([0, 1, -3, 2.5, NaN, Infinity])("%s é recusado: pelo menos 2", (n) => {
    expect(montarParcelada(entrada({ numParcelas: n }))).toEqual({
      ok: false,
      erro: "Escolha pelo menos 2 parcelas",
    });
  });

  test("37 ou mais é recusado (o seletor da web acaba nas 36)", () => {
    expect(montarParcelada(entrada({ numParcelas: 37 }))).toEqual({
      ok: false,
      erro: "No máximo 36 parcelas.",
    });
    expect(montarParcelada(entrada({ numParcelas: 120 }))).toMatchObject({ ok: false });
  });

  test("2 e 36 passam", () => {
    expect(montarParcelada(entrada({ numParcelas: 2 }))).toMatchObject({ ok: true });
    expect(montarParcelada(entrada({ numParcelas: 36 }))).toMatchObject({ ok: true });
  });

  test("os números do seletor são de 2 a 36 sem os atalhos", () => {
    expect(ATALHOS_PARCELAS).toEqual([3, 6, 9, 12]);
    expect(OUTROS_NUMEROS_DE_PARCELAS).toHaveLength(35 - 4);
    expect(OUTROS_NUMEROS_DE_PARCELAS[0]).toBe(2);
    expect(OUTROS_NUMEROS_DE_PARCELAS.at(-1)).toBe(36);
    for (const a of ATALHOS_PARCELAS) expect(OUTROS_NUMEROS_DE_PARCELAS).not.toContain(a);
  });
});

describe("montarParcelada: o resto do formulário", () => {
  test.each([
    ["2026-11-26", 26],
    ["2026-12-31", 31],
    ["2026-10-31", 31],
    ["2026-07-01", 1],
    ["2027-02-28", 28],
  ])("o dia do vencimento é o da data do 1.º pagamento (%s)", (data, dia) => {
    expect(criar({ data }).diaVencimento).toBe(dia);
  });

  test("em débito direto o dia também se grava, mas vale o da fatura do cartão", () => {
    const p = criar({ data: "2026-11-26" });
    expect(p.autoDebit).toBe(true);
    expect(p.diaVencimento).toBe(26);
    expect(diaVencimentoEfetivo(p, { Nubank: 10 })).toBe(10);
    // Cartão sem dia de fatura configurado: fica o dia da data.
    expect(diaVencimentoEfetivo(p, {})).toBe(26);
  });

  test("descrição vazia ou só com espaços é recusada; a escrita guarda-se como veio", () => {
    expect(montarParcelada(entrada({ descricao: "" }))).toMatchObject({ ok: false });
    expect(montarParcelada(entrada({ descricao: "  " }))).toMatchObject({ ok: false });
    expect(criar({ descricao: " Telemóvel " }).descricao).toBe(" Telemóvel ");
  });

  test("havendo cartões, escolher um é obrigatório; sem cartões fica sem cartão", () => {
    expect(montarParcelada(entrada({ conta: "" }))).toEqual({
      ok: false,
      erro: "Escolha o cartão ou conta.",
    });
    expect(criar({ conta: "", contasCartoes: [] }).cartao).toBeNull();
  });

  test("a data tem de existir; só conta o mês dela", () => {
    expect(montarParcelada(entrada({ data: "2026-02-30" }))).toEqual({
      ok: false,
      erro: "Escolha uma data válida.",
    });
    expect(criar({ data: "2026-12-31" }).primeiroMes).toBe("2026-12");
  });

  test("categoria vazia cai em Outros pelo nome; intermediador vazio some do pacote", () => {
    expect(criar({ etiqueta: "" }).categoria).toBe("Outros");
    const p = criar();
    expect(Object.keys(semIndefinidos(p))).not.toContain("intermediador");
    expect(p.pagoPorMes).toEqual({});
  });

  test("o débito direto sugerido segue o tipo do cartão", () => {
    const tipos = { Nubank: "credit", Carteira: "debit" } as const;
    expect(debitoDiretoSugerido("Nubank", tipos)).toBe(true);
    expect(debitoDiretoSugerido("Carteira", tipos)).toBe(false);
    expect(debitoDiretoSugerido("", tipos)).toBe(false);
    expect(debitoDiretoSugerido("Desconhecido", tipos)).toBe(false);
  });
});

// A prova das faturas: as funções são as MESMAS que a web usa (`calcularFatura`), e cada total é
// comparado com uma conta feita à mão aqui no teste (a prestação `i` de um total `t` em `n` vale
// `floor(t / n)` mais um cêntimo para as primeiras `t mod n`).
const aMao = (total: number, n: number, i: number) =>
  Math.floor(total / n) + (i < total % n ? 1 : 0);

const dados = (parcelas: Parcela[]): DadosFatura => ({
  despesasFixas: [],
  despesasFixasVeiculo: [],
  despesasCorrentes: [],
  parcelas,
  transferencias: [],
});

describe("a parcela criada na fatura do cartão (mesmas funções da web)", () => {
  // A fatura de um mês cobre o ciclo do mês ANTERIOR: a primeira prestação (julho) cai na fatura
  // de agosto.
  const cfg = { diaFechamentoFatura: { Nubank: 31 }, diaVencimentoFatura: { Nubank: 31 } };

  test("55,99 em 3x a partir de julho: faturas de agosto, setembro e outubro", () => {
    const p = criar({ valor: 5599 });
    const total = (mes: string) => calcularFatura("Nubank", mes, dados([p]), cfg).devido;
    expect(total("2026-07")).toBe(0);
    expect([total("2026-08"), total("2026-09"), total("2026-10")]).toEqual([
      aMao(5599, 3, 0),
      aMao(5599, 3, 1),
      aMao(5599, 3, 2),
    ]);
    expect([total("2026-08"), total("2026-09"), total("2026-10")]).toEqual([1867, 1866, 1866]);
    expect(total("2026-11")).toBe(0);
  });

  test("atravessa a virada de ano: 6x a partir de novembro, 3 faturas seguidas e a soma toda", () => {
    const p = criar({ valor: 60001, numParcelas: 6, data: "2026-11-20" });
    const meses = ["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05"];
    const faturas = meses.map((m) => calcularFatura("Nubank", m, dados([p]), cfg).devido);
    expect(faturas).toEqual([0, 1, 2, 3, 4, 5].map((i) => aMao(60001, 6, i)));
    expect(faturas.slice(0, 3)).toEqual([10001, 10000, 10000]);
    expect(faturas.reduce((s, v) => s + v, 0)).toBe(60001);
    expect(calcularFatura("Nubank", "2027-06", dados([p]), cfg).devido).toBe(0);
  });

  test("soma-se às despesas do cartão e a outra parcela do mesmo cartão", () => {
    const p = criar({ valor: 5599 });
    const outra = { ...criar({ valor: 3000, numParcelas: 2 }), id: "OUTRA" };
    const d = {
      ...dados([p, outra]),
      despesasCorrentes: [
        {
          id: "D1",
          descricao: "Café",
          valor: 250,
          data: "2026-07-20",
          categoria: "Outros",
          contaCartao: "Nubank",
        },
      ],
    };
    expect(calcularFatura("Nubank", "2026-08", d, cfg).devido).toBe(1867 + 1500 + 250);
    expect(calcularFatura("Nubank", "2026-09", d, cfg).devido).toBe(1866 + 1500);
    expect(calcularFatura("Nubank", "2026-10", d, cfg).devido).toBe(1866);
  });

  test("sem débito direto entra na fatura; noutro cartão não entra na deste", () => {
    const semDebito = criar({ debitoDireto: false });
    const outroCartao = criar({ conta: "Carteira" });
    expect(calcularFatura("Nubank", "2026-08", dados([semDebito]), cfg).devido).toBe(
      calcularFatura("Nubank", "2026-08", dados([criar({ debitoDireto: true })]), cfg).devido,
    );
    expect(calcularFatura("Nubank", "2026-08", dados([outroCartao]), cfg).devido).toBe(0);
  });

  test("vence no fim do mês: o dia 31 prende-se ao último dia de fevereiro", () => {
    const p = criar({ valor: 4001, numParcelas: 4, data: "2026-12-31" });
    // Sem cartão em débito direto, vale o dia da própria parcela.
    const semFatura = { ...p, autoDebit: false };
    const dias = (ps: Parcela[], mes: string) =>
      vencimentosDeParcelas(ps, mes, { Nubank: 31 }).map((v) => [v.dia, v.valor]);
    expect(dias([semFatura], "2026-12")).toEqual([["2026-12-31", aMao(4001, 4, 0)]]);
    expect(dias([semFatura], "2027-02")).toEqual([["2027-02-28", aMao(4001, 4, 2)]]);
    // Em débito direto sai com a fatura do cartão, que também vence a 31.
    expect(dias([p], "2027-02")).toEqual([["2027-02-28", aMao(4001, 4, 2)]]);
    expect(dias([p], "2027-04")).toEqual([]);
  });
});
