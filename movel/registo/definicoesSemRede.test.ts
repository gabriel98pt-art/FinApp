// As Definições gerais SEM REDE de ponta a ponta (P9a): o serviço de configuração verdadeiro, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore (um caminho com várias partes
// escreve a folha certa, como o RTDB). Prova, em cada mudança (Módulo TVDE, Modo discreto, Módulo
// Veículo, Tipo de veículo, Moeda e Início da semana), que o pedido fica guardado no telemóvel como
// UM pacote com UM valor, que nada chega a meio, que reabrir com rede grava uma só vez (sem
// duplicar) e que as contas A e B não se misturam. `atualizarConfig` não faz ponto de desfazer
// (como na web): as preferências não entram no histórico.
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Definicoes from "./registarDefinicoes";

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
let definicoes: typeof Definicoes;
let historico: typeof Hist;
let cfgStore: typeof CfgStore;

const CFG = {
  ...CONFIG_PADRAO,
  currency: "EUR" as const,
  showTvde: false,
  showVeiculo: true,
  modoDiscreto: false,
  diaInicioSemana: 1,
  tipoVeiculo: "eletrico" as const,
};

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  definicoes = require("./registarDefinicoes");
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
          currency: "EUR",
          showTvde: false,
          showVeiculo: true,
          modoDiscreto: false,
          diaInicioSemana: 1,
          tipoVeiculo: "eletrico",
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

/** Cada mudança: o pedido, a chave do pacote e o que tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chave: string;
  depois: unknown;
}[] = [
  {
    nome: "ligar o Módulo TVDE",
    pedir: () => definicoes.alternarModuloTvde("A"),
    chave: "cfg/showTvde",
    depois: true,
  },
  {
    nome: "ligar o Modo discreto",
    pedir: () => definicoes.alternarModoDiscreto("A"),
    chave: "cfg/modoDiscreto",
    depois: true,
  },
  {
    nome: "desligar o Módulo Veículo",
    pedir: () => definicoes.alternarModuloVeiculo("A"),
    chave: "cfg/showVeiculo",
    depois: false,
  },
  {
    nome: "mudar o tipo de veículo",
    pedir: () => definicoes.mudarTipoVeiculo("A", "hibrido"),
    chave: "cfg/tipoVeiculo",
    depois: "hibrido",
  },
  {
    nome: "mudar a moeda",
    pedir: () => definicoes.mudarMoeda("A", "BRL"),
    chave: "cfg/currency",
    depois: "BRL",
  },
  {
    nome: "mudar o início da semana para domingo (0)",
    pedir: () => definicoes.mudarInicioSemana("A", 0),
    chave: "cfg/diaInicioSemana",
    depois: 0,
  },
];

describe("cada mudança sem rede é UM pacote na caixa, e chega uma só vez", () => {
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
      // O resto da conta não se tocou (nem a `cfg` inteira foi reescrita).
      expect(noServidor("cfg/orcamentos/Alimentação")).toBe(50000);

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
    const r = await definicoes.mudarMoeda("A", "USD", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Moeda atualizada"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("o Modo discreto com rede não avisa nada", async () => {
    const avisos: string[] = [];
    await definicoes.alternarModoDiscreto("A", (m) => avisos.push(m));
    expect(avisos).toEqual([]);
    expect(noServidor("cfg/modoDiscreto")).toBe(true);
  });

  it("sem rede o aviso chega passado o limite e o pacote fica guardado", async () => {
    banco.rede = false;
    const avisos: string[] = [];
    await definicoes.alternarModuloTvde("A", (m) => avisos.push(m));
    expect(avisos).toHaveLength(1);
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await definicoes.mudarMoeda("A", "JPY")).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(await definicoes.mudarInicioSemana("A", 7)).toMatchObject({ estado: "invalido" });
    expect(await definicoes.mudarTipoVeiculo("A", "diesel")).toMatchObject({
      estado: "invalido",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("escolher o tipo que já está não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await definicoes.mudarTipoVeiculo("A", "eletrico")).toEqual({ estado: "pedido" });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("a configuração por carregar não grava nem entra na caixa", async () => {
    banco.rede = false;
    cfgStore.useCfgStore.setState({ carregado: false });
    expect(await definicoes.alternarModuloTvde("A")).toMatchObject({ estado: "invalido" });
    expect(filaDoDisco()).toEqual([]);
  });
});

describe("duas mudanças seguidas sem rede entram por ordem e nunca se misturam", () => {
  it("ligar e desligar o Módulo TVDE: o interruptor lê o eco local e acaba desligado", async () => {
    banco.rede = false;
    void definicoes.alternarModuloTvde("A");
    await assentar();
    // O eco local: o módulo já aparece ligado.
    cfgStore.useCfgStore.setState({ cfg: { ...CFG, showTvde: true } });
    void definicoes.alternarModuloTvde("A");
    await assentar();
    expect(filaDoDisco().map((e) => e.patch)).toEqual([
      { "cfg/showTvde": true },
      { "cfg/showTvde": false },
    ]);

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("cfg/showTvde")).toBe(false);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("duas moedas seguidas: ganha a última, na ordem em que foram escolhidas", async () => {
    banco.rede = false;
    void definicoes.mudarMoeda("A", "BRL");
    await assentar();
    void definicoes.mudarMoeda("A", "GBP");
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/currency")).toBe("GBP");
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void definicoes.mudarMoeda("A", "BRL");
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
    expect(noServidor("cfg/currency")).toBe("EUR");

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/currency")).toBe("BRL");
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});

describe("desfazer", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s: como na web, não deixa ponto de desfazer",
    async (_n, op) => {
      await op.pedir();
      expect(historico.useHistoricoStore.getState().pilha.pilha).toHaveLength(0);
    },
  );
});
