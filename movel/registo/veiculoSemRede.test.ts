// O Veículo SEM REDE de ponta a ponta (P8c): editar e apagar abastecimentos e despesas, os km, e
// marcar e desmarcar uma fixa como paga. Os serviços do veículo, o `historicoStore` e a caixa de
// saída verdadeiros sobre um «disco» que sobrevive a fechar a app (reimportar os módulos); só o banco
// é simulado, como uma árvore (um caminho com várias partes escreve a folha certa, como o RTDB).
// Prova, em cada operação, que o pedido fica guardado no telemóvel como UM pacote com as chaves
// todas, que nada chega a meio, que reabrir com rede grava uma só vez (sem duplicar), que a conta B
// não leva nem mistura os pacotes da A e que cada operação é UM ponto de desfazer (marcar paga
// desfaz-se num só passo: o espelho e a marca).
import type * as Outbox from "@partilhado/services/outbox";
import type { DadosVeiculo } from "@partilhado/types";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import type * as Veiculo from "./registarVeiculo";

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
let registar: typeof Veiculo;
let historico: typeof Hist;
let veiculoStore: typeof VeiculoStore;

// A conta (fictícia): um abastecimento, uma despesa, um km, uma fixa por pagar e uma paga com o
// seu espelho.
const VEICULO: DadosVeiculo = {
  cargas: [
    {
      id: "cE1",
      data: "2026-07-04",
      kwh: 20,
      precoKwh: 30,
      custo: 600,
      local: "Hub Norte",
      contaCartao: "Visa",
    },
  ],
  despesas: [
    {
      id: "dV1",
      data: "2026-07-09",
      valor: 4500,
      categoria: "Veículo",
      descricao: "Revisão",
    },
    {
      id: "dEsp",
      data: "2026-07-15",
      valor: 9000,
      categoria: "Veículo",
      descricao: "Seguro auto",
      origem: "fixa",
      fixaId: "fxB",
      fixaMes: "2026-07",
    },
  ],
  despesasFixas: [
    {
      id: "fxA",
      descricao: "Lavagem",
      valor: 1500,
      categoria: "Veículo",
      pagoPorMes: {},
    },
    {
      id: "fxB",
      descricao: "Seguro auto",
      valor: 9000,
      categoria: "Veículo",
      pagoPorMes: { "2026-07": true },
    },
  ],
  quilometragem: [{ id: "k1", data: "2026-07-04", km: 1234 }],
};

/** Cópia funda sem o `id` (é a chave no servidor). */
const sem = <T extends { id: string }>(registo: T) => {
  const resto: Partial<T> = structuredClone(registo);
  delete resto.id;
  return resto;
};
const doServidor = <T extends { id: string }>(lista: T[]) =>
  Object.fromEntries(lista.map((r) => [r.id, sem(r)]));

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarVeiculo");
  historico = require("@partilhado/stores/historicoStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  // O eco local: o que a app já tem na conta.
  veiculoStore.useVeiculoStore.setState({
    dados: structuredClone(VEICULO),
    carregado: true,
    erro: false,
  });
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        veiculo: {
          cargas: doServidor(VEICULO.cargas),
          despesas: doServidor(VEICULO.despesas),
          despesasFixas: doServidor(VEICULO.despesasFixas),
          quilometragem: doServidor(VEICULO.quilometragem),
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
    sub?: string;
  }[];

beforeAll(() =>
  // Só o relógio é falso (a data do espelho de uma fixa paga é a de hoje).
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
  banco.sessao = "A";
  reabrir();
});

const CARGA = {
  modo: "total" as const,
  valor: 700,
  quantidade: "20",
  data: "2026-07-04",
  local: "Hub Norte",
  conta: "Visa",
  sessao: "",
  nota: "",
  frota: false,
};
const DESPESA = { valor: 5000, descricao: "Revisão", data: "2026-07-09", conta: "" };

/** Cada operação: o pedido e o que tem de existir no servidor depois. `chaves` são as do pacote,
 *  que têm de entrar JUNTAS na caixa (relativas à sub-árvore do pedido). */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chaves: string[];
  depois: () => void;
}[] = [
  {
    nome: "editar um abastecimento",
    pedir: () => registar.editarCarga("A", "cE1", CARGA),
    chaves: ["veiculo/cargas/cE1"],
    depois: () => {
      expect(noServidor("veiculo/cargas/cE1/custo")).toBe(700);
      expect(noServidor("veiculo/cargas/cE1/precoKwh")).toBe(35);
    },
  },
  {
    nome: "apagar um abastecimento",
    pedir: () => registar.apagarCarga("A", "cE1"),
    chaves: ["veiculo/cargas/cE1"],
    depois: () => expect(noServidor("veiculo/cargas/cE1")).toBeUndefined(),
  },
  {
    nome: "editar uma despesa",
    pedir: () => registar.editarDespesaVeiculo("A", "dV1", DESPESA),
    chaves: ["veiculo/despesas/dV1"],
    depois: () => expect(noServidor("veiculo/despesas/dV1/valor")).toBe(5000),
  },
  {
    nome: "editar o espelho de uma fixa: mantém a ligação à fixa",
    pedir: () =>
      registar.editarDespesaVeiculo("A", "dEsp", {
        valor: 9500,
        descricao: "Seguro auto",
        data: "2026-07-15",
        conta: "",
      }),
    chaves: ["veiculo/despesas/dEsp"],
    depois: () =>
      expect(noServidor("veiculo/despesas/dEsp")).toEqual({
        categoria: "Veículo",
        data: "2026-07-15",
        descricao: "Seguro auto",
        fixaId: "fxB",
        fixaMes: "2026-07",
        origem: "fixa",
        valor: 9500,
      }),
  },
  {
    nome: "apagar uma despesa",
    pedir: () => registar.apagarDespesaVeiculo("A", "dV1"),
    chaves: ["veiculo/despesas/dV1"],
    depois: () => expect(noServidor("veiculo/despesas/dV1")).toBeUndefined(),
  },
  {
    nome: "registar km",
    pedir: () => registar.registarKm("A", { km: "12345,5", data: "2026-07-15", nota: "Porto" }),
    chaves: ["veiculo/quilometragem/NOVO"],
    depois: () =>
      expect(noServidor("veiculo/quilometragem/NOVO")).toEqual({
        data: "2026-07-15",
        km: 12345.5,
        nota: "Porto",
      }),
  },
  {
    nome: "editar km",
    pedir: () => registar.editarKm("A", "k1", { km: "1500", data: "2026-07-04" }),
    chaves: ["veiculo/quilometragem/k1"],
    depois: () => expect(noServidor("veiculo/quilometragem/k1/km")).toBe(1500),
  },
  {
    nome: "apagar km",
    pedir: () => registar.apagarKm("A", "k1"),
    chaves: ["veiculo/quilometragem/k1"],
    depois: () => expect(noServidor("veiculo/quilometragem/k1")).toBeUndefined(),
  },
  {
    nome: "marcar uma fixa como paga (o espelho e a marca juntos)",
    pedir: () => registar.alternarPagoFixa("A", "fxA", "2026-07"),
    chaves: ["veiculo/despesas/NOVO", "veiculo/despesasFixas/fxA/pagoPorMes/2026-07"],
    depois: () => {
      expect(noServidor("veiculo/despesas/NOVO")).toEqual({
        categoria: "Veículo",
        data: "2026-07-15",
        descricao: "Lavagem",
        fixaId: "fxA",
        fixaMes: "2026-07",
        origem: "fixa",
        valor: 1500,
      });
      expect(noServidor("veiculo/despesasFixas/fxA/pagoPorMes/2026-07")).toBe(true);
    },
  },
  {
    nome: "desmarcar uma fixa paga (a marca e o espelho juntos)",
    pedir: () => registar.alternarPagoFixa("A", "fxB", "2026-07"),
    chaves: ["veiculo/despesasFixas/fxB/pagoPorMes/2026-07", "veiculo/despesas/dEsp"],
    depois: () => {
      expect(noServidor("veiculo/despesasFixas/fxB/pagoPorMes/2026-07")).toBeUndefined();
      expect(noServidor("veiculo/despesas/dEsp")).toBeUndefined();
    },
  },
];

/** As chaves do pacote na caixa, completas (a sub-árvore «veiculo» faz parte do caminho). */
const chavesDaFila = (e: { patch: Record<string, unknown>; sub?: string }) =>
  Object.keys(e.patch)
    .map((k) => (e.sub ? `${e.sub}/${k}` : k))
    .sort();

describe("cada operação sem rede é UM pacote na caixa, e chega uma só vez", () => {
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
});

describe("o pedido pelo caminho verdadeiro da nativa", () => {
  it("com rede chega inteiro numa só chamada e avisa uma vez", async () => {
    const avisos: string[] = [];
    const r = await registar.alternarPagoFixa("A", "fxA", "2026-07", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Pago em julho 2026"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("sem rede o aviso chega passado o limite e o pacote fica guardado", async () => {
    banco.rede = false;
    const avisos: string[] = [];
    await registar.registarKm("A", { km: "10", data: "2026-07-15" }, (m) => avisos.push(m));
    expect(avisos).toHaveLength(1);
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await registar.registarKm("A", { km: "12abc" })).toEqual({
      estado: "invalido",
      erro: "Km inválido.",
    });
    expect(await registar.editarCarga("A", "cE1", { ...CARGA, quantidade: "0" })).toEqual({
      estado: "invalido",
      erro: "kWh inválido.",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("editar, apagar e marcar algo que já não existe dizem-no e não gravam", async () => {
    banco.rede = false;
    const frase = (erro: string) => ({ estado: "invalido", erro });
    expect(await registar.editarCarga("A", "fantasma", CARGA)).toEqual(
      frase("Este abastecimento já não existe."),
    );
    expect(await registar.apagarCarga("A", "fantasma")).toEqual(
      frase("Este abastecimento já não existe."),
    );
    expect(await registar.editarDespesaVeiculo("A", "fantasma", DESPESA)).toEqual(
      frase("Esta despesa já não existe."),
    );
    expect(await registar.apagarDespesaVeiculo("A", "fantasma")).toEqual(
      frase("Esta despesa já não existe."),
    );
    expect(await registar.editarKm("A", "fantasma", { km: "1" })).toEqual(
      frase("Este registo de km já não existe."),
    );
    expect(await registar.apagarKm("A", "fantasma")).toEqual(
      frase("Este registo de km já não existe."),
    );
    expect(await registar.alternarPagoFixa("A", "fantasma", "2026-07")).toEqual(
      frase("Esta fixa já não existe."),
    );
    expect(filaDoDisco()).toEqual([]);
  });

  it("com a lista por carregar ou com erro recusa em vez de dizer «já não existe»", async () => {
    const frase = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
    veiculoStore.useVeiculoStore.setState({ carregado: false });
    expect(await registar.alternarPagoFixa("A", "fxA", "2026-07")).toEqual({
      estado: "invalido",
      erro: frase,
    });
    expect(await registar.apagarCarga("A", "cE1")).toEqual({ estado: "invalido", erro: frase });
    veiculoStore.useVeiculoStore.setState({ carregado: true, erro: true });
    expect(await registar.editarKm("A", "k1", { km: "1" })).toEqual({
      estado: "invalido",
      erro: frase,
    });
    expect(await registar.alternarPagoFixa("A", "fxB", "2026-07")).toEqual({
      estado: "invalido",
      erro: frase,
    });
    expect(filaDoDisco()).toEqual([]);
  });

  it("a fixa em débito automático não se toca", async () => {
    veiculoStore.useVeiculoStore.setState({
      dados: {
        ...VEICULO,
        despesasFixas: [{ ...VEICULO.despesasFixas[0], autoDebit: true, contaCartao: "Visa" }],
      },
    });
    expect(await registar.alternarPagoFixa("A", "fxA", "2026-07")).toEqual({
      estado: "invalido",
      erro: "Esta fixa paga sozinha (débito automático).",
    });
    expect(banco.chamadas).toHaveLength(0);
  });

  it("o registo lido é o de agora: apagado entretanto, a edição não o cria outra vez", async () => {
    veiculoStore.useVeiculoStore.setState({ dados: { ...VEICULO, cargas: [] } });
    const r = await registar.editarCarga("A", "cE1", CARGA);
    expect(r).toMatchObject({ estado: "invalido", erro: "Este abastecimento já não existe." });
    expect(banco.chamadas).toHaveLength(0);
  });
});

describe("desmarcar só apanha os espelhos que a lista local conhece (limite aceite)", () => {
  it("um espelho que outro aparelho ainda não enviou fica (quando chegar à lista, desmarcar outra vez apanha-o)", async () => {
    // O servidor já tem um segundo espelho de fxB que a lista local não conhece.
    const veiculo = (((banco.servidor.users as Arvore).A as Arvore).fin_v5 as Arvore)
      .veiculo as Arvore;
    (veiculo.despesas as Arvore).dEspOutroAparelho = sem(VEICULO.despesas[1]);
    await registar.alternarPagoFixa("A", "fxB", "2026-07");
    expect(noServidor("veiculo/despesas/dEsp")).toBeUndefined();
    expect(noServidor("veiculo/despesas/dEspOutroAparelho")).toBeDefined();
  });
});

describe("duas operações seguidas sem rede entram por ordem e nunca se misturam", () => {
  it("editar e depois apagar o mesmo abastecimento acaba apagado, sem ressuscitar", async () => {
    banco.rede = false;
    void registar.editarCarga("A", "cE1", CARGA);
    await assentar();
    void registar.apagarCarga("A", "cE1");
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(noServidor("veiculo/cargas/cE1")).toBeUndefined();
  });

  it("marcar e desmarcar a mesma fixa sem rede chega por ordem e acaba sem marca nem espelho", async () => {
    banco.rede = false;
    void registar.alternarPagoFixa("A", "fxA", "2026-07");
    await assentar();
    // O eco local: a fixa já aparece paga, com o espelho.
    const dados = structuredClone(VEICULO);
    dados.despesasFixas[0].pagoPorMes = { "2026-07": true };
    dados.despesas.push({
      id: "NOVO",
      data: "2026-07-15",
      valor: 1500,
      categoria: "Veículo",
      descricao: "Lavagem",
      origem: "fixa",
      fixaId: "fxA",
      fixaMes: "2026-07",
    });
    veiculoStore.useVeiculoStore.setState({ dados });
    void registar.alternarPagoFixa("A", "fxA", "2026-07");
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    // Marcou e desmarcou: nem a marca nem o espelho ficam.
    expect(noServidor("veiculo/despesas/NOVO")).toBeUndefined();
    expect(noServidor("veiculo/despesasFixas/fxA/pagoPorMes/2026-07")).toBeUndefined();
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void registar.alternarPagoFixa("A", "fxA", "2026-07");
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
    expect(noServidor("veiculo/despesas/NOVO")).toBeUndefined();
    expect(noServidor("veiculo/despesasFixas/fxA/pagoPorMes/2026-07")).toBeUndefined();

    // A volta: o pacote segue, o espelho e a marca juntos.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("veiculo/despesas/NOVO")).toBeDefined();
    expect(noServidor("veiculo/despesasFixas/fxA/pagoPorMes/2026-07")).toBe(true);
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

  it("marcar paga e desfazer: um só passo tira o espelho e a marca", async () => {
    await registar.alternarPagoFixa("A", "fxA", "2026-07");
    expect(h().pilha.pilha).toHaveLength(1);
    expect(noServidor("veiculo/despesas/NOVO")).toBeDefined();
    // O eco local depois: a fixa paga e o espelho existem.
    const dados = structuredClone(VEICULO);
    dados.despesasFixas[0].pagoPorMes = { "2026-07": true };
    dados.despesas.push({
      id: "NOVO",
      data: "2026-07-15",
      valor: 1500,
      categoria: "Veículo",
      descricao: "Lavagem",
      origem: "fixa",
      fixaId: "fxA",
      fixaMes: "2026-07",
    });
    veiculoStore.useVeiculoStore.setState({ dados });

    banco.chamadas = [];
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("veiculo/despesas/NOVO")).toBeUndefined();
    expect(noServidor("veiculo/despesasFixas/fxA/pagoPorMes/2026-07")).toBeUndefined();
  });

  it("apagar um abastecimento e desfazer devolve-o igual", async () => {
    await registar.apagarCarga("A", "cE1");
    expect(noServidor("veiculo/cargas/cE1")).toBeUndefined();
    veiculoStore.useVeiculoStore.setState({ dados: { ...VEICULO, cargas: [] } });
    await h().desfazer();
    expect(noServidor("veiculo/cargas/cE1")).toEqual(sem(VEICULO.cargas[0]));
  });
});
