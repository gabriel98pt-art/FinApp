// Paridade dos PAGAMENTOS DE FATURA na importação (P6d), lado da web: `confirmarImportacao` a sério,
// com `pagarFatura` a sério e só o ponto de escrita (`update`) simulado. Junta POR ORDEM todas as
// escritas e compara o ESTADO FINAL da conta com o escrito à mão em
// `testes/casosImportacaoPagamentos.ts` (a web grava em vários passos, a nativa num só pacote: o
// pacote compara-se na lógica e na nativa).
//
// DEFEITO DA WEB (anterior à P6d), marcado `fails`: dois pagamentos da MESMA fatura no mesmo extrato
// partem os dois da lista que o ecrã vê. O segundo grava a lista só com ele (o primeiro desaparece
// da lista, embora o lançamento dele exista) e calcula o «quitou?» sem o que o primeiro pagou: dois
// pagamentos que juntos quitam deixam a fatura por pagar e a parcela em débito direto por marcar. A
// nativa encadeia. Os testes escrevem o
// comportamento CORRETO e passam enquanto o defeito existir; quando alguém o corrigir falham, para
// tirar a marca. Ver `PENDENCIAS.md` e o gémeo `services/importacaoPagamentosDuplos.test.ts`.
import { beforeEach, describe, expect, it, test, vi } from "vitest";
import { aplicarEscritas, type Escrita } from "../testes/aplicarPacoteImportacao";
import {
  CASOS_PAGAMENTOS,
  contaDePagamentos,
  contextoDePagamentos,
  estadoEsperadoPagamentos,
} from "../testes/casosImportacaoPagamentos";

const escritas: Escrita[] = [];
let contador = 0;
vi.mock("./firebase", () => ({ db: {} }));
vi.mock("../stores/historicoStore", () => ({
  snapshotHistorico: vi.fn(),
  comHistoricoSuprimido: async <T>(fn: () => Promise<T>) => fn(),
}));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que os serviços os pedem.
  push: () => ({ key: `ID_${++contador}` }),
  update: vi.fn(async (_r: unknown, mudancas: Record<string, unknown>) => {
    escritas.push(...Object.entries(mudancas));
  }),
}));

import { confirmarImportacao } from "./importacaoService";

beforeEach(() => {
  contador = 0;
  escritas.length = 0;
});

describe("importação com pagamentos de fatura (web): a conta fica como o caso escrito à mão", () => {
  for (const c of CASOS_PAGAMENTOS) {
    // O defeito da web: ver o cabeçalho do ficheiro.
    const teste = c.defeitoNaWeb ? it.fails : it;
    teste(c.nome, async () => {
      const conta = contaDePagamentos();
      await confirmarImportacao("u1", c.linhas, contextoDePagamentos(conta));
      expect(aplicarEscritas(conta, escritas)).toEqual(estadoEsperadoPagamentos(c.efeito));
    });
  }

  test("o que a web faz mal nos dois da mesma fatura: a lista fica só com o último e a fatura não quita", async () => {
    const c = CASOS_PAGAMENTOS.find((x) => x.nome === "parcial e depois quitação na mesma fatura")!;
    const conta = contaDePagamentos();
    await confirmarImportacao("u1", c.linhas, contextoDePagamentos(conta));
    const fim = aplicarEscritas(conta, escritas);
    const lista = fim.faturasPagas?.["Visa A"]["2026-08"].pagamentos ?? [];
    // Pagou-se 100,00 + 300,00 = 400,00, mas a lista só tem os 300,00 do último...
    expect(lista.map((p) => [p.id, p.valor])).toEqual([["ID_3", 30000]]);
    // ...e como o «quitou?» também não viu os 100,00, a parcela nunca fica marcada «fatura».
    expect(fim.parcelas?.[0].pagoPorMes).toEqual({});
  });
});
