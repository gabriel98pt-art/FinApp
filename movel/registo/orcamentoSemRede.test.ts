// O Orçamento SEM REDE de ponta a ponta (P7c): o serviço de configuração verdadeiro, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore (um caminho com várias partes
// escreve a folha certa, como o RTDB). Prova, em cada operação (definir, editar e apagar um teto,
// definir e apagar o total), que o pedido fica guardado no telemóvel como UM pacote, que nada chega
// a meio, que reabrir com rede grava uma só vez (sem duplicar), que as contas A e B não se misturam
// e que cada operação é UM ponto de desfazer.
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Orcamento from "./registarOrcamento";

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
let orcamento: typeof Orcamento;
let historico: typeof Hist;
let cfgStore: typeof CfgStore;

const CFG = {
  ...CONFIG_PADRAO,
  categoriasDespesa: ["Alimentação", "Lazer", "Transporte"],
  orcamentos: { Alimentação: 50000, Lazer: 20000 },
  orcamentoTotalMensal: 150000,
};

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  orcamento = require("./registarOrcamento");
  historico = require("@partilhado/stores/historicoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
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
          orcamentos: { Alimentação: 50000, Lazer: 20000 },
          orcamentoTotalMensal: 150000,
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

/** Cada operação: o pedido, a chave do pacote e o que tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chave: string;
  depois: unknown;
}[] = [
  {
    nome: "definir um teto",
    pedir: () =>
      orcamento.guardarTeto("A", { categoria: "Transporte", valor: 12000, modo: "criar" }),
    chave: "cfg/orcamentos/Transporte",
    depois: 12000,
  },
  {
    nome: "editar um teto",
    pedir: () => orcamento.guardarTeto("A", { categoria: "Lazer", valor: 1, modo: "editar" }),
    chave: "cfg/orcamentos/Lazer",
    depois: 1,
  },
  {
    nome: "apagar um teto",
    pedir: () => orcamento.apagarTeto("A", "Lazer"),
    chave: "cfg/orcamentos/Lazer",
    depois: undefined,
  },
  {
    nome: "definir o total",
    pedir: () => orcamento.guardarTotal("A", 200000),
    chave: "cfg/orcamentoTotalMensal",
    depois: 200000,
  },
  {
    nome: "apagar o total",
    pedir: () => orcamento.guardarTotal("A", null),
    chave: "cfg/orcamentoTotalMensal",
    depois: undefined,
  },
];

describe("cada operação sem rede é UM pacote na caixa, e chega uma só vez", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s",
    async (_nome, op) => {
      banco.rede = false;
      const antes = JSON.stringify(banco.servidor);
      void op.pedir();
      await assentar();

      // Um só pacote na caixa; nada chegou ao servidor.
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
  it("com rede chega inteiro numa só chamada e avisa uma vez", async () => {
    const avisos: string[] = [];
    const r = await orcamento.guardarTeto(
      "A",
      { categoria: "Transporte", valor: 12000, modo: "criar" },
      (m) => avisos.push(m),
    );
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Teto definido"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("sem rede o aviso chega passado o limite e o pacote fica guardado", async () => {
    banco.rede = false;
    const avisos: string[] = [];
    await orcamento.guardarTotal("A", 250000, (m) => avisos.push(m));
    expect(avisos).toHaveLength(1);
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida ou um nome proibido não gravam nada nem entram na caixa", async () => {
    banco.rede = false;
    const pedido = { categoria: "Transporte", modo: "criar" as const };
    expect(await orcamento.guardarTeto("A", { ...pedido, valor: 0 })).toEqual({
      estado: "invalido",
      erro: "Informe um teto maior que zero.",
    });
    expect(await orcamento.guardarTeto("A", { ...pedido, valor: Number.NaN })).toMatchObject({
      estado: "invalido",
    });
    expect(await orcamento.guardarTotal("A", -1)).toEqual({
      estado: "invalido",
      erro: "O total não pode ser negativo.",
    });
    cfgStore.useCfgStore.setState({
      cfg: { ...CFG, categoriasDespesa: [...CFG.categoriasDespesa, "Casa/Jardim"] },
    });
    expect(
      await orcamento.guardarTeto("A", { categoria: "Casa/Jardim", valor: 100, modo: "criar" }),
    ).toEqual({
      estado: "invalido",
      erro: "O nome da categoria tem . # $ [ ] ou barra; mude-o em Definições, Categorias.",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });
});

describe("duas operações seguidas sem rede entram por ordem e nunca se misturam", () => {
  it("definir o teto e depois apagá-lo acaba apagado, sem ressuscitar", async () => {
    banco.rede = false;
    void orcamento.guardarTeto("A", { categoria: "Transporte", valor: 9000, modo: "criar" });
    await assentar();
    // O eco local: o teto novo já aparece.
    cfgStore.useCfgStore.setState({
      cfg: { ...CFG, orcamentos: { ...CFG.orcamentos, Transporte: 9000 } },
    });
    void orcamento.apagarTeto("A", "Transporte");
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("cfg/orcamentos/Transporte")).toBeUndefined();
    expect(noServidor("cfg/orcamentos/Lazer")).toBe(20000);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("duas edições do mesmo teto: ganha a última, na ordem em que foram feitas", async () => {
    banco.rede = false;
    void orcamento.guardarTeto("A", { categoria: "Lazer", valor: 111, modo: "editar" });
    await assentar();
    void orcamento.guardarTeto("A", { categoria: "Lazer", valor: 222, modo: "editar" });
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/orcamentos/Lazer")).toBe(222);
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void orcamento.guardarTotal("A", 300000);
    await assentar();
    expect(filaDoDisco()).toHaveLength(1);

    // Entra a conta B, com rede: nada da A segue.
    banco.rede = true;
    banco.sessao = "B";
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("B")).toBe(0);
    expect(noServidor("cfg/orcamentoTotalMensal")).toBe(150000);

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/orcamentoTotalMensal")).toBe(300000);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});

describe("desfazer: cada operação é UM ponto", () => {
  const h = () => historico.useHistoricoStore.getState();

  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s: um só ponto de desfazer",
    async (_n, op) => {
      await op.pedir();
      expect(h().pilha.pilha).toHaveLength(1);
    },
  );

  it("definir um teto e desfazer: um só passo apaga-o", async () => {
    await orcamento.guardarTeto("A", { categoria: "Transporte", valor: 12000, modo: "criar" });
    // O eco local depois: o teto novo está na conta.
    cfgStore.useCfgStore.setState({
      cfg: { ...CFG, orcamentos: { ...CFG.orcamentos, Transporte: 12000 } },
    });
    banco.chamadas = [];
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch)).toEqual(["cfg/orcamentos/Transporte"]);
    expect(noServidor("cfg/orcamentos/Transporte")).toBeUndefined();
    expect(noServidor("cfg/orcamentos/Lazer")).toBe(20000);
  });
});
