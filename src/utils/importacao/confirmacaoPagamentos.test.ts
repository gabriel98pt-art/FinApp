// Pagamentos de fatura na confirmação da importação (P6d), em função pura: o pacote de cada caso de
// `testes/casosImportacaoPagamentos.ts` é o escrito à mão, byte a byte; o estado final aplicado à
// conta é o escrito à mão; o encadeamento de dois pagamentos da mesma fatura; as recusas.
import { describe, expect, it, vi } from "vitest";
import { aplicarPacoteImportacao } from "../../testes/aplicarPacoteImportacao";
import { idN } from "../../testes/casosImportacaoEscrita";
import {
  CASOS_PAGAMENTOS,
  MASTER,
  MES_FATURA,
  cfgPagamentos,
  contaDePagamentos,
  contextoDePagamentos,
  estadoEsperadoPagamentos,
  linhaPagamento,
} from "../../testes/casosImportacaoPagamentos";
import {
  ErroImportacao,
  MSG_PAGAMENTO_FATURA,
  MSG_PAGAMENTO_INVALIDO,
  montarPacoteImportacao,
  previsaoDosPagamentos,
  vistasDasFaturas,
  type DominioNovoId,
} from "./confirmacaoImportacao";

vi.mock("../../services/firebase", () => ({ db: {}, auth: {} }));

function contador() {
  const pedidos: DominioNovoId[] = [];
  return {
    pedidos,
    novoId: (d: DominioNovoId) => {
      pedidos.push(d);
      return idN(pedidos.length);
    },
  };
}

const semUndefined = (v: unknown): boolean =>
  v === undefined
    ? false
    : v === null || typeof v !== "object"
      ? true
      : Object.values(v).every(semUndefined);

function montar(linhas: ReturnType<typeof linhaPagamento>[], comFaturas = true) {
  const conta = contaDePagamentos();
  const { pedidos, novoId } = contador();
  const r = montarPacoteImportacao({
    linhas,
    apagar: [],
    despesasFixas: conta.fixas,
    despesas: conta.despesas,
    temContas: cfgPagamentos().contasCartoes.length > 0,
    novoId,
    faturas: comFaturas ? contextoDePagamentos(conta) : undefined,
  });
  return { ...r, pedidos, conta };
}

describe("pagamentos de fatura: o pacote único de cada caso é o escrito à mão", () => {
  for (const c of CASOS_PAGAMENTOS) {
    it(c.nome, () => {
      const { pacote, total, pedidos, conta } = montar(c.linhas);
      expect(JSON.stringify(pacote)).toBe(JSON.stringify(c.pacote));
      expect(total).toBe(c.total);
      // Um id por lançamento e por prestação arrastada; todos no domínio das despesas ou receitas.
      expect(pedidos).toHaveLength(
        Object.keys(c.pacote).filter((k) => /^(despesasCorrentes|receitas)\//.test(k)).length,
      );
      expect(semUndefined(pacote)).toBe(true);
      expect(aplicarPacoteImportacao(conta, pacote)).toEqual(estadoEsperadoPagamentos(c.efeito));
    });
  }

  it("os ids dos pagamentos vêm depois dos lançamentos, cargas e transferências, e cada pagamento pede o seu primeiro", () => {
    const c = CASOS_PAGAMENTOS.find((x) => x.nome === "pagamento com outros lançamentos")!;
    expect(montar(c.linhas).pedidos).toEqual([
      "receitas",
      "despesasCorrentes",
      "despesasCorrentes",
    ]);
  });
});

describe("pagamentos de fatura: o encadeamento", () => {
  it("dois pagamentos da mesma fatura: a lista final leva os dois e o segundo desconta o que o primeiro contou", () => {
    const { pacote } = montar([linhaPagamento(0, 10000), linhaPagamento(1, 5000)]);
    const lista = pacote[`cfg/faturasPagas/Visa A/${MES_FATURA}`] as {
      pagamentos: { id: string; valor: number }[];
    };
    expect(lista.pagamentos.map((p) => [p.id, p.valor])).toEqual([
      ["ID_1", 10000],
      ["ID_3", 5000],
    ]);
    // 2500 + 1250 = 3750, tanto como um único pagamento de 150,00 (10000 × 15000 ÷ 40000).
    expect((pacote["despesasCorrentes/ID_2"] as { valor: number }).valor).toBe(2500);
    expect((pacote["despesasCorrentes/ID_4"] as { valor: number }).valor).toBe(1250);
  });

  it("quitar em dois pagamentos conta a parcela uma só vez: 2500 + 7500 = 10000", () => {
    const { pacote } = montar([linhaPagamento(0, 10000), linhaPagamento(1, 30000)]);
    expect((pacote["despesasCorrentes/ID_2"] as { valor: number }).valor).toBe(2500);
    expect((pacote["despesasCorrentes/ID_4"] as { valor: number }).valor).toBe(7500);
    expect(pacote["parcelas/pP/pagoPorMes/2026-07"]).toBe("fatura");
  });

  it("pagar a mais depois de quitar não cria outro lançamento de prestação", () => {
    const { pacote } = montar([linhaPagamento(0, 40000), linhaPagamento(1, 1000)]);
    expect(Object.keys(pacote).filter((k) => k.startsWith("despesasCorrentes/"))).toEqual([
      "despesasCorrentes/ID_1",
      "despesasCorrentes/ID_2",
      "despesasCorrentes/ID_3",
    ]);
  });

  it("faturas diferentes não se misturam, mesmo com a mesma parcela de fundo", () => {
    const { pacote } = montar([linhaPagamento(0, 10000), linhaPagamento(1, 10000, MASTER)]);
    expect(Object.keys(pacote).filter((k) => k.startsWith("cfg/"))).toEqual([
      `cfg/faturasPagas/Visa A/${MES_FATURA}`,
      `cfg/faturasPagas/${MASTER}/${MES_FATURA}`,
    ]);
  });
});

describe("pagamentos de fatura: o que se recusa", () => {
  it("sem o contexto das faturas um pagamento marcado recusa, e não pede nenhum id", () => {
    let erro: unknown;
    const { pedidos, novoId } = contador();
    const conta = contaDePagamentos();
    try {
      montarPacoteImportacao({
        linhas: [linhaPagamento(0, 100)],
        apagar: [],
        despesasFixas: conta.fixas,
        despesas: conta.despesas,
        temContas: true,
        novoId,
      });
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(ErroImportacao);
    expect((erro as ErroImportacao).codigo).toBe("pagamento_fatura");
    expect((erro as ErroImportacao).message).toBe(MSG_PAGAMENTO_FATURA);
    expect(pedidos).toEqual([]);
  });

  it("um pagamento de fatura desmarcado não precisa do contexto", () => {
    const conta = contaDePagamentos();
    const { novoId } = contador();
    const r = montarPacoteImportacao({
      linhas: [{ ...linhaPagamento(0, 100), acao: "skip" }],
      apagar: [],
      despesasFixas: conta.fixas,
      despesas: conta.despesas,
      temContas: true,
      novoId,
    });
    expect(r.pacote).toEqual({});
  });

  it("uma linha de pagamento sem cartão ou sem conta de origem é incompleta", () => {
    let erro: unknown;
    try {
      montar([{ ...linhaPagamento(0, 100), fatCartaoEscolhido: "" }]);
    } catch (e) {
      erro = e;
    }
    expect((erro as ErroImportacao).codigo).toBe("incompleta");
  });

  it("um pagamento de valor zero é recusado antes de qualquer id", () => {
    let erro: unknown;
    const { novoId, pedidos } = contador();
    const conta = contaDePagamentos();
    try {
      montarPacoteImportacao({
        linhas: [linhaPagamento(0, 0)],
        apagar: [],
        despesasFixas: conta.fixas,
        despesas: conta.despesas,
        temContas: true,
        novoId,
        faturas: contextoDePagamentos(conta),
      });
    } catch (e) {
      erro = e;
    }
    expect((erro as ErroImportacao).message).toBe(MSG_PAGAMENTO_INVALIDO);
    expect(pedidos).toEqual([]);
  });
});

describe("a previsão e as vistas das faturas (o que a folha de confirmação mostra e confere)", () => {
  it("previsão: o que fica por pagar depois de cada pagamento, encadeado", () => {
    const conta = contaDePagamentos();
    const p = previsaoDosPagamentos(
      [linhaPagamento(0, 10000), linhaPagamento(1, 5000), linhaPagamento(2, 30000, MASTER)],
      contextoDePagamentos(conta),
    );
    expect(p.map((x) => [x.linhaId, x.cartao, x.valor, x.devido, x.porPagarDepois])).toEqual([
      [0, "Visa A", 10000, 40000, 30000],
      [1, "Visa A", 5000, 40000, 25000],
      [2, MASTER, 30000, 30000, 0],
    ]);
  });

  it("previsão: pagar a mais deixa 0 por pagar (nunca negativo) e as linhas de fora não contam", () => {
    const p = previsaoDosPagamentos(
      [linhaPagamento(0, 99999), { ...linhaPagamento(1, 100), acao: "skip" }],
      contextoDePagamentos(),
    );
    expect(p).toHaveLength(1);
    expect(p[0].porPagarDepois).toBe(0);
  });

  it("vistas: uma por cartão e mês, com o devido automático e a lista de pagamentos de agora", () => {
    const conta = contaDePagamentos();
    conta.faturasPagas = {
      "Visa A": {
        [MES_FATURA]: { pagamentos: [{ id: "x", data: "2026-08-01", valor: 100, de: "Conta D" }] },
      },
    };
    const v = vistasDasFaturas(
      [linhaPagamento(0, 1), linhaPagamento(1, 2), linhaPagamento(2, 3, MASTER)],
      contextoDePagamentos(conta),
    );
    expect(v.map((x) => [x.cartao, x.mes, x.devido, x.pagamentos.length])).toEqual([
      ["Visa A", MES_FATURA, 40000, 1],
      [MASTER, MES_FATURA, 30000, 0],
    ]);
  });
});
