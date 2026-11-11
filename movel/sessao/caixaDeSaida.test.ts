// A caixa de saída no MMKV da nativa, de ponta a ponta: o ficheiro de `src/services/outbox.ts`
// verdadeiro, o substituto `plataformaOutbox.native` (o jest espelha o Metro) e um «disco» que
// sobrevive a fechar a app (reimportar os módulos). Só o banco é simulado.
import type * as Outbox from "@partilhado/services/outbox";
import type * as ContaAtiva from "./contaAtiva";

/** O «disco» do MMKV: um mapa por id de armazém, que sobrevive a `jest.resetModules()`. */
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

/** O que o servidor simulado tem e o que recebeu. */
const mockBanco = {
  servidor: {} as Record<string, unknown>,
  chamadas: [] as { caminho: string; patch: Record<string, unknown> }[],
  rede: true,
  sessao: "A" as string | null,
};

jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: {
    get currentUser() {
      return mockBanco.sessao ? { uid: mockBanco.sessao } : null;
    },
  },
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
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

// Atalhos para o estado do banco simulado.
const banco = mockBanco;
let outbox: typeof Outbox;
let contaAtiva: typeof ContaAtiva;
/** «Fecha e reabre a app»: módulos novos, mesmo disco. */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  contaAtiva = require("./contaAtiva");
  /* eslint-enable @typescript-eslint/no-require-imports */
}
const assentar = () => new Promise((r) => setTimeout(r, 0));
const despesa = (id: string, valor = 250) => ({ [`despesasCorrentes/${id}`]: { valor } });

beforeEach(async () => {
  mockDiscos.clear();
  banco.servidor = {};
  banco.chamadas = [];
  banco.rede = true;
  banco.sessao = "A";
  reabrir();
});

describe("caixa de saída no MMKV", () => {
  it("o substituto nativo está ligado: o pacote fica no MMKV da caixa, não nos espelhos", async () => {
    banco.rede = false;
    void outbox.gravarPatch("A", despesa("k1"));
    await assentar();
    expect(JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A")!)).toHaveLength(1);
    expect(mockDisco("finapp-stores").size).toBe(0);
  });

  it("registo sem rede + fechar a app + reabrir com rede: chega UMA vez ao banco", async () => {
    banco.rede = false;
    void outbox.gravarPatch("A", despesa("k1"));
    await assentar();

    // A app fecha. Reabre com rede.
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    expect(outbox.contarPendentes("A")).toBe(1);
    outbox.iniciarReenvio("A")();
    await assentar();
    expect(banco.servidor["users/A/fin_v5/despesasCorrentes/k1"]).toEqual({ valor: 250 });
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);

    // Reabrir de novo não reenvia o que o servidor já confirmou.
    banco.chamadas = [];
    reabrir();
    outbox.iniciarReenvio("A")();
    await assentar();
    expect(banco.chamadas).toHaveLength(0);
  });

  it("a ordem das gravações é a de entrada", async () => {
    banco.rede = false;
    void outbox.gravarPatch("A", despesa("k1", 1));
    void outbox.gravarPatch("A", despesa("k2", 2));
    void outbox.gravarPatch("A", { "despesasCorrentes/k1": null });
    await assentar();
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas.map((c) => Object.keys(c.patch)[0])).toEqual([
      "despesasCorrentes/k1",
      "despesasCorrentes/k2",
      "despesasCorrentes/k1",
    ]);
    expect(banco.servidor["users/A/fin_v5/despesasCorrentes/k1"]).toBeUndefined();
    expect(banco.servidor["users/A/fin_v5/despesasCorrentes/k2"]).toEqual({ valor: 2 });
  });

  it("a quarentena fica no MMKV e sobrevive a fechar a app", async () => {
    mockDisco("finapp-outbox").set(
      "finapp_outbox_quarentena_A",
      JSON.stringify([{ id: "q", criadoEm: 1, patch: despesa("kq") }]),
    );
    reabrir();
    expect(outbox.lerQuarentena("A")).toHaveLength(1);
  });
});

describe("troca de conta com a caixa de saída (integra com a P2)", () => {
  it("sair da conta A NÃO apaga a fila de A, mesmo esvaziando espelhos e sessão", async () => {
    banco.rede = false;
    void outbox.gravarPatch("A", despesa("k1"));
    await assentar();
    contaAtiva.esquecerConta();
    reabrir();
    expect(outbox.lerFila("A")).toHaveLength(1);
  });

  it("a conta B não envia nem vê os pacotes da A; ao voltar a A, seguem", async () => {
    banco.rede = false;
    void outbox.gravarPatch("A", despesa("k1"));
    await assentar();
    contaAtiva.esquecerConta();

    // Entra a conta B, com rede.
    banco.rede = true;
    banco.sessao = "B";
    banco.chamadas = [];
    reabrir();
    contaAtiva.prepararConta("B");
    const pararB = outbox.iniciarReenvio("B");
    await assentar();
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.lerFila("B")).toEqual([]);
    await outbox.gravarPatch("B", despesa("kb", 7));
    expect(banco.chamadas.map((c) => c.caminho)).toEqual(["users/B/fin_v5"]);
    expect(banco.servidor["users/A/fin_v5/despesasCorrentes/k1"]).toBeUndefined();
    pararB();

    // A volta.
    banco.sessao = "A";
    banco.chamadas = [];
    reabrir();
    outbox.iniciarReenvio("A")();
    await assentar();
    expect(banco.chamadas.map((c) => c.caminho)).toEqual(["users/A/fin_v5"]);
    expect(banco.servidor["users/A/fin_v5/despesasCorrentes/k1"]).toEqual({ valor: 250 });
    expect(outbox.lerFila("A")).toEqual([]);
  });

  it("apagar a conta A descarta a fila e a quarentena de A, e só dessas", async () => {
    banco.rede = false;
    void outbox.gravarPatch("A", despesa("k1"));
    void outbox.gravarPatch("B", despesa("kb"));
    await assentar();
    outbox.descartarCaixa("A");
    expect(outbox.lerFila("A")).toEqual([]);
    expect(outbox.lerFila("B")).toHaveLength(1);
  });
});
