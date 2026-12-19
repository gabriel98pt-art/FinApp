// A cópia de segurança de antes da v1.2.0 (acréscimo 5 da especificação): grava-se uma vez, repõe
// os dados antigos e não perde o que se registou depois. E a confirmação das faturas antigas, que
// se pode repetir. Banco simulado em memória, com dados fictícios.
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, DespesaCorrente, Parcela } from "../types";
import {
  faturasPorConfirmar,
  temHistoricoDeCartao,
} from "../utils/cartoes-e-parcelas/debitoAutomatico";
import { calcularFatura, montarDadosFatura } from "../utils/cartoes-e-parcelas/fatura";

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
    // Como no RTDB: escrever num campo atualiza o nó de cima.
    const i = r.caminho.lastIndexOf("/");
    const acima = banco[r.caminho.slice(0, i)];
    if (acima) (acima as Record<string, unknown>)[r.caminho.slice(i + 1)] = valor;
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

  test("só se repõe uma vez: a segunda não escreve por cima do «desfazer»", async () => {
    await s.guardarCopiaAntesDaContagem(UID);
    banco[RAIZ] = depois;
    await s.restaurarCopiaAntesDaContagem(UID);
    await expect(s.restaurarCopiaAntesDaContagem(UID)).rejects.toThrow("uma vez");
    expect(banco[DESFAZER]).toMatchObject({ dados: depois });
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

  test("outro aparelho com dados antigos grava os mesmos ids, também o das parcelas", async () => {
    const parcela = {
      id: "p1",
      descricao: "TV",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-12",
      cartao: "Cartao",
      autoDebit: true,
      pagoPorMes: {},
    } as unknown as Parcela;
    const velho = {
      ...conta(cfg),
      parcelas: [parcela],
      dados: { ...conta(cfg).dados, parcelas: [parcela] },
    };
    const total = { ...fatura, valor: 20000 };
    await s.concluirContagem(UID, velho, [total]);
    await s.concluirContagem(UID, velho, [total]);
    expect(Object.keys(atualizacoes[1])).toEqual(Object.keys(atualizacoes[0]));
    expect(Object.keys(atualizacoes[0])).toContain(
      "despesasCorrentes/mig_Cartao_2027-01_p1_2026-12",
    );
  });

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

describe("quem vê o aviso", () => {
  const cfg: ConfigConta = {
    ...CONFIG_PADRAO,
    contasCartoes: ["Cartao"],
    tipoCartao: { Cartao: "credit" },
    diaFechamentoFatura: { Cartao: 31 },
    diaVencimentoFatura: { Cartao: 21 },
  };
  const dados = (despesas: DespesaCorrente[]) =>
    montarDadosFatura({
      despesas,
      despesasFixas: [],
      transferencias: [],
      parcelas: [],
      veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
      receitas: [],
    });

  test("conta nova não tem histórico; uma compra deste mês já é histórico", () => {
    expect(temHistoricoDeCartao(cfg, dados([]), "2026-12-19")).toBe(false);
    const compra = { id: "d", descricao: "Compra", valor: 100, data: "2026-12-10" };
    const lista = [{ ...compra, categoria: "Mercado", contaCartao: "Cartao" }];
    expect(temHistoricoDeCartao(cfg, dados(lista), "2026-12-19")).toBe(true);
  });
});

describe("confirmar as faturas antigas com uma parcela marcada à mão no próprio cartão", () => {
  test("não cobra a parcela outra vez", async () => {
    const cfg: ConfigConta = {
      ...CONFIG_PADRAO,
      contasCartoes: ["Conta", "Cartao"],
      tipoCartao: { Conta: "debit", Cartao: "credit" },
      diaFechamentoFatura: { Cartao: 2 },
      diaVencimentoFatura: { Cartao: 9 },
    };
    const lancamento = { categoria: "Casa", contaCartao: "Cartao" };
    const despesas: DespesaCorrente[] = [
      { ...lancamento, id: "c1", descricao: "Compra", valor: 20000, data: "2026-07-10" },
      {
        ...lancamento,
        id: "m1",
        descricao: "TV",
        valor: 10000,
        data: "2026-08-05",
        origem: "parc",
        parcelaId: "tv",
        parcelaMes: "2026-08",
      },
    ];
    const parcelas: Parcela[] = [
      {
        id: "tv",
        descricao: "TV",
        total: 30000,
        numParcelas: 3,
        primeiroMes: "2026-08",
        categoria: "Casa",
        cartao: "Cartao",
        pagoPorMes: { "2026-08": true },
      },
    ];
    const contaCom = (c: ConfigConta) => ({
      cfg: c,
      dados: montarDadosFatura({
        despesas,
        parcelas,
        despesasFixas: [],
        transferencias: [],
        receitas: [],
        veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
      }),
      despesas,
      parcelas,
    });
    const emAberto = (c: ConfigConta) =>
      faturasPorConfirmar(c, contaCom(c).dados, "2026-12-19").map((f) => [f.mes, f.valor]);

    const antesDeConfirmar = faturasPorConfirmar(cfg, contaCom(cfg).dados, "2026-12-19");
    expect(antesDeConfirmar[0]).toMatchObject({ mes: "2026-09", valor: 30000 });
    await s.concluirContagem(UID, contaCom(cfg), antesDeConfirmar.slice(0, 1));

    const gravado = atualizacoes[0]!["cfg/faturasPagas/Cartao/2026-09"];
    expect(gravado).toBeDefined();
    const depois = { ...cfg, faturasPagas: { Cartao: { "2026-09": gravado } } } as ConfigConta;
    expect(emAberto(depois)).toEqual(emAberto(cfg).slice(1));
    expect(calcularFatura("Cartao", "2026-09", contaCom(depois).dados, depois)).toMatchObject({
      devido: 30000,
      restante: 0,
    });
  });
});
