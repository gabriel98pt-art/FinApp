// O desfazer/refazer partilhado a funcionar sobre as stores da nativa, com o banco simulado.
// Nada aqui toca na rede: `update` é um duplo que regista o que seria gravado.
import { iniciarSyncConta } from "@partilhado/services/syncService";
import { snapshotHistorico, useHistoricoStore } from "@partilhado/stores/historicoStore";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useToastStore } from "@partilhado/stores/toastStore";
import type { Receita } from "@partilhado/types";
import { limparEspelhos } from "./espelhos";

const mockUpdate = jest.fn<Promise<void>, [unknown, unknown]>(async () => {});

jest.mock("@partilhado/services/firebase", () => ({ db: {} }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  onValue: () => () => {},
  update: (r: unknown, v: unknown) => mockUpdate(r, v),
  set: jest.fn(),
  push: jest.fn(),
  remove: jest.fn(),
  get: jest.fn(),
  runTransaction: jest.fn(),
}));

const antes: Receita = {
  id: "r1",
  descricao: "Salário",
  valor: 150000,
  data: "2026-11-01",
  fonte: "S",
};
const depois: Receita = { ...antes, valor: 160000 };

/** O que `restaurarEstado` gravou na última chamada, só as receitas. */
function receitasGravadas(): Record<string, { valor: number }> {
  const [, valor] = mockUpdate.mock.calls.at(-1)!;
  return (valor as { receitas: Record<string, { valor: number }> }).receitas;
}

describe("historico (desfazer e refazer) na nativa", () => {
  // O aviso (toast) agenda um temporizador de 2,4 s: com o falso, o teste não o deixa pendente.
  beforeEach(() => {
    jest.useFakeTimers();
    mockUpdate.mockClear();
    limparEspelhos();
    useToastStore.setState({ mensagem: "", visivel: false });
  });
  afterEach(() => jest.useRealTimers());

  it("desfaz e refaz pelo `update` partilhado, só no caminho da conta", async () => {
    const parar = iniciarSyncConta("A");
    useReceitasStore.setState({ itens: [antes], carregado: true });
    snapshotHistorico(); // antes de editar
    useReceitasStore.setState({ itens: [depois] }); // a edição, já sincronizada

    await useHistoricoStore.getState().desfazer();
    expect(mockUpdate.mock.calls.at(-1)![0]).toEqual({ caminho: "users/A/fin_v5" });
    expect(receitasGravadas().r1.valor).toBe(150000);
    expect(useToastStore.getState().mensagem).toContain("Desfeito");

    await useHistoricoStore.getState().refazer();
    expect(receitasGravadas().r1.valor).toBe(160000);
    expect(useToastStore.getState().mensagem).toContain("Refeito");
    parar();
  });

  it("sem passos, desfazer não grava nada", async () => {
    const parar = iniciarSyncConta("A");
    await useHistoricoStore.getState().desfazer();
    await useHistoricoStore.getState().refazer();
    expect(mockUpdate).not.toHaveBeenCalled();
    parar();
  });

  it("trocar de conta zera a pilha: o desfazer de A nunca grava em B", async () => {
    const pararA = iniciarSyncConta("A");
    useReceitasStore.setState({ itens: [antes], carregado: true });
    snapshotHistorico();
    pararA();
    expect(useHistoricoStore.getState().uid).toBeNull();

    const pararB = iniciarSyncConta("B");
    expect(useHistoricoStore.getState().pilha.pilha).toHaveLength(0);
    await useHistoricoStore.getState().desfazer();
    expect(mockUpdate).not.toHaveBeenCalled();
    pararB();
  });

  it("falha ao gravar avisa em vez de calar", async () => {
    const parar = iniciarSyncConta("A");
    snapshotHistorico();
    mockUpdate.mockRejectedValueOnce(new Error("sem rede"));
    await useHistoricoStore.getState().desfazer();
    expect(useToastStore.getState().mensagem).toBe("Não foi possível desfazer.");
    parar();
  });
});
