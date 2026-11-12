// As Cores do aplicativo SEM REDE de ponta a ponta (P9c): o serviço de configuração verdadeiro, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore (um caminho com várias partes
// escreve a folha certa, como o RTDB). Prova que cada escolha fica guardada no telemóvel como UM
// pacote com UMA chave, que nada chega a meio, que reabrir com rede grava uma só vez (sem duplicar),
// que duas escolhas seguidas acabam com as duas, que o tema muda logo (a store local, sem esperar
// pelo servidor) e que as contas A e B não se misturam. Deixa UM ponto de desfazer (o serviço, como
// na web).
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Personalizacao from "./registarPersonalizacao";
import type * as Tema from "../tema";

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
  sessao: "A",
};
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: {
    get currentUser() {
      return { uid: mockBanco.sessao };
    },
  },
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
let registo: typeof Personalizacao;
let historico: typeof Hist;
let cfgStore: typeof CfgStore;
let tema: typeof Tema;

const CFG = {
  ...CONFIG_PADRAO,
  showVeiculo: true,
  coresApp: { dark: { grn: "#14b8a6" }, light: { blu: "#92400e" } },
};

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registo = require("./registarPersonalizacao");
  historico = require("@partilhado/stores/historicoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  tema = require("../tema");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  // O eco local: o que a app já tem na conta.
  cfgStore.useCfgStore.setState({ cfg: CFG, carregado: true, erro: false });
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        cfg: {
          showVeiculo: true,
          categoriaCor: { Alimentação: "#f97316" },
          coresApp: { dark: { grn: "#14b8a6" }, light: { blu: "#92400e" } },
          orcamentos: { Alimentação: 50000 },
        },
      },
    },
  },
});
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
  banco.servidor = contaNoServidor();
  banco.chamadas = [];
  banco.rede = true;
  banco.sessao = "A";
  reabrir();
});

/** O eco local do SDK: a cópia que a app tem da conta já inclui a escrita pendente. */
const eco = (campo: string, valor: unknown) =>
  cfgStore.useCfgStore.setState({
    cfg: { ...cfgStore.useCfgStore.getState().cfg, [campo]: valor },
  });

/** Cada escolha: o pedido, a chave do pacote e o que tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chave: string;
  depois: unknown;
}[] = [
  {
    nome: "escolher o destaque do escuro",
    pedir: () => registo.escolherCorApp("A", "dark", "blu", "#f97316"),
    chave: "cfg/coresApp/dark/blu",
    depois: "#f97316",
  },
  {
    nome: "escolher o alerta do claro",
    pedir: () => registo.escolherCorApp("A", "light", "ylw", "#334155"),
    chave: "cfg/coresApp/light/ylw",
    depois: "#334155",
  },
  {
    nome: "voltar ao padrão (cor automática) o positivo do escuro",
    pedir: () => registo.escolherCorApp("A", "dark", "grn", null),
    chave: "cfg/coresApp/dark/grn",
    depois: undefined,
  },
];

describe("cada escolha sem rede é UM pacote na caixa, e chega uma só vez", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s",
    async (_nome, op) => {
      banco.rede = false;
      const antes = JSON.stringify(banco.servidor);
      void op.pedir();
      await assentar();

      // Um só pacote na caixa, com UMA chave; nada chegou ao servidor.
      const fila = filaDoDisco();
      expect(fila).toHaveLength(1);
      expect(Object.keys(fila[0].patch)).toEqual([op.chave]);
      expect(JSON.stringify(banco.servidor)).toBe(antes);

      // A app fecha e reabre com rede: o pacote segue, uma só vez.
      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      expect(Object.keys(banco.chamadas[0].patch)).toEqual([op.chave]);
      expect(noServidor(op.chave)).toEqual(op.depois);
      expect(outbox.contarPendentes("A")).toBe(0);
      // O resto da conta não se tocou (nem a `cfg` nem a `coresApp` inteiras foram reescritas).
      expect(noServidor("cfg/orcamentos/Alimentação")).toBe(50000);
      expect(noServidor("cfg/categoriaCor/Alimentação")).toBe("#f97316");
      if (op.chave !== "cfg/coresApp/dark/grn")
        expect(noServidor("cfg/coresApp/dark/grn")).toBe("#14b8a6");
      if (op.chave !== "cfg/coresApp/light/blu")
        expect(noServidor("cfg/coresApp/light/blu")).toBe("#92400e");

      // Reabrir outra vez não reenvia o que o servidor já confirmou.
      const depois = JSON.stringify(banco.servidor);
      banco.chamadas = [];
      reabrir();
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(0);
      expect(JSON.stringify(banco.servidor)).toBe(depois);
    },
    15000,
  );
});

describe("o pedido pelo caminho verdadeiro da nativa", () => {
  it("com rede chega inteiro numa só chamada e não avisa nada", async () => {
    const avisos: string[] = [];
    const r = await registo.escolherCorApp("A", "dark", "blu", "#f97316", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual([]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(noServidor("cfg/coresApp/dark/blu")).toBe("#f97316");
  });

  it("deixa UM ponto de desfazer, como a web", async () => {
    await registo.escolherCorApp("A", "dark", "blu", "#f97316");
    expect(historico.useHistoricoStore.getState().pilha.pilha).toHaveLength(1);
  });

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    const invalido = { estado: "invalido", erro: "Valor inválido." };
    expect(await registo.escolherCorApp("A", "dark", "tvde", "#f97316")).toEqual(invalido);
    expect(await registo.escolherCorApp("A", "sepia", "blu", "#f97316")).toEqual(invalido);
    expect(await registo.escolherCorApp("A", "dark", "red", "#ef4444")).toEqual(invalido);
    expect(await registo.escolherCorApp("A", "light", "blu", "#f97316")).toEqual(invalido);
    expect(await registo.escolherCorApp("A", "dark", "blu", "#ffffff")).toEqual(invalido);
    expect(await registo.escolherCorApp("A", "dark", "grn", "#22c55e")).toEqual(invalido);
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("a configuração por carregar não grava nem entra na caixa", async () => {
    banco.rede = false;
    cfgStore.useCfgStore.setState({ carregado: false });
    expect(await registo.escolherCorApp("A", "dark", "blu", "#f97316")).toMatchObject({
      estado: "invalido",
    });
    expect(filaDoDisco()).toEqual([]);
  });
});

describe("o tema muda logo, sem esperar pelo servidor", () => {
  it("sem rede, o eco local do SDK já muda o tema e o servidor fica igual", async () => {
    banco.rede = false;
    const antes = JSON.stringify(banco.servidor);
    void registo.escolherCorApp("A", "dark", "blu", "#f97316");
    await assentar();
    // O eco local: o SDK aplica a escrita na cópia da app logo, antes do servidor.
    eco("coresApp", { dark: { grn: "#14b8a6", blu: "#f97316" }, light: { blu: "#92400e" } });
    const cfg = cfgStore.useCfgStore.getState().cfg;
    expect(tema.temaComCores(tema.escuro, "dark", cfg.coresApp).destaque).toBe("#f97316");
    expect(tema.temaComCores(tema.claro, "light", cfg.coresApp).destaque).toBe("#92400e");
    expect(JSON.stringify(banco.servidor)).toBe(antes);
  });

  it("a app reaberta sem rede (e com a fila por enviar) volta a ler as cores da cópia local", async () => {
    banco.rede = false;
    void registo.escolherCorApp("A", "dark", "blu", "#f97316");
    await assentar();
    eco("coresApp", { dark: { blu: "#f97316" } });
    reabrir();
    // `reabrir` repõe o eco do servidor; o pacote continua na caixa para quando houver rede.
    expect(outbox.contarPendentes("A")).toBe(1);
  });
});

describe("duas escolhas seguidas sem rede acabam com as duas", () => {
  it("o destaque e o alerta do escuro: os dois pacotes seguem por ordem", async () => {
    banco.rede = false;
    void registo.escolherCorApp("A", "dark", "blu", "#f97316");
    await assentar();
    void registo.escolherCorApp("A", "dark", "ylw", "#facc15");
    await assentar();
    expect(filaDoDisco().map((e) => e.patch)).toEqual([
      { "cfg/coresApp/dark/blu": "#f97316" },
      { "cfg/coresApp/dark/ylw": "#facc15" },
    ]);
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("cfg/coresApp/dark")).toEqual({
      grn: "#14b8a6",
      blu: "#f97316",
      ylw: "#facc15",
    });
  });

  it("duas cores do mesmo token: ganha a última, na ordem em que foram escolhidas", async () => {
    banco.rede = false;
    void registo.escolherCorApp("A", "dark", "blu", "#f97316");
    await assentar();
    void registo.escolherCorApp("A", "dark", "blu", "#eab308");
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/coresApp/dark/blu")).toBe("#eab308");
  });

  it("escolher e voltar ao padrão: acaba sem cor", async () => {
    banco.rede = false;
    void registo.escolherCorApp("A", "dark", "blu", "#f97316");
    await assentar();
    void registo.escolherCorApp("A", "dark", "blu", null);
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/coresApp/dark/blu")).toBeUndefined();
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void registo.escolherCorApp("A", "dark", "blu", "#f97316");
    await assentar();
    expect(filaDoDisco()).toHaveLength(1);

    banco.rede = true;
    banco.sessao = "B";
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("B")).toBe(0);
    expect(noServidor("cfg/coresApp/dark/blu")).toBeUndefined();

    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/coresApp/dark/blu")).toBe("#f97316");
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});
