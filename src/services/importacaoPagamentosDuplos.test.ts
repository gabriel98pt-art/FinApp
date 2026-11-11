// DEFEITO ANTIGO (anterior à caixa de saída), por corrigir na fase P6: dois pagamentos do mesmo
// cartão e mês no MESMO extrato partem da mesma lista de pagamentos (a do ecrã), por isso o segundo
// `pagarFatura` grava a lista sem o primeiro. Os dois lançamentos «fat» são criados, mas a lista
// `cfg/faturasPagas/{cartão}/{mês}` fica só com um e a fatura mostra menos dinheiro pago do que saiu.
// O teste escreve o comportamento CORRETO e está marcado `fails`: passa enquanto o defeito existir e
// avisa (falha) quando alguém o corrigir, para tirar a marca. Ver PENDENCIAS.md.

import { describe, expect, it, vi } from "vitest";
import type { LinhaAnalisada } from "../types";

const escritos: Record<string, unknown> = {};
let contador = 0;
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("../stores/historicoStore", () => ({
  snapshotHistorico: vi.fn(),
  comHistoricoSuprimido: async <T>(fn: () => Promise<T>) => fn(),
}));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: `k${++contador}` }),
  update: vi.fn(async (_r: unknown, mudancas: Record<string, unknown>) => {
    Object.assign(escritos, mudancas);
  }),
}));

import { confirmarImportacao } from "./importacaoService";

const pagamento = (id: number, valor: number) =>
  ({
    id,
    data: "2026-08-02",
    descricao: "PAGAMENTO CARTAO",
    valor: -valor,
    acao: "import",
    destino: "pagamento_fatura",
    contaOrigem: "Conta",
    fatCartaoEscolhido: "Gold",
    fatMesEscolhido: "2026-07",
    notaEscolhida: "",
  }) as unknown as LinhaAnalisada;

const contexto = {
  faturasPagas: {},
  parcelas: [],
  dados: {
    despesasFixas: [],
    despesasFixasVeiculo: [],
    despesasCorrentes: [],
    parcelas: [],
    transferencias: [],
  },
};

describe("importação: dois pagamentos da mesma fatura no mesmo extrato", () => {
  it.fails("a lista de pagamentos fica com os dois", async () => {
    await confirmarImportacao("u1", [pagamento(1, 5000), pagamento(2, 3000)], contexto);
    const lancamentosFat = Object.keys(escritos).filter((k) => k.startsWith("despesasCorrentes/"));
    // Os dois lançamentos foram criados (isto está certo)...
    expect(lancamentosFat).toHaveLength(2);
    // ...mas a lista só tem o último (defeito): devia ter os dois.
    const lista = escritos["cfg/faturasPagas/Gold/2026-07"] as { pagamentos: unknown[] };
    expect(lista.pagamentos).toHaveLength(2);
  });
});
