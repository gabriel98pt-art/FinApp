// DEFEITO ANTIGO (anterior à caixa de saída), que a app nativa corrige na P6c: a mesma despesa fixa
// apanhada em DOIS meses do mesmo extrato. `apagarExistentes` reescreve o nó `despesasFixas/{id}`
// inteiro duas vezes, ambas a partir da MESMA cópia (a do ecrã), por isso o segundo mês volta a pôr
// o primeiro como pago. A nativa grava só a folha `pagoPorMes/{mês}` de cada um (ver
// `utils/importacao/confirmacaoImportacao.ts`). O teste escreve o comportamento CORRETO e está
// marcado `fails`: passa enquanto o defeito existir e avisa (falha) quando alguém o corrigir, para
// tirar a marca. Gémeo de `importacaoPagamentosDuplos.test.ts`. Ver PENDENCIAS.md.

import { describe, expect, it, vi } from "vitest";
import type { DespesaFixa, ExistenteParaDedup } from "../types";

// O nó da fixa como o servidor o tem depois de cada escrita.
const servidor: Record<string, unknown> = {};
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("../stores/historicoStore", () => ({
  snapshotHistorico: vi.fn(),
  comHistoricoSuprimido: async <T>(fn: () => Promise<T>) => fn(),
}));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "k" }),
  set: vi.fn(async (r: { caminho: string }, valor: unknown) => {
    servidor[r.caminho] = valor;
  }),
  remove: vi.fn(async (r: { caminho: string }) => {
    delete servidor[r.caminho];
  }),
  update: vi.fn(),
}));

import { apagarExistentes } from "./importacaoService";

const fixa: DespesaFixa = {
  id: "fx1",
  descricao: "Internet Exemplo",
  valor: 3500,
  categoria: "Casa",
  pagoPorMes: { "2026-06": true, "2026-07": true },
};
const existente = (mes: string): ExistenteParaDedup => ({
  id: "fx1",
  data: `${mes}-05`,
  valor: -3500,
  descricao: "Internet Exemplo Casa",
  origem: "despesaFixa",
  mes,
});

describe("importação: a mesma despesa fixa apanhada em dois meses do mesmo extrato", () => {
  it.fails("os dois meses ficam por pagar", async () => {
    await apagarExistentes("u1", [existente("2026-06"), existente("2026-07")], [fixa], []);
    const no = servidor["users/u1/fin_v5/despesasFixas/fx1"] as DespesaFixa;
    // O defeito: o segundo `set` parte da cópia antiga e junho volta a ficar pago.
    expect(no.pagoPorMes).toEqual({ "2026-06": false, "2026-07": false });
  });
});
