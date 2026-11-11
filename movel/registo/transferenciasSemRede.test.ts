// As transferências e o mover uma carga SEM REDE de ponta a ponta (P5e): os serviços de lançamentos
// e de veículo verdadeiros, o `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que
// sobrevive a fechar a app (reimportar os módulos); só o banco é simulado, como uma árvore (um
// caminho com várias partes escreve a folha certa, como o RTDB). Prova, em cada operação, que o
// pedido fica guardado no telemóvel como UM pacote com as chaves todas, que nada chega a meio, que
// reabrir com rede grava uma só vez (sem duplicar) e que um desfazer do mover devolve as duas folhas
// num só passo.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import type { Abastecimento, Transferencia } from "@partilhado/types";
import type * as Mover from "./moverCarga";
import type * as Transferencias from "./registarTransferencias";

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
let registar: typeof Transferencias;
let mover: typeof Mover;
let historico: typeof Hist;
let lancamentos: typeof Lanc;
let veiculoStore: typeof VeiculoStore;

const TD1: Transferencia = {
  id: "tD1",
  data: "2026-07-10",
  de: "Conta D",
  para: "Mastercard B",
  valor: 15000,
};
const CARGA: Abastecimento = {
  id: "cC1",
  data: "2026-07-02",
  kwh: 10,
  precoKwh: 300,
  custo: 3000,
  local: "Continente",
  contaCartao: "Visa A",
  nota: "Compras",
};
const VEICULO = { cargas: [CARGA], despesas: [], despesasFixas: [], quilometragem: [] };

/** Cópia funda sem o `id` (é a chave no servidor). */
const sem = <T extends { id: string }>(registo: T) => {
  const resto: Partial<T> = structuredClone(registo);
  delete resto.id;
  return resto;
};

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarTransferencias");
  mover = require("./moverCarga");
  historico = require("@partilhado/stores/historicoStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  // O eco local: o que a app já tem na conta.
  lancamentos.useTransferenciasStore.setState({ itens: [TD1], carregado: true, erro: false });
  veiculoStore.useVeiculoStore.setState({ dados: VEICULO, carregado: true, erro: false });
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        transferencias: { tD1: sem(TD1) },
        veiculo: { cargas: { cC1: sem(CARGA) } },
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

const ENTRADA = {
  valor: 2500,
  data: "2026-07-15",
  de: "Conta D",
  para: "Conta E",
  descricao: "Poupança",
};

/** Cada operação: o pedido e o que tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  /** As chaves do pacote, que têm de entrar JUNTAS na caixa. */
  chaves: string[];
  depois: () => void;
}[] = [
  {
    nome: "criar uma transferência",
    pedir: () => registar.registarTransferencia("A", ENTRADA),
    chaves: ["transferencias/NOVO"],
    depois: () =>
      expect(noServidor("transferencias/NOVO")).toEqual({
        data: "2026-07-15",
        de: "Conta D",
        descricao: "Poupança",
        para: "Conta E",
        valor: 2500,
      }),
  },
  {
    nome: "editar uma transferência",
    pedir: () => registar.editarTransferencia("A", "tD1", { ...ENTRADA, valor: 20000 }),
    chaves: ["transferencias/tD1"],
    depois: () => expect(noServidor("transferencias/tD1/valor")).toBe(20000),
  },
  {
    nome: "apagar uma transferência",
    pedir: () => registar.apagarTransferencia("A", "tD1"),
    chaves: ["transferencias/tD1"],
    depois: () => expect(noServidor("transferencias/tD1")).toBeUndefined(),
  },
  {
    nome: "mover uma carga para as despesas (as duas folhas juntas)",
    pedir: () => mover.moverCargaParaDespesas("A", "cC1", "Alimentação"),
    chaves: ["despesasCorrentes/NOVO", "veiculo/cargas/cC1"],
    depois: () => {
      expect(noServidor("despesasCorrentes/NOVO")).toEqual({
        categoria: "Alimentação",
        contaCartao: "Visa A",
        data: "2026-07-02",
        descricao: "Continente",
        nota: "Compras",
        valor: 3000,
      });
      expect(noServidor("veiculo/cargas/cC1")).toBeUndefined();
    },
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

      // Um só pacote na caixa, com todas as chaves juntas; nada chegou ao servidor, nem a meio.
      const fila = filaDoDisco();
      expect(fila).toHaveLength(1);
      expect(Object.keys(fila[0].patch).sort()).toEqual([...op.chaves].sort());
      expect(JSON.stringify(banco.servidor)).toBe(antes);

      // A app fecha e reabre com rede: o pacote segue, uma só vez, e a conta fica como esperado.
      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual([...op.chaves].sort());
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
    const r = await registar.registarTransferencia("A", ENTRADA, (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Transferência registada"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("mover com rede: uma só chamada com as duas folhas e o aviso certo", async () => {
    const avisos: string[] = [];
    const r = await mover.moverCargaParaDespesas("A", "cC1", "Outros", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Movida para despesas"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual([
      "despesasCorrentes/NOVO",
      "veiculo/cargas/cC1",
    ]);
  });

  it("sem rede o aviso chega passado o limite e o pacote fica guardado", async () => {
    banco.rede = false;
    const avisos: string[] = [];
    await registar.registarTransferencia("A", ENTRADA, (m) => avisos.push(m));
    expect(avisos).toHaveLength(1);
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await registar.registarTransferencia("A", { ...ENTRADA, valor: 0 })).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(await registar.editarTransferencia("A", "tD1", { ...ENTRADA, para: "Conta D" })).toEqual(
      { estado: "invalido", erro: "Origem e destino não podem ser iguais." },
    );
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("editar, apagar e mover algo que já não existe dizem-no e não gravam", async () => {
    banco.rede = false;
    expect(await registar.editarTransferencia("A", "fantasma", ENTRADA)).toEqual({
      estado: "invalido",
      erro: "Esta transferência já não existe.",
    });
    expect(await registar.apagarTransferencia("A", "fantasma")).toEqual({
      estado: "invalido",
      erro: "Esta transferência já não existe.",
    });
    expect(await mover.moverCargaParaDespesas("A", "fantasma", "Outros")).toEqual({
      estado: "invalido",
      erro: "Este carregamento já não existe.",
    });
    expect(filaDoDisco()).toEqual([]);
  });

  it("sem os dados carregados (ou com erro de sincronização) recusa em vez de dizer «já não existe»", async () => {
    const frase = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
    lancamentos.useTransferenciasStore.setState({ carregado: false });
    expect(await registar.apagarTransferencia("A", "tD1")).toEqual({
      estado: "invalido",
      erro: frase,
    });
    veiculoStore.useVeiculoStore.setState({ carregado: false });
    expect(await mover.moverCargaParaDespesas("A", "cC1", "Outros")).toEqual({
      estado: "invalido",
      erro: frase,
    });
    veiculoStore.useVeiculoStore.setState({ carregado: true, erro: true });
    expect(await mover.moverCargaParaDespesas("A", "cC1", "Outros")).toEqual({
      estado: "invalido",
      erro: frase,
    });
    expect(filaDoDisco()).toEqual([]);
  });

  it("a carga lida é a de agora, não a do detalhe: apagada entretanto, não cria a despesa", async () => {
    veiculoStore.useVeiculoStore.setState({ dados: { ...VEICULO, cargas: [] } });
    const r = await mover.moverCargaParaDespesas("A", "cC1", "Outros");
    expect(r).toMatchObject({ estado: "invalido", erro: "Este carregamento já não existe." });
    expect(banco.chamadas).toHaveLength(0);
  });
});

describe("duas operações seguidas sem rede entram por ordem e nunca se misturam", () => {
  it("criar e apagar a mesma transferência: chega pela ordem e acaba apagada", async () => {
    banco.rede = false;
    void registar.registarTransferencia("A", ENTRADA);
    await assentar();
    // O eco local: a transferência nova já aparece na lista.
    lancamentos.useTransferenciasStore.setState({
      itens: [TD1, { ...ENTRADA, id: "NOVO" }],
      carregado: true,
    });
    void registar.apagarTransferencia("A", "NOVO");
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("transferencias/NOVO")).toBeUndefined();
    expect(noServidor("transferencias/tD1")).toBeDefined();
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("editar e depois apagar a mesma transferência acaba apagada, sem ressuscitar", async () => {
    banco.rede = false;
    void registar.editarTransferencia("A", "tD1", { ...ENTRADA, valor: 99 });
    await assentar();
    void registar.apagarTransferencia("A", "tD1");
    await assentar();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(noServidor("transferencias/tD1")).toBeUndefined();
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void mover.moverCargaParaDespesas("A", "cC1", "Outros");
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
    expect(noServidor("despesasCorrentes/NOVO")).toBeUndefined();
    expect(noServidor("veiculo/cargas/cC1")).toBeDefined();

    // A volta: o pacote segue, as duas folhas juntas.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("despesasCorrentes/NOVO")).toBeDefined();
    expect(noServidor("veiculo/cargas/cC1")).toBeUndefined();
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

  it("mover e desfazer: um só passo devolve a carga e tira a despesa", async () => {
    await mover.moverCargaParaDespesas("A", "cC1", "Alimentação");
    expect(h().pilha.pilha).toHaveLength(1);
    // O eco local depois: a carga saiu e a despesa existe.
    veiculoStore.useVeiculoStore.setState({ dados: { ...VEICULO, cargas: [] } });
    lancamentos.useDespesasStore.setState({
      itens: [
        {
          id: "NOVO",
          descricao: "Continente",
          valor: 3000,
          data: "2026-07-02",
          categoria: "Alimentação",
          contaCartao: "Visa A",
          nota: "Compras",
        },
      ],
      carregado: true,
    });

    banco.chamadas = [];
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual(
      ["despesasCorrentes/NOVO", "veiculo/cargas/cC1"].sort(),
    );
    expect(noServidor("despesasCorrentes/NOVO")).toBeUndefined();
    expect(noServidor("veiculo/cargas/cC1")).toEqual(sem(CARGA));
  });
});
