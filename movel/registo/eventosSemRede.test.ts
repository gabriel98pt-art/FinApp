// Os eventos do Calendário SEM REDE, de ponta a ponta: registar e apagar. O serviço de eventos, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore. Prova que cada pedido fica
// guardado no telemóvel como UM pacote, que nada chega a meio e que reabrir com rede grava uma vez.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Eventos from "@partilhado/stores/eventosStore";
import type * as Registar from "./registarEventos";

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
  chamadas: [] as { patch: Record<string, unknown> }[],
  rede: true,
};
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "NOVO" }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ patch });
    // Sem rede o RTDB deixa a promessa pendente; com rede aplica e confirma.
    if (!mockBanco.rede) return new Promise<void>(() => {});
    for (const [k, v] of Object.entries(patch)) {
      const partes = `${r.caminho}/${k}`.split("/");
      const ultima = partes.pop()!;
      let no = mockBanco.servidor;
      for (const p of partes) {
        if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
        no = no[p] as Arvore;
      }
      if (v === null) delete no[ultima];
      else no[ultima] = v;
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
  registar = require("./registarEventos");
  const historico: typeof Hist = require("@partilhado/stores/historicoStore");
  const eventos: typeof Eventos = require("@partilhado/stores/eventosStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  eventos.useEventosStore.setState({
    itens: [{ id: "e1", titulo: "Dentista", data: "2026-07-17", valor: 6000 }],
    carregado: true,
    erro: false,
  });
}
const assentar = () => new Promise((r) => setTimeout(r, 0));
const noServidor = (caminho: string): unknown =>
  `users/A/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const filaDoDisco = () =>
  JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A") ?? "[]") as {
    patch: Record<string, unknown>;
  }[];

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = {
    users: {
      A: { fin_v5: { eventos: { e1: { titulo: "Dentista", data: "2026-07-17", valor: 6000 } } } },
    },
  };
  banco.chamadas = [];
  banco.rede = true;
  reabrir();
});

describe("cada operação sem rede é UM pacote na caixa, e chega uma só vez", () => {
  it.each([
    [
      "registar um evento: o registo inteiro, com o id nascido no telemóvel",
      () => registar.registarEvento("A", { titulo: "IRS", data: "2026-08-02", valor: null }),
      ["eventos/NOVO"],
      () => expect(noServidor("eventos/NOVO")).toEqual({ titulo: "IRS", data: "2026-08-02" }),
    ],
    [
      "apagar o Dentista",
      () => registar.apagarEvento("A", "e1"),
      ["eventos/e1"],
      () => expect(noServidor("eventos/e1")).toBeUndefined(),
    ],
  ] as const)(
    "%s",
    async (_nome, pedir, chaves, depois) => {
      banco.rede = false;
      const antes = JSON.stringify(banco.servidor);
      void pedir();
      await assentar();

      const fila = filaDoDisco();
      expect(fila).toHaveLength(1);
      expect(Object.keys(fila[0]!.patch)).toEqual(chaves);
      expect(JSON.stringify(banco.servidor)).toBe(antes);

      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      depois();
      expect(outbox.contarPendentes("A")).toBe(0);
    },
    15000,
  );
});
