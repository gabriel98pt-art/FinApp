// O backup SEM REDE de ponta a ponta (P9h): o serviço de backup da web, o `historicoStore` e a caixa
// de saída verdadeiros sobre um «disco» que sobrevive a fechar a app (reimportar os módulos); só o
// banco é simulado, como uma árvore. Prova que restaurar e repor:
//  - sem rede, ou com registos por enviar, recusam sem rasto (nem a cópia de segurança);
//  - com rede escrevem DIRETO (a cópia de segurança e depois a raiz) e nunca pela caixa;
//  - recomeçam a pilha do desfazer (depois de restaurar, «Desfazer» não tem passos nem mexe no banco);
//  - não tocam noutra conta.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Hist from "@partilhado/stores/historicoStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import type * as Backup from "./backup";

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

type Arvore = { [k: string]: unknown };
const mockBanco = {
  servidor: {} as Arvore,
  /** Cada escrita ou leitura que chegou ao servidor, pela ordem. */
  chamadas: [] as string[],
  rede: true,
  /** O servidor liga mas não confirma as escritas da caixa (`update`). */
  travado: false,
  sessao: "A",
};
const mockLer = (caminho: string): unknown =>
  caminho
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], mockBanco.servidor);
function mockEscrever(caminho: string, valor: unknown) {
  const partes = caminho.split("/");
  const ultima = partes.pop()!;
  let no = mockBanco.servidor;
  for (const p of partes) {
    if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
    no = no[p] as Arvore;
  }
  if (valor === null || valor === undefined) delete no[ultima];
  else no[ultima] = JSON.parse(JSON.stringify(valor));
}
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: {
    get currentUser() {
      return { uid: mockBanco.sessao };
    },
  },
}));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn(async () => true) }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "NOVO" }),
  get: (r: { caminho: string }) => {
    mockBanco.chamadas.push(`get ${r.caminho}`);
    // Sem ligação o SDK não responde nem falha.
    if (!mockBanco.rede) return new Promise<never>(() => {});
    const v = mockLer(r.caminho);
    return Promise.resolve({ val: () => (v === undefined ? null : JSON.parse(JSON.stringify(v))) });
  },
  set: (r: { caminho: string }, valor: unknown) => {
    mockBanco.chamadas.push(`set ${r.caminho}`);
    if (!mockBanco.rede) return new Promise<void>(() => {});
    mockEscrever(r.caminho, valor);
    return Promise.resolve();
  },
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push(`update ${r.caminho}`);
    if (!mockBanco.rede || mockBanco.travado) return new Promise<void>(() => {});
    for (const [k, v] of Object.entries(patch)) mockEscrever(`${r.caminho}/${k}`, v);
    return Promise.resolve();
  },
  // `.info/connected` diz o que a rede simulada diz (só `exigirRede` precisa dele).
  onValue: (r: { caminho: string }, cb: (snap: { val: () => unknown }) => void) => {
    if (r.caminho === ".info/connected") cb({ val: () => mockBanco.rede });
    return () => {};
  },
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));

const banco = mockBanco;
let outbox: typeof Outbox;
let historico: typeof Hist;
let backup: typeof Backup;

/** Reabre a app (os módulos são novos, o disco é o mesmo). */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  historico = require("@partilhado/stores/historicoStore");
  backup = require("./backup");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
}

const CONTA_A = { cfg: { moeda: "EUR", nome: "Ana" }, receitas: { r1: { valor: 1000 } } };
const CONTA_B = { cfg: { moeda: "GBP", nome: "Bia" } };
const NOVA = { cfg: { moeda: "USD" }, despesasCorrentes: { d1: { valor: 250 } } };
const BACKUP_NOVO = JSON.stringify({
  versao: 1,
  exportadoEm: "2026-10-01T10:00:00.000Z",
  dados: NOVA,
});

const noServidor = (caminho: string): unknown => mockLer(caminho);
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as unknown[];
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;
const SEGURANCA = "users/A/_seguranca/snapshotAntesRestauracao";

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = {
    users: {
      A: { fin_v5: JSON.parse(JSON.stringify(CONTA_A)) },
      B: { fin_v5: JSON.parse(JSON.stringify(CONTA_B)) },
    },
  };
  banco.chamadas = [];
  banco.rede = true;
  banco.travado = false;
  banco.sessao = "A";
  reabrir();
  jest.clearAllMocks();
});

describe("restaurar sem rede ou com registos por enviar", () => {
  it("sem rede: a frase, o servidor igual, nem a cópia de segurança, caixa a 0", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    const antes = JSON.stringify(banco.servidor);
    expect(await backup.restaurar("A", BACKUP_NOVO)).toBe(false);
    const { mostrarToast } = jest.requireMock("@partilhado/stores/toastStore");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE);
    expect(banco.chamadas).toEqual([]);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(filaDoDisco()).toHaveLength(0);
    expect(JSON.stringify(banco.servidor)).toBe(antes);
  });

  it("repor sem rede: igual", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    const antes = JSON.stringify(banco.servidor);
    expect(await backup.reporDadosDeAntes("A")).toBe(false);
    expect(banco.chamadas).toEqual([]);
    expect(JSON.stringify(banco.servidor)).toBe(antes);
  });

  it("com um registo por enviar (mesmo depois de fechar e reabrir a app): recusa e a fila fica como estava", async () => {
    banco.travado = true;
    outbox.iniciarReenvio("A");
    void outbox.gravarPatch("A", { "cfg/modoDiscreto": true });
    await new Promise((r) => setTimeout(r, 0));
    expect(outbox.contarPendentes("A")).toBe(1);
    banco.chamadas = [];
    reabrir();
    outbox.iniciarReenvio("A");
    banco.chamadas = [];
    expect(await backup.restaurar("A", BACKUP_NOVO)).toBe(false);
    const { mostrarToast } = jest.requireMock("@partilhado/stores/toastStore");
    expect(mostrarToast).toHaveBeenCalledWith(outbox.MSG_FILA_PENDENTE);
    // Nenhum `set` e nenhum `get`: nem a cópia de segurança.
    expect(banco.chamadas.filter((c) => c.startsWith("set") || c.startsWith("get"))).toEqual([]);
    expect(outbox.contarPendentes("A")).toBe(1);
    expect(noServidor("users/A/fin_v5")).toEqual(CONTA_A);
  }, 15000);
});

describe("restaurar com rede", () => {
  it("escreve DIRETO: a cópia de segurança e depois a raiz, e nada passa pela caixa", async () => {
    outbox.iniciarReenvio("A");
    expect(await backup.restaurar("A", BACKUP_NOVO)).toBe(true);
    expect(banco.chamadas).toEqual([
      "get users/A/fin_v5",
      `set ${SEGURANCA}`,
      "set users/A/fin_v5",
    ]);
    expect(noServidor("users/A/fin_v5")).toEqual(NOVA);
    expect(noServidor(`${SEGURANCA}/dados`)).toEqual(CONTA_A);
    // Nada entrou na caixa nem foi enviado como `update`.
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(filaDoDisco()).toHaveLength(0);
    expect(banco.chamadas.some((c) => c.startsWith("update"))).toBe(false);
  });

  it("não toca noutra conta", async () => {
    outbox.iniciarReenvio("A");
    await backup.restaurar("A", BACKUP_NOVO);
    expect(noServidor("users/B")).toEqual({ fin_v5: CONTA_B });
  });

  it("depois de restaurar, «Desfazer» não tem passos nem escreve no banco", async () => {
    outbox.iniciarReenvio("A");
    // Antes: um passo de desfazer da conta antiga.
    historico.useHistoricoStore.getState().snapshot();
    expect(pontos()).toBe(1);
    await backup.restaurar("A", BACKUP_NOVO);
    expect(pontos()).toBe(0);
    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    expect(banco.chamadas).toEqual([]);
    expect(noServidor("users/A/fin_v5")).toEqual(NOVA);
  });

  it("cancelar o alerta não muda nada, nem o desfazer", async () => {
    outbox.iniciarReenvio("A");
    const { confirmarAcao } = jest.requireMock("../componentes/ConfirmarAcao");
    confirmarAcao.mockImplementationOnce(async () => false);
    historico.useHistoricoStore.getState().snapshot();
    expect(await backup.restaurar("A", BACKUP_NOVO)).toBe(false);
    expect(banco.chamadas).toEqual([]);
    expect(pontos()).toBe(1);
  });
});

describe("repor os dados de antes", () => {
  it("devolve a conta de antes, sem passar pela caixa, e recomeça o desfazer", async () => {
    outbox.iniciarReenvio("A");
    await backup.restaurar("A", BACKUP_NOVO);
    banco.chamadas = [];
    historico.useHistoricoStore.getState().snapshot();
    expect(await backup.reporDadosDeAntes("A")).toBe(true);
    expect(banco.chamadas).toEqual([`get ${SEGURANCA}`, "set users/A/fin_v5"]);
    expect(noServidor("users/A/fin_v5")).toEqual(CONTA_A);
    expect(pontos()).toBe(0);
    expect(filaDoDisco()).toHaveLength(0);
    // A cópia continua lá (uma segunda reposição é possível).
    expect(noServidor(`${SEGURANCA}/dados`)).toEqual(CONTA_A);
  });

  it("sem cópia de segurança diz a frase do serviço e não escreve nada", async () => {
    outbox.iniciarReenvio("A");
    expect(await backup.reporDadosDeAntes("A")).toBe(false);
    const { mostrarToast } = jest.requireMock("@partilhado/stores/toastStore");
    expect(mostrarToast).toHaveBeenCalledWith("Não há cópia de segurança para restaurar.");
    expect(banco.chamadas).toEqual([`get ${SEGURANCA}`]);
    expect(noServidor("users/A/fin_v5")).toEqual(CONTA_A);
  });

  it("uma segunda restauração substitui a cópia de segurança (é uma só)", async () => {
    outbox.iniciarReenvio("A");
    await backup.restaurar("A", BACKUP_NOVO);
    const outro = JSON.stringify({ versao: 1, dados: { cfg: { moeda: "BRL" } } });
    await backup.restaurar("A", outro);
    expect(noServidor(`${SEGURANCA}/dados`)).toEqual(NOVA);
    await backup.reporDadosDeAntes("A");
    expect(noServidor("users/A/fin_v5")).toEqual(NOVA);
  });
});

describe("exportar sem rede", () => {
  it("a frase e nada lido do servidor", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    await backup.exportarEPartilhar("A");
    const { mostrarToast } = jest.requireMock("@partilhado/stores/toastStore");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE);
    expect(banco.chamadas).toEqual([]);
  });
});
