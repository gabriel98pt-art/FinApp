import { describe, expect, test } from "vitest";
import type { DespesaCorrente, PagamentoFatura, Parcela } from "../../types";
import { mesmosPagamentos, montarPagamentoFatura } from "./pagamentosFatura";

const p1: PagamentoFatura = { id: "a", data: "2026-07-05", valor: 5000, de: "Conta D" };
const p2: PagamentoFatura = { id: "b", data: "2026-07-12", valor: 3000, de: "Conta D" };

describe("mesmosPagamentos", () => {
  test("duas listas vazias são iguais", () => {
    expect(mesmosPagamentos([], [])).toBe(true);
  });

  test("a mesma lista, mesmo em cópias, é igual", () => {
    expect(mesmosPagamentos([p1, p2], [{ ...p1 }, { ...p2 }])).toBe(true);
  });

  test("um pagamento a mais ou a menos é diferente", () => {
    expect(mesmosPagamentos([p1], [p1, p2])).toBe(false);
    expect(mesmosPagamentos([p1, p2], [p1])).toBe(false);
    expect(mesmosPagamentos([], [p1])).toBe(false);
  });

  test("qualquer campo diferente conta: valor, data, id, de onde saiu", () => {
    expect(mesmosPagamentos([p1], [{ ...p1, valor: 5001 }])).toBe(false);
    expect(mesmosPagamentos([p1], [{ ...p1, data: "2026-07-06" }])).toBe(false);
    expect(mesmosPagamentos([p1], [{ ...p1, id: "z" }])).toBe(false);
    expect(mesmosPagamentos([p1], [{ ...p1, de: "Conta E" }])).toBe(false);
  });

  test("a ordem conta: é a ordem em que estão guardados", () => {
    expect(mesmosPagamentos([p1, p2], [p2, p1])).toBe(false);
  });

  test("de ausente e de undefined são o mesmo (formato antigo sem `from`)", () => {
    const semDe: PagamentoFatura = { id: "x", data: "", valor: 1000 };
    expect(mesmosPagamentos([semDe], [{ ...semDe, de: undefined }])).toBe(true);
    expect(mesmosPagamentos([semDe], [{ ...semDe, de: "Conta D" }])).toBe(false);
  });
});

describe("montarPagamentoFatura", () => {
  const telemovel: Parcela = {
    id: "pA",
    descricao: "Telemóvel",
    total: 30000,
    numParcelas: 3,
    primeiroMes: "2026-06",
    categoria: "Compras",
    cartao: "Visa A",
    autoDebit: true,
    pagoPorMes: {},
  };
  const base = {
    cartao: "Visa A",
    mes: "2026-07",
    de: "Conta D",
    data: "2026-07-15",
    devido: 40000,
    pagamentosAtuais: [] as PagamentoFatura[],
    parcelas: [telemovel],
    despesas: [] as DespesaCorrente[],
  };
  const ids = () => {
    let n = 0;
    return () => `ID_${++n}`;
  };

  test("um pagamento parcial: a lista, o lançamento e a parte proporcional da prestação", () => {
    const r = montarPagamentoFatura({ ...base, valor: 20000 }, ids());
    expect(Object.keys(r.atualizacoes)).toEqual([
      "despesasCorrentes/ID_1",
      "cfg/faturasPagas/Visa A/2026-07",
      "despesasCorrentes/ID_2",
    ]);
    expect((r.atualizacoes["despesasCorrentes/ID_2"] as DespesaCorrente).valor).toBe(5000);
    expect(r.pagamentos).toEqual([{ id: "ID_1", data: "2026-07-15", valor: 20000, de: "Conta D" }]);
    expect(r.despesas.map((d) => d.id)).toEqual(["ID_1", "ID_2"]);
    expect(r.parcelas[0].pagoPorMes).toEqual({});
  });

  test("quitar marca a parcela «fatura» no estado seguinte, sem mexer na original", () => {
    const r = montarPagamentoFatura({ ...base, valor: 40000 }, ids());
    expect(r.atualizacoes["parcelas/pA/pagoPorMes/2026-06"]).toBe("fatura");
    expect(r.parcelas[0].pagoPorMes).toEqual({ "2026-06": "fatura" });
    expect(telemovel.pagoPorMes).toEqual({});
  });

  test("fecha 2, vence 9, a partir de dez/2026: quitar marca a parcela do próprio mês da fatura", () => {
    const dezembro = { ...telemovel, primeiroMes: "2026-12" };
    const r = montarPagamentoFatura(
      {
        ...base,
        mes: "2026-12",
        valor: 40000,
        parcelas: [dezembro],
        diaFechamento: 2,
        diaVencimento: 9,
      },
      ids(),
    );
    expect(r.atualizacoes["parcelas/pA/pagoPorMes/2026-12"]).toBe("fatura");
    // Sem os dias, o ciclo é o de novembro e a parcela de dezembro fica por resolver.
    const sem = montarPagamentoFatura(
      { ...base, mes: "2026-12", valor: 40000, parcelas: [dezembro] },
      ids(),
    );
    expect(sem.atualizacoes["parcelas/pA/pagoPorMes/2026-12"]).toBeUndefined();
  });

  test("o estado seguinte alimenta o pagamento seguinte (a prestação não se conta duas vezes)", () => {
    const novoId = ids();
    const a = montarPagamentoFatura({ ...base, valor: 10000 }, novoId);
    const b = montarPagamentoFatura(
      {
        ...base,
        valor: 30000,
        pagamentosAtuais: a.pagamentos,
        despesas: a.despesas,
        parcelas: a.parcelas,
      },
      novoId,
    );
    // 10000 × 10000 ÷ 40000 = 2500 no primeiro; no segundo quita e falta 10000 - 2500.
    expect((a.atualizacoes["despesasCorrentes/ID_2"] as DespesaCorrente).valor).toBe(2500);
    expect((b.atualizacoes["despesasCorrentes/ID_4"] as DespesaCorrente).valor).toBe(7500);
    expect(b.pagamentos.map((p) => p.id)).toEqual(["ID_1", "ID_3"]);
  });

  test("um pagamento antigo sem `de` não deixa undefined na lista", () => {
    const antigo: PagamentoFatura = { id: "x", data: "2026-07-01", valor: 100, de: undefined };
    const r = montarPagamentoFatura(
      { ...base, valor: 100, pagamentosAtuais: [antigo], parcelas: [] },
      ids(),
    );
    expect("de" in r.pagamentos[0]).toBe(false);
  });
});
