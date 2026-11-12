// O TVDE SEM REDE de ponta a ponta (P8e). Os serviços do TVDE, o `historicoStore` e a caixa de saída
// verdadeiros sobre um «disco» que sobrevive a fechar a app (reimportar os módulos); só o banco é
// simulado, como uma árvore (um caminho com várias partes escreve a folha certa, como o RTDB). Prova
// que:
//  - cada operação (guardar, editar e apagar uma semana, a Seg. Social, as despesas, a conta e a
//    fonte) sem rede é UM pacote na caixa, que nada chega a meio, que reabrir com rede grava uma só
//    vez e que uma segunda reabertura não reenvia;
//  - cada operação é UM ponto de desfazer, e desfazer o apagar de uma semana devolve-a inteira;
//  - uma semana apagada e outra editada entram por ordem; duas edições da mesma semana ficam com a
//    última;
//  - as contas A e B não se misturam;
//  - nada aqui regista a receita nas finanças (P8f).
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as TvdeStore from "@partilhado/stores/tvdeStore";
import {
  cfgContaTvdeEscrita,
  contaTvdeEscrita,
  veiculoTvdeEscrita,
} from "@partilhado/testes/casosTvdeEscrita";
import type { DadosTvde } from "@partilhado/types";
import type { CamposSemana } from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import type * as Tvde from "./registarTvde";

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
  /** A ligação ao servidor (`.info/connected`). */
  rede: true,
  /** O servidor não confirma nada (liga mas não responde). */
  travado: false,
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
    // Sem rede (ou com o servidor calado) o RTDB deixa a promessa pendente; com rede aplica e confirma.
    if (!mockBanco.rede || mockBanco.travado) return new Promise<void>(() => {});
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
let registar: typeof Tvde;
let historico: typeof Hist;
let tvdeStore: typeof TvdeStore;
let cfgStore: typeof CfgStore;

const TVDE: DadosTvde = contaTvdeEscrita();

/** Cópia funda sem o `id` (é a chave no servidor). */
const despesasDoServidor = Object.fromEntries(
  TVDE.despesas.map(({ id, ...resto }) => [id, structuredClone(resto)]),
);

/** Reabre a app (os módulos são novos, o disco é o mesmo) e põe a conta nas stores, como o eco do
 *  servidor faria. */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarTvde");
  historico = require("@partilhado/stores/historicoStore");
  tvdeStore = require("@partilhado/stores/tvdeStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  const veiculoStore = require("@partilhado/stores/veiculoStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
  tvdeStore.useTvdeStore.setState({ dados: structuredClone(TVDE), carregado: true, erro: false });
  veiculoStore.useVeiculoStore.setState({
    dados: veiculoTvdeEscrita(),
    carregado: true,
    erro: false,
  });
  cfgStore.useCfgStore.setState({ cfg: cfgContaTvdeEscrita(), carregado: true, erro: false });
  outbox.iniciarReenvio(banco.sessao);
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        tvde: {
          cfg: structuredClone(TVDE.cfg),
          semanas: structuredClone(TVDE.semanas),
          segPorMes: structuredClone(TVDE.segPorMes),
          lancamentos: structuredClone(TVDE.lancamentos),
          despesas: structuredClone(despesasDoServidor),
        },
      },
    },
  },
});
const noServidor = (caminho: string): unknown =>
  `users/A/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as {
    patch: Record<string, unknown>;
    sub?: string;
  }[];
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;

beforeAll(() =>
  // Só o relógio é falso (o mês de hoje é julho de 2026).
  jest.useFakeTimers({
    now: new Date(2026, 6, 15, 12),
    doNotFake: [
      "setTimeout",
      "setInterval",
      "setImmediate",
      "clearTimeout",
      "clearInterval",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  }),
);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = contaNoServidor();
  banco.chamadas = [];
  banco.rede = true;
  banco.travado = false;
  banco.sessao = "A";
  reabrir();
});

const NOVA_20: CamposSemana = {
  valores: { fat: 48000, port: null, alu: 26000, recF: null, extra: null, gorj: null, recP: 3550 },
  horas: "7,5",
  viag: "42",
  pct: "12,5",
  teste: false,
};
const EDITADA_19: CamposSemana = {
  valores: { fat: 50000, port: 1500, alu: 26000, recF: null, extra: 1000, gorj: 500, recP: null },
  horas: "22,5",
  viag: "44",
  pct: "12,5",
  teste: true,
};

/** Cada operação: o pedido, as chaves do pacote (que têm de entrar JUNTAS na caixa) e o que tem de
 *  existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chaves: string[];
  depois: () => void;
}[] = [
  {
    nome: "guardar uma semana nova",
    pedir: () => registar.guardarSemana("A", 20, "criar", NOVA_20),
    chaves: ["tvde/semanas/20"],
    depois: () =>
      expect(noServidor("tvde/semanas/20")).toEqual({
        fat: 48000,
        port: 0,
        alu: 26000,
        recF: 0,
        extra: 0,
        gorj: 0,
        recP: 3550,
        horas: 7.5,
        viag: 42,
        pct: 12.5,
        teste: false,
      }),
  },
  {
    nome: "editar uma semana",
    pedir: () => registar.guardarSemana("A", 19, "editar", EDITADA_19),
    chaves: ["tvde/semanas/19"],
    depois: () =>
      expect(noServidor("tvde/semanas/19")).toEqual({
        fat: 50000,
        port: 1500,
        alu: 26000,
        recF: 0,
        extra: 1000,
        gorj: 500,
        recP: 0,
        horas: 22.5,
        viag: 44,
        pct: 12.5,
        teste: true,
      }),
  },
  {
    nome: "apagar uma semana",
    pedir: () => registar.apagarSemana("A", 16),
    chaves: ["tvde/semanas/16"],
    depois: () => expect(noServidor("tvde/semanas/16")).toBeUndefined(),
  },
  {
    nome: "registar a Seg. Social de um mês",
    pedir: () => registar.definirSegSocial("A", { mes: "2026-07", valor: 15000 }),
    chaves: ["tvde/segPorMes/2026-07"],
    depois: () => expect(noServidor("tvde/segPorMes/2026-07")).toBe(15000),
  },
  {
    nome: "substituir a Seg. Social de um mês",
    pedir: () => registar.definirSegSocial("A", { mes: "2026-06", valor: 13550 }),
    chaves: ["tvde/segPorMes/2026-06"],
    depois: () => expect(noServidor("tvde/segPorMes/2026-06")).toBe(13550),
  },
  {
    nome: "apagar a Seg. Social com 0",
    pedir: () => registar.definirSegSocial("A", { mes: "2026-06", valor: 0 }),
    chaves: ["tvde/segPorMes/2026-06"],
    depois: () => expect(noServidor("tvde/segPorMes/2026-06")).toBeUndefined(),
  },
  {
    nome: "registar uma despesa do TVDE",
    pedir: () => registar.criarDespesaTvde("A", { valor: 8990, descricao: "  Pneus " }),
    chaves: ["tvde/despesas/NOVO"],
    depois: () =>
      expect(noServidor("tvde/despesas/NOVO")).toEqual({
        data: "2026-07-15",
        descricao: "Pneus",
        valor: 8990,
      }),
  },
  {
    nome: "apagar uma despesa do TVDE",
    pedir: () => registar.apagarDespesaTvde("A", "d1"),
    chaves: ["tvde/despesas/d1"],
    depois: () => expect(noServidor("tvde/despesas/d1")).toBeUndefined(),
  },
  {
    nome: "escolher a conta destino",
    pedir: () => registar.escolherContaDestino("A", "cartao-verde"),
    chaves: ["tvde/cfg/contaReceita"],
    depois: () => {
      expect(noServidor("tvde/cfg/contaReceita")).toBe("cartao-verde");
      // Os outros campos da configuração do TVDE não se tocam.
      expect(noServidor("tvde/cfg/pctFrota")).toBe(6);
      expect(noServidor("tvde/cfg/aluguel")).toBe(26000);
    },
  },
  {
    nome: "escolher a fonte da receita",
    pedir: () => registar.escolherFonte("A", "Vencimento"),
    chaves: ["tvde/cfg/fonteReceita"],
    depois: () => expect(noServidor("tvde/cfg/fonteReceita")).toBe("Vencimento"),
  },
];

/** As chaves do pacote na caixa, completas (a sub-árvore «tvde/cfg» faz parte do caminho). */
const chavesDaFila = (e: { patch: Record<string, unknown>; sub?: string }) =>
  Object.keys(e.patch)
    .map((k) => (e.sub ? `${e.sub}/${k}` : k))
    .sort();

describe("cada operação do TVDE sem rede é UM pacote na caixa, e chega uma só vez", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s",
    async (_nome, op) => {
      banco.rede = false;
      const antes = JSON.stringify(banco.servidor);
      void op.pedir();
      await assentar();

      // Um só pacote na caixa, com todas as chaves juntas; nada chegou ao servidor, nem a meio.
      const fila = filaDoDisco();
      expect(fila).toHaveLength(1);
      expect(chavesDaFila(fila[0])).toEqual([...op.chaves].sort());
      expect(JSON.stringify(banco.servidor)).toBe(antes);

      // A app fecha e reabre com rede: o pacote segue, uma só vez, e a conta fica como esperado.
      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      op.depois();
      expect(outbox.contarPendentes("A")).toBe(0);

      // Reabrir outra vez não reenvia o que o servidor já confirmou: não duplica.
      const depois = JSON.stringify(banco.servidor);
      banco.chamadas = [];
      reabrir();
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(0);
      expect(JSON.stringify(banco.servidor)).toBe(depois);
    },
    15000,
  );

  it("uma despesa criada sem rede chega com o id que nasceu no telemóvel e reenviar não a duplica", async () => {
    banco.rede = false;
    void registar.criarDespesaTvde("A", { valor: 100, descricao: "Teste" });
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    const despesas = noServidor("tvde/despesas") as Record<string, unknown>;
    expect(Object.keys(despesas).sort()).toEqual(["NOVO", "d1"]);
  });
});

describe("operações seguidas sem rede entram por ordem", () => {
  it("editar e depois apagar a mesma semana acaba apagada", async () => {
    banco.rede = false;
    void registar.guardarSemana("A", 16, "editar", { ...EDITADA_19, teste: false });
    await assentar();
    void registar.apagarSemana("A", 16);
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("tvde/semanas/16")).toBeUndefined();
  });

  it("duas edições da mesma semana ficam com a última", async () => {
    banco.rede = false;
    void registar.guardarSemana("A", 19, "editar", EDITADA_19);
    await assentar();
    void registar.guardarSemana("A", 19, "editar", {
      ...EDITADA_19,
      valores: { ...EDITADA_19.valores, fat: 60000 },
    });
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect((noServidor("tvde/semanas/19") as { fat: number }).fat).toBe(60000);
  });

  it("a Seg. Social registada e logo apagada acaba apagada", async () => {
    banco.rede = false;
    void registar.definirSegSocial("A", { mes: "2026-07", valor: 15000 });
    await assentar();
    void registar.definirSegSocial("A", { mes: "2026-07", valor: 0 });
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(noServidor("tvde/segPorMes/2026-07")).toBeUndefined();
  });
});

describe("o pedido pelo caminho verdadeiro da nativa", () => {
  it("com rede chega numa só chamada e avisa uma vez", async () => {
    const avisos: string[] = [];
    const r = await registar.apagarSemana("A", 16, (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Semana apagada"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await registar.guardarSemana("A", 20, "criar", { ...NOVA_20, pct: "" })).toEqual({
      estado: "invalido",
      erro: "Escreva a % frota.",
    });
    expect(await registar.definirSegSocial("A", { mes: "2026-07", valor: null })).toEqual({
      estado: "invalido",
      erro: "Escreva o valor.",
    });
    expect(await registar.criarDespesaTvde("A", { valor: 0, descricao: "x" })).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
    expect(pontos()).toBe(0);
  });

  it("criar uma semana que já existe, editar uma que já não existe e apagar uma lançada recusam", async () => {
    banco.rede = false;
    expect(await registar.guardarSemana("A", 19, "criar", EDITADA_19)).toEqual({
      estado: "invalido",
      erro: "A semana 19 já foi registada. Abra-a para editar.",
    });
    expect(await registar.guardarSemana("A", 20, "editar", NOVA_20)).toEqual({
      estado: "invalido",
      erro: "Esta semana já não existe.",
    });
    expect(await registar.apagarSemana("A", 17)).toEqual({
      estado: "invalido",
      erro: "Desfaça o lançamento antes de apagar a semana.",
    });
    expect(await registar.apagarDespesaTvde("A", "fantasma")).toEqual({
      estado: "invalido",
      erro: "Esta despesa já não existe.",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(pontos()).toBe(0);
  });

  it("com o TVDE por carregar ou com erro recusa em vez de dizer «já não existe»", async () => {
    const frase = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
    tvdeStore.useTvdeStore.setState({ carregado: false });
    expect(await registar.apagarSemana("A", 16)).toEqual({ estado: "invalido", erro: frase });
    tvdeStore.useTvdeStore.setState({ carregado: true, erro: true });
    expect(await registar.guardarSemana("A", 19, "editar", EDITADA_19)).toEqual({
      estado: "invalido",
      erro: frase,
    });
    expect(await registar.escolherFonte("A", "TVDE")).toEqual({ estado: "invalido", erro: frase });
    expect(filaDoDisco()).toEqual([]);
  });
});

describe("desfazer: cada operação é UM ponto", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s: um só ponto de desfazer",
    async (_n, op) => {
      await op.pedir();
      expect(pontos()).toBe(1);
    },
  );

  it("desfazer o apagar de uma semana devolve-a inteira, num só pacote", async () => {
    const original = structuredClone(noServidor("tvde/semanas/19"));
    expect(original).toBeDefined();
    await registar.apagarSemana("A", 19);
    expect(noServidor("tvde/semanas/19")).toBeUndefined();
    // O eco local: a semana já não está na lista.
    const dados = structuredClone(TVDE);
    delete dados.semanas["19"];
    tvdeStore.useTvdeStore.setState({ dados });
    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    // Inteira: as 11 chaves, incluindo o `teste`, o `recP` a 0 e o `pct` decimal.
    expect(noServidor("tvde/semanas/19")).toEqual(original);
    expect(noServidor("tvde/semanas/19")).toMatchObject({ recP: 0, teste: true, pct: 12.5 });
  });

  it("desfazer a Seg. Social apagada devolve o valor do mês", async () => {
    await registar.definirSegSocial("A", { mes: "2026-06", valor: 0 });
    expect(noServidor("tvde/segPorMes/2026-06")).toBeUndefined();
    const dados = structuredClone(TVDE);
    delete dados.segPorMes["2026-06"];
    tvdeStore.useTvdeStore.setState({ dados });
    await historico.useHistoricoStore.getState().desfazer();
    expect(noServidor("tvde/segPorMes/2026-06")).toBe(12000);
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void registar.guardarSemana("A", 19, "editar", EDITADA_19);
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
    expect((noServidor("tvde/semanas/19") as { fat: number }).fat).toBe(52000);

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect((noServidor("tvde/semanas/19") as { fat: number }).fat).toBe(50000);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});
