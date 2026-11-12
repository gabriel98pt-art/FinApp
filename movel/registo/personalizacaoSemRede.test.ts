// A Personalização SEM REDE de ponta a ponta (P9b): o serviço de configuração verdadeiro, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore (um caminho com várias partes
// escreve a folha certa, como o RTDB). Prova, em cada mudança (cor e ícone do Veículo, cor do botão
// flutuante, notificações e número em destaque), que o pedido fica guardado no telemóvel como UM
// pacote com UMA chave, que nada chega a meio, que reabrir com rede grava uma só vez (sem duplicar),
// que dois toques seguidos acabam com os dois efeitos e que as contas A e B não se misturam. Cor e
// ícone deixam UM ponto de desfazer (o serviço, como na web); notificações e destaque nenhum.
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Personalizacao from "./registarPersonalizacao";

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

const CFG = {
  ...CONFIG_PADRAO,
  showVeiculo: true,
  categoriaCor: {},
  categoriaIcone: {},
  kpiDestaque: {},
};

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registo = require("./registarPersonalizacao");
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
          showVeiculo: true,
          categoriaCor: { Alimentação: "#f97316" },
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

/** Cada mudança: o pedido, a chave do pacote, o que tem de existir no servidor depois e quantos
 *  pontos de desfazer deixa. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chave: string;
  depois: unknown;
  desfazer: number;
}[] = [
  {
    nome: "escolher a cor do Veículo",
    pedir: () => registo.escolherCor("A", "Veículo", "#ef4444"),
    chave: "cfg/categoriaCor/Veículo",
    depois: "#ef4444",
    desfazer: 1,
  },
  {
    nome: "escolher a cor do botão da Despesa",
    pedir: () => registo.escolherCor("A", "Despesa", "#facc15"),
    chave: "cfg/categoriaCor/Despesa",
    depois: "#facc15",
    desfazer: 1,
  },
  {
    nome: "escolher o ícone do Veículo",
    pedir: () => registo.escolherIconeVeiculo("A", "car"),
    chave: "cfg/categoriaIcone/Veículo",
    depois: "car",
    desfazer: 1,
  },
  {
    nome: "desligar as faturas no sino",
    pedir: () => registo.alternarNotificacao("A", "fatura"),
    chave: "cfg/notificacoesAtivas",
    depois: ["parcela", "fixa", "orcamento"],
    desfazer: 0,
  },
  {
    nome: "escolher o número em destaque das Despesas",
    pedir: () => registo.escolherDestaque("A", "despesas", "Maior categoria"),
    chave: "cfg/kpiDestaque",
    depois: { despesas: "Maior categoria" },
    desfazer: 0,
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
      expect(noServidor("cfg/categoriaCor/Alimentação")).toBe("#f97316");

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
    const r = await registo.escolherCor("A", "Veículo", "#ef4444", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual([]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(noServidor("cfg/categoriaCor/Veículo")).toBe("#ef4444");
  });

  it("«Cor automática» e «Sem ícone» apagam a folha no servidor", async () => {
    await registo.escolherCor("A", "Veículo", "#ef4444");
    await registo.escolherIconeVeiculo("A", "car");
    expect(noServidor("cfg/categoriaIcone/Veículo")).toBe("car");
    await registo.escolherCor("A", "Veículo", null);
    await registo.escolherIconeVeiculo("A", null);
    expect(noServidor("cfg/categoriaCor/Veículo")).toBeUndefined();
    expect(noServidor("cfg/categoriaIcone/Veículo")).toBeUndefined();
    // As outras cores não se tocam.
    expect(noServidor("cfg/categoriaCor/Alimentação")).toBe("#f97316");
  });

  it("sem rede devolve passado o limite sem aviso de sucesso, e o pacote fica guardado", async () => {
    // O «Guardado no telemóvel...» depende de saber que não há ligação (testado no ecrã, com
    // `estaLigado` simulado); aqui a ligação nunca foi anunciada, por isso não há nenhum aviso.
    banco.rede = false;
    const avisos: string[] = [];
    expect(await registo.alternarNotificacao("A", "fatura", (m) => avisos.push(m))).toEqual({
      estado: "pedido",
    });
    expect(avisos).toEqual([]);
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await registo.escolherCor("A", "Veículo", "#zzz")).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(await registo.escolherCor("A", "Veículo", "#123456")).toMatchObject({
      estado: "invalido",
    });
    expect(await registo.escolherCor("A", "Alimentação", "#ef4444")).toMatchObject({
      estado: "invalido",
    });
    expect(await registo.escolherIconeVeiculo("A", "nao-existe")).toMatchObject({
      estado: "invalido",
    });
    expect(await registo.alternarNotificacao("A", "push")).toMatchObject({ estado: "invalido" });
    expect(await registo.escolherDestaque("A", "x", "Total do mês")).toMatchObject({
      estado: "invalido",
    });
    expect(await registo.escolherDestaque("A", "despesas", "Km no mês")).toMatchObject({
      estado: "invalido",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("a configuração por carregar não grava nem entra na caixa", async () => {
    banco.rede = false;
    cfgStore.useCfgStore.setState({ carregado: false });
    expect(await registo.alternarNotificacao("A", "fatura")).toMatchObject({ estado: "invalido" });
    expect(await registo.escolherDestaque("A", "despesas", "Maior categoria")).toMatchObject({
      estado: "invalido",
    });
    expect(await registo.escolherCor("A", "Veículo", "#ef4444")).toMatchObject({
      estado: "invalido",
    });
    expect(filaDoDisco()).toEqual([]);
  });
});

describe("dois toques seguidos sem rede acabam com os dois efeitos", () => {
  it("desligar as faturas e depois as fixas: o segundo lê o eco do primeiro e ficam ambas desligadas", async () => {
    banco.rede = false;
    void registo.alternarNotificacao("A", "fatura");
    await assentar();
    // O eco local: o sino já só tem os outros três.
    eco("notificacoesAtivas", ["parcela", "fixa", "orcamento"]);
    void registo.alternarNotificacao("A", "fixa");
    await assentar();
    expect(filaDoDisco().map((e) => e.patch)).toEqual([
      { "cfg/notificacoesAtivas": ["parcela", "fixa", "orcamento"] },
      { "cfg/notificacoesAtivas": ["parcela", "orcamento"] },
    ]);

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("cfg/notificacoesAtivas")).toEqual(["parcela", "orcamento"]);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("desligar e ligar o mesmo tipo: acaba como começou", async () => {
    banco.rede = false;
    void registo.alternarNotificacao("A", "fatura");
    await assentar();
    eco("notificacoesAtivas", ["parcela", "fixa", "orcamento"]);
    void registo.alternarNotificacao("A", "fatura");
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/notificacoesAtivas")).toEqual([
      "parcela",
      "fixa",
      "orcamento",
      "fatura",
    ]);
  });

  it("dois destaques em páginas diferentes: o mapa leva as duas escolhas", async () => {
    banco.rede = false;
    void registo.escolherDestaque("A", "despesas", "Maior categoria");
    await assentar();
    eco("kpiDestaque", { despesas: "Maior categoria" });
    void registo.escolherDestaque("A", "veiculo", "Km no mês");
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/kpiDestaque")).toEqual({
      despesas: "Maior categoria",
      veiculo: "Km no mês",
    });
  });

  it("duas cores do Veículo seguidas: ganha a última, na ordem em que foram escolhidas", async () => {
    banco.rede = false;
    void registo.escolherCor("A", "Veículo", "#ef4444");
    await assentar();
    void registo.escolherCor("A", "Veículo", "#8b5cf6");
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("cfg/categoriaCor/Veículo")).toBe("#8b5cf6");
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void registo.escolherCor("A", "Veículo", "#ef4444");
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
    expect(noServidor("cfg/categoriaCor/Veículo")).toBeUndefined();

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/categoriaCor/Veículo")).toBe("#ef4444");
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});

describe("desfazer", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s: deixa o ponto de desfazer que a web deixa",
    async (_n, op) => {
      await op.pedir();
      expect(historico.useHistoricoStore.getState().pilha.pilha).toHaveLength(op.desfazer);
    },
  );
});
