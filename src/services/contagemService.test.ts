// A cópia de segurança de antes da v1.2.0 (acréscimo 5 da especificação): grava-se uma vez, repõe
// os dados antigos e não perde o que se registou depois. E a confirmação das faturas antigas, que
// se pode repetir. Banco simulado em memória, com dados fictícios.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, DespesaCorrente } from "../types";
import { montarDadosFatura } from "../utils/cartoes-e-parcelas/fatura";

let banco: Record<string, unknown> = {};
let escritas: string[] = [];
let atualizacoes: Record<string, unknown>[] = [];

vi.mock("./firebase", () => ({ db: {} }));
vi.mock("./outbox", () => ({ exigirRede: async () => {}, gravarPatch: async () => {} }));
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => {} }));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  get: async (r: { caminho: string }) => ({ val: () => structuredClone(banco[r.caminho] ?? null) }),
  set: async (r: { caminho: string }, valor: unknown) => {
    escritas.push(r.caminho);
    banco[r.caminho] = structuredClone(valor);
  },
  update: async (_r: unknown, patch: Record<string, unknown>) => {
    atualizacoes.push(patch);
  },
  push: () => ({ key: "novo" }),
}));

const s = await import("./contagemService");

const UID = "u1";
const RAIZ = `users/${UID}/fin_v5`;
const COPIA = `users/${UID}/_seguranca/antesDaContagemV120`;
const DESFAZER = `users/${UID}/_seguranca/snapshotAntesRestauracao`;

const antes = { despesasCorrentes: { a: { valor: 100 } } };
const depois = { despesasCorrentes: { a: { valor: 100 }, b: { valor: 200 } } };

beforeEach(() => {
  banco = { [RAIZ]: structuredClone(antes) };
  escritas = [];
  atualizacoes = [];
});

describe("cópia de antes da contagem nova", () => {
  test("grava-se uma vez e nunca por cima", async () => {
    await s.guardarCopiaAntesDaContagem(UID);
    banco[RAIZ] = depois;
    await s.guardarCopiaAntesDaContagem(UID);
    expect(escritas).toEqual([COPIA]);
    expect(banco[COPIA]).toMatchObject({ versao: 1, dados: antes });
  });

  test("repor devolve os dados antigos e guarda os registos posteriores para desfazer", async () => {
    await s.guardarCopiaAntesDaContagem(UID);
    banco[RAIZ] = depois;
    await s.restaurarCopiaAntesDaContagem(UID);
    expect(banco[RAIZ]).toEqual(antes);
    expect(banco[DESFAZER]).toMatchObject({ dados: depois });
    expect(banco[COPIA]).toMatchObject({ dados: antes });
  });

  test("sem cópia não toca em nada", async () => {
    await expect(s.restaurarCopiaAntesDaContagem(UID)).rejects.toThrow();
    expect(escritas).toEqual([]);
  });
});

describe("confirmação das faturas antigas", () => {
  const cfg: ConfigConta = {
    ...CONFIG_PADRAO,
    contasCartoes: ["Cartao"],
    tipoCartao: { Cartao: "credit" },
    diaFechamentoFatura: { Cartao: 31 },
    diaVencimentoFatura: { Cartao: 21 },
  };
  const compra: DespesaCorrente = {
    id: "d",
    descricao: "Compra",
    valor: 10000,
    data: "2026-12-10",
    categoria: "Restaurantes",
    contaCartao: "Cartao",
  };
  const conta = (c: ConfigConta) => ({
    cfg: c,
    despesas: [compra],
    parcelas: [],
    dados: montarDadosFatura({
      despesas: [compra],
      despesasFixas: [],
      transferencias: [],
      parcelas: [],
      veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
      receitas: [],
    }),
  });
  const fatura = { cartao: "Cartao", mes: "2027-01", data: "2027-01-21", valor: 10000 };

  test("regista na data escolhida, sem conta de origem, e repetir não duplica", async () => {
    await s.concluirContagem(UID, conta(cfg), [fatura]);
    const lista = atualizacoes[0]["cfg/faturasPagas/Cartao/2027-01"];
    expect(lista).toMatchObject({
      pagamentos: [
        { id: "mig_Cartao_2027-01", data: "2027-01-21", valor: 10000, de: "", migracao: true },
      ],
    });
    const paga = {
      ...cfg,
      faturasPagas: { Cartao: { "2027-01": lista } },
    } as unknown as ConfigConta;
    await s.concluirContagem(UID, conta(paga), [fatura]);
    expect(Object.keys(atualizacoes[1])).toEqual(["cfg/contagemPorFatura"]);
  });
});
