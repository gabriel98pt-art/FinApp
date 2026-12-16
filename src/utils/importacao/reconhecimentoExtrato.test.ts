import { describe, expect, it, vi } from "vitest";
import type { ContextoFaturas } from "../../services/importacaoService";
import type { DespesaFixa, LinhaExtrato, Parcela } from "../../types";
import { analisarLinha, type ContextoAnalise } from "./importacao";
import {
  reconhecerFixa,
  reconhecerPagamentoFatura,
  reconhecerParcelaDoMes,
} from "./reconhecimentoExtrato";

vi.mock("../../services/firebase", () => ({ db: {}, auth: {} }));

const saida = (valor: number, data: string, descricao = "DEBITO DIRETO XYZ"): LinhaExtrato => ({
  data,
  descricao,
  valor: -valor,
});

const fixa = (extra: Partial<DespesaFixa> = {}): DespesaFixa => ({
  id: "f1",
  descricao: "Ginasio",
  valor: 3000,
  categoria: "Saúde",
  pagoPorMes: {},
  diaVencimento: 10,
  ...extra,
});

describe("reconhecerFixa", () => {
  it("casa com o mesmo valor perto do dia de vencimento", () => {
    expect(reconhecerFixa(saida(3000, "2026-12-11"), [fixa()], [])).toEqual({
      id: "f1",
      descricao: "Ginasio",
      mes: "2026-12",
    });
  });
  it("aceita 2 cêntimos de folga e recusa 3", () => {
    expect(reconhecerFixa(saida(3002, "2026-12-10"), [fixa()], [])).not.toBeNull();
    expect(reconhecerFixa(saida(3003, "2026-12-10"), [fixa()], [])).toBeNull();
  });
  it("recusa o dia fora da janela de 3 dias", () => {
    expect(reconhecerFixa(saida(3000, "2026-12-14"), [fixa()], [])).toBeNull();
    expect(reconhecerFixa(saida(3000, "2026-12-13"), [fixa()], [])).not.toBeNull();
  });
  it("vencimento no fim do mês debitado no início do seguinte", () => {
    const r = reconhecerFixa(saida(3000, "2026-12-01"), [fixa({ diaVencimento: 30 })], []);
    expect(r?.mes).toBe("2026-11");
  });
  it("ignora entradas, sem dia de vencimento, já paga, fora do prazo e de cartão de crédito", () => {
    expect(reconhecerFixa({ ...saida(3000, "2026-12-10"), valor: 3000 }, [fixa()], [])).toBeNull();
    expect(
      reconhecerFixa(saida(3000, "2026-12-10"), [fixa({ diaVencimento: undefined })], []),
    ).toBeNull();
    expect(
      reconhecerFixa(saida(3000, "2026-12-10"), [fixa({ pagoPorMes: { "2026-12": true } })], []),
    ).toBeNull();
    expect(reconhecerFixa(saida(3000, "2026-12-10"), [fixa({ fim: "2026-11" })], [])).toBeNull();
    expect(
      reconhecerFixa(saida(3000, "2026-12-10"), [fixa({ contaCartao: "Cartao A" })], ["Cartao A"]),
    ).toBeNull();
    // Um cartão que não é de crédito não exclui.
    expect(
      reconhecerFixa(saida(3000, "2026-12-10"), [fixa({ contaCartao: "Conta B" })], ["Cartao A"]),
    ).not.toBeNull();
  });
  it("duas candidatas: nenhuma, a não ser que só uma tenha nome parecido", () => {
    const duas = [fixa(), fixa({ id: "f2", descricao: "Seguro casa" })];
    expect(reconhecerFixa(saida(3000, "2026-12-10"), duas, [])).toBeNull();
    expect(reconhecerFixa(saida(3000, "2026-12-10", "Seguro casa"), duas, [])?.id).toBe("f2");
  });
});

const parcela = (extra: Partial<Parcela> = {}): Parcela => ({
  id: "p1",
  descricao: "Frigorifico",
  total: 60000,
  numParcelas: 4,
  primeiroMes: "2026-10",
  pagoPorMes: {},
  diaVencimento: 5,
  overridePorMes: { "2026-12": 14000 },
  ...extra,
});

describe("reconhecerParcelaDoMes", () => {
  it("usa o valor do mês da linha, não o do primeiro mês", () => {
    expect(
      reconhecerParcelaDoMes(saida(14000, "2026-12-05", "PAG.PRESTACAO N. 3"), [parcela()])?.id,
    ).toBe("p1");
    expect(reconhecerParcelaDoMes(saida(15000, "2026-12-05"), [parcela()])).toBeNull();
  });
  it("ignora parcelas de cartão e dia fora da janela", () => {
    expect(
      reconhecerParcelaDoMes(saida(14000, "2026-12-05"), [parcela({ cartao: "Cartao A" })]),
    ).toBeNull();
    expect(reconhecerParcelaDoMes(saida(14000, "2026-12-20"), [parcela()])).toBeNull();
  });
  it("classificarLancamento sugere-a com confiança média", () => {
    const l = analisarLinha(saida(14000, "2026-12-05", "PAG.PRESTACAO N. 3"), 0, {
      ...ctxBase(),
      parcelas: [parcela()],
    });
    expect(l.classificacao).toMatchObject({ confianca: "medium", incerto: true });
    expect(l.classificacao.motivo).toBe("parcela (valor do mês): Frigorifico");
  });
});

const fixaCartao = (cartao: string, valor: number): DespesaFixa =>
  fixa({
    id: `fc-${cartao}`,
    descricao: `Compras ${cartao}`,
    contaCartao: cartao,
    valor,
    inicio: "2026-11",
    fim: "2026-11",
  });

function faturasDe(
  cartoes: Record<string, number>,
  pagos: Record<string, number> = {},
): ContextoFaturas {
  return {
    faturasPagas: Object.fromEntries(
      Object.entries(pagos).map(([c, valor]) => [
        c,
        { "2026-12": { pagamentos: [{ id: "x", data: "2026-12-01", valor }] } },
      ]),
    ),
    parcelas: [],
    dados: {
      despesasFixas: Object.entries(cartoes).map(([c, v]) => fixaCartao(c, v)),
      despesasFixasVeiculo: [],
      despesasCorrentes: [],
      parcelas: [],
      transferencias: [],
    },
  };
}

describe("reconhecerPagamentoFatura", () => {
  const linha = (v: number) => saida(v, "2026-12-15", "PAGAMENTO CARTAO");
  it("total: o valor é igual ao que falta pagar", () => {
    const f = faturasDe({ "Cartao A": 50000, "Cartao B": 20000 });
    expect(reconhecerPagamentoFatura(linha(50000), ["Cartao A", "Cartao B"], f)).toEqual({
      tipo: "total",
      cartao: "Cartao A",
      mes: "2026-12",
    });
  });
  it("total depois de um pagamento parcial: conta o que falta", () => {
    const f = faturasDe({ "Cartao A": 50000 }, { "Cartao A": 20000 });
    expect(reconhecerPagamentoFatura(linha(30000), ["Cartao A"], f)?.tipo).toBe("total");
  });
  it("parcial com um só cartão em aberto sugere o cartão", () => {
    const f = faturasDe({ "Cartao A": 50000 });
    expect(reconhecerPagamentoFatura(linha(10000), ["Cartao A"], f)).toMatchObject({
      tipo: "parcial",
      cartao: "Cartao A",
    });
  });
  it("parcial com vários cartões em aberto não escolhe cartão", () => {
    const f = faturasDe({ "Cartao A": 50000, "Cartao B": 40000 });
    expect(reconhecerPagamentoFatura(linha(10000), ["Cartao A", "Cartao B"], f)).toEqual({
      tipo: "parcial",
      cartao: null,
      mes: null,
    });
  });
  it("duas faturas com o mesmo valor em aberto: nenhuma sugestão", () => {
    const f = faturasDe({ "Cartao A": 50000, "Cartao B": 50000 });
    expect(reconhecerPagamentoFatura(linha(50000), ["Cartao A", "Cartao B"], f)).toBeNull();
  });
  it("mais do que o em aberto, ou nada em aberto: nada", () => {
    expect(
      reconhecerPagamentoFatura(linha(60000), ["Cartao A"], faturasDe({ "Cartao A": 50000 })),
    ).toBeNull();
    expect(reconhecerPagamentoFatura(linha(1000), ["Cartao A"], faturasDe({}))).toBeNull();
  });
});

function ctxBase(): ContextoAnalise {
  return {
    parcelas: [],
    categoriasConfiguradas: [],
    despesasHistorico: [],
    receitasHistorico: [],
    existentes: [],
    locaisCarregamento: [],
    cargasHistorico: [],
  };
}

describe("analisarLinha com o reconhecimento", () => {
  it("pagamento de fatura vem com cartão e mês sugeridos, editáveis", () => {
    const l = analisarLinha(saida(50000, "2026-12-15", "PAGAMENTO CARTAO DE CREDITO"), 0, {
      ...ctxBase(),
      cartoesCredito: ["Cartao A"],
      faturas: faturasDe({ "Cartao A": 50000 }),
    });
    expect(l.destino).toBe("pagamento_fatura");
    expect(l.fatCartaoEscolhido).toBe("Cartao A");
    expect(l.fatMesEscolhido).toBe("2026-12");
    expect(l.sugestaoFatura?.tipo).toBe("total");
  });
  it("sem o contexto das faturas fica em falta cartão, como antes", () => {
    const l = analisarLinha(
      saida(50000, "2026-12-15", "PAGAMENTO CARTAO DE CREDITO"),
      0,
      ctxBase(),
    );
    expect(l.fatCartaoEscolhido).toBe("");
    expect(l.sugestaoFatura).toBeUndefined();
  });
  it("a fixa fica só sugerida, nunca marcada", () => {
    const l = analisarLinha(saida(3000, "2026-12-10"), 0, { ...ctxBase(), fixas: [fixa()] });
    expect(l.sugestaoFixa?.id).toBe("f1");
    expect(l.fixaMarcada).toBeUndefined();
    expect(l.acao).toBe("import");
  });
  it("um pagamento de fatura já registado dá aviso de duplicata", () => {
    const l = analisarLinha(saida(50000, "2026-12-15", "PAGAMENTO CARTAO DE CREDITO"), 0, {
      ...ctxBase(),
      existentes: [
        {
          id: "d1",
          data: "2026-12-15",
          valor: -50000,
          descricao: "Pagamento de fatura Cartao A",
          origem: "despesa",
        },
      ],
    });
    expect(l.duplicata.status).not.toBe("new");
  });
});
