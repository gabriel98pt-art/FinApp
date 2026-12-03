// Agendar e confirmar sem rede, de ponta a ponta (F5): o serviço de lançamentos e a caixa de saída
// verdadeiros sobre um «disco» que sobrevive a fechar a app, e só o banco simulado. Prova que cada
// ação fica na caixa como UM só pacote e chega uma vez ao voltar a rede.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Registar from "./registarAgendadas";
import type { Agendada } from "../agendadas/agendadas";
import type { EntradaRegisto } from "@partilhado/utils/lancamentos/montarRegisto";

const mockDiscos = new Map<string, Map<string, string>>();
const mockDisco = (id: string) => {
  if (!mockDiscos.has(id)) mockDiscos.set(id, new Map());
  return mockDiscos.get(id)!;
};
jest.mock("react-native-mmkv", () => ({
  createMMKV: ({ id }: { id: string }) => {
    const d = mockDisco(id);
    return {
      set: (k: string, v: string) => void d.set(k, String(v)),
      getString: (k: string) => d.get(k),
      remove: (k: string) => d.delete(k),
      clearAll: () => d.clear(),
    };
  },
}));

const mockBanco = {
  servidor: {} as Record<string, unknown>,
  chamadas: [] as { caminho: string; patch: Record<string, unknown> }[],
  rede: true,
};
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
// Os avisos do sistema não correm aqui (o módulo nativo só existe no telemóvel).
jest.mock("../agendadas/avisos", () => ({
  prepararAvisos: jest.fn(async () => {}),
  pedirLicencaSePorDecidir: jest.fn(async () => {}),
  reconciliarAvisos: jest.fn(async () => {}),
}));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "NOVO" }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ caminho: r.caminho, patch });
    // Sem rede o RTDB deixa a promessa pendente; com rede aplica e confirma.
    if (!mockBanco.rede) return new Promise<void>(() => {});
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete mockBanco.servidor[`${r.caminho}/${k}`];
      else mockBanco.servidor[`${r.caminho}/${k}`] = v;
    }
    return Promise.resolve();
  },
  onValue: () => () => {},
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));

const banco = mockBanco;
let outbox: typeof Outbox;
let registar: typeof Registar;
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarAgendadas");
  /* eslint-enable @typescript-eslint/no-require-imports */
}
const RAIZ = "users/A/fin_v5";
const fila = () =>
  JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A") ?? "[]") as {
    patch: Record<string, unknown>;
  }[];

const entrada: EntradaRegisto = {
  tipo: "despesa",
  descricao: "Renda",
  valor: 85000,
  data: "2999-12-20",
  etiqueta: "Casa",
  conta: "",
  opcoes: ["Casa", "Outros"],
  contasCartoes: [],
};
const agendada: Agendada = {
  id: "g1",
  tipo: "despesa",
  descricao: "Renda",
  valor: 85000,
  data: "2026-12-03",
  etiqueta: "Casa",
  conta: "",
  criadoEm: 1,
};
const cfg = { categoriasDespesa: ["Casa", "Outros"], fontesReceita: ["Outros"], contasCartoes: [] };

beforeEach(() => {
  jest.useFakeTimers();
  mockDiscos.clear();
  banco.servidor = {};
  banco.chamadas = [];
  banco.rede = true;
  reabrir();
});
afterEach(() => jest.useRealTimers());

describe("agendados sem rede", () => {
  it("agendar: um só pacote com os 7 campos, sem undefined; reabrir com rede grava uma vez", async () => {
    banco.rede = false;
    const avisar = jest.fn();
    const pedido = registar.agendarLancamento("A", entrada, avisar);
    await jest.advanceTimersByTimeAsync(5000);
    await expect(pedido).resolves.toEqual({ estado: "pedido" });
    expect(fila()).toHaveLength(1);
    const dados = fila()[0].patch["agendadas/NOVO"] as Record<string, unknown>;
    expect(Object.keys(fila()[0].patch)).toEqual(["agendadas/NOVO"]);
    expect(Object.keys(dados).sort()).toEqual(
      ["conta", "criadoEm", "data", "descricao", "etiqueta", "tipo", "valor"].sort(),
    );
    expect(dados).toMatchObject({ tipo: "despesa", valor: 85000, data: "2999-12-20", conta: "" });

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.servidor[`${RAIZ}/agendadas/NOVO`]).toEqual(dados);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("agendar com data de hoje ou passada não grava nada", async () => {
    const r = await registar.agendarLancamento("A", { ...entrada, data: "2020-01-01" });
    expect(r).toEqual({ estado: "invalido", erro: registar.MSG_DATA_FUTURA });
    expect(fila()).toHaveLength(0);
  });

  it("confirmar: cria o lançamento e apaga o agendado num SÓ pacote na caixa", async () => {
    banco.servidor[`${RAIZ}/agendadas/g1`] = { ...agendada, id: undefined };
    banco.rede = false;
    const avisar = jest.fn();
    const pedido = registar.confirmarAgendada("A", agendada, cfg, avisar);
    await jest.advanceTimersByTimeAsync(5000);
    await pedido;
    expect(fila()).toHaveLength(1);
    expect(fila()[0].patch).toEqual({
      "despesasCorrentes/NOVO": {
        descricao: "Renda",
        valor: 85000,
        data: "2026-12-03",
        categoria: "Casa",
      },
      "agendadas/g1": null,
    });

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.servidor[`${RAIZ}/despesasCorrentes/NOVO`]).toMatchObject({ valor: 85000 });
    expect(banco.servidor[`${RAIZ}/agendadas/g1`]).toBeUndefined();
  });

  it("confirmar com um cartão que já não existe não grava e diz porquê", async () => {
    const r = await registar.confirmarAgendada("A", { ...agendada, conta: "Antigo" }, cfg);
    expect(r.estado).toBe("invalido");
    expect(fila()).toHaveLength(0);
  });

  it("Editar e confirmar: um só pacote com o que a pessoa escreveu", async () => {
    banco.rede = false;
    const pedido = registar.confirmarComEdicao("A", "g1", {
      ...entrada,
      valor: 99900,
      data: "2026-12-03",
    });
    await jest.advanceTimersByTimeAsync(5000);
    await pedido;
    expect(fila()).toHaveLength(1);
    expect(fila()[0].patch["despesasCorrentes/NOVO"]).toMatchObject({ valor: 99900 });
    expect(fila()[0].patch["agendadas/g1"]).toBeNull();
  });

  it("não aconteceu e apagar: gravam null no caminho do agendado", async () => {
    banco.rede = false;
    const pedido = registar.removerAgendada("A", "g1", "Descartado");
    await jest.advanceTimersByTimeAsync(5000);
    await pedido;
    expect(fila()[0].patch).toEqual({ "agendadas/g1": null });
  });

  it("editar guarda por cima do mesmo caminho e mantém o criadoEm", async () => {
    banco.rede = false;
    const pedido = registar.editarAgendada("A", agendada, { ...entrada, valor: 70000 });
    await jest.advanceTimersByTimeAsync(5000);
    await pedido;
    expect(fila()[0].patch["agendadas/g1"]).toMatchObject({ valor: 70000, criadoEm: 1 });
  });
});
