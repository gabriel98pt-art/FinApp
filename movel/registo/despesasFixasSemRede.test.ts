// As despesas fixas de Despesas SEM REDE, de ponta a ponta: criar, marcar e desmarcar como paga e
// encerrar.
// Os serviços de lançamentos, o `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que
// sobrevive a fechar a app (reimportar os módulos); só o banco é simulado, como uma árvore. Prova
// que cada pedido fica guardado no telemóvel como UM pacote com as chaves todas, que nada chega a
// meio e que reabrir com rede grava uma só vez.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Lancamentos from "@partilhado/stores/lancamentosStore";
import type { DespesaCorrente, DespesaFixa } from "@partilhado/types";
import type * as Registar from "./registarDespesaFixa";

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

// A conta (fictícia): a Luz nunca paga, a Água paga em julho, com o seu espelho, e a Internet paga
// só em junho.
const FIXAS: DespesaFixa[] = [
  { id: "fL", descricao: "Luz", valor: 4000, categoria: "Casa", pagoPorMes: {} },
  { id: "fA", descricao: "Água", valor: 2000, categoria: "Casa", pagoPorMes: { "2026-07": true } },
  {
    id: "fI",
    descricao: "Internet",
    valor: 3000,
    categoria: "Casa",
    pagoPorMes: { "2026-06": true },
  },
];
const DESPESAS: DespesaCorrente[] = [
  {
    id: "dA",
    descricao: "Água",
    valor: 2000,
    data: "2026-07-03",
    categoria: "Casa",
    origem: "fixa",
    fixaId: "fA",
    fixaMes: "2026-07",
  },
];

const semId = <T extends { id: string }>(r: T) => {
  const resto: Partial<T> = structuredClone(r);
  delete resto.id;
  return resto;
};
const doServidor = <T extends { id: string }>(lista: T[]) =>
  Object.fromEntries(lista.map((r) => [r.id, semId(r)]));

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarDespesaFixa");
  const historico: typeof Hist = require("@partilhado/stores/historicoStore");
  const lanc: typeof Lancamentos = require("@partilhado/stores/lancamentosStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  lanc.useDespesasFixasStore.setState({
    itens: structuredClone(FIXAS),
    carregado: true,
    erro: false,
  });
  lanc.useDespesasStore.setState({
    itens: structuredClone(DESPESAS),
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

beforeAll(() =>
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
  banco.servidor = {
    users: {
      A: {
        fin_v5: { despesasFixas: doServidor(FIXAS), despesasCorrentes: doServidor(DESPESAS) },
      },
    },
  };
  banco.chamadas = [];
  banco.rede = true;
  reabrir();
});

const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chaves: string[];
  depois: () => void;
}[] = [
  {
    nome: "marcar a Luz como paga: o espelho e a marca juntos",
    pedir: () => registar.alternarPagoDespesaFixaGeral("A", "fL", "2026-07"),
    chaves: ["despesasCorrentes/NOVO", "despesasFixas/fL/pagoPorMes/2026-07"],
    depois: () => {
      expect(noServidor("despesasFixas/fL/pagoPorMes/2026-07")).toBe(true);
      expect(noServidor("despesasCorrentes/NOVO")).toEqual({
        descricao: "Luz",
        valor: 4000,
        data: "2026-07-15",
        categoria: "Casa",
        origem: "fixa",
        fixaId: "fL",
        fixaMes: "2026-07",
      });
    },
  },
  {
    nome: "desmarcar a Água: a marca e o espelho saem juntos",
    pedir: () => registar.alternarPagoDespesaFixaGeral("A", "fA", "2026-07"),
    chaves: ["despesasCorrentes/dA", "despesasFixas/fA/pagoPorMes/2026-07"],
    depois: () => {
      expect(noServidor("despesasFixas/fA/pagoPorMes/2026-07")).toBeUndefined();
      expect(noServidor("despesasCorrentes/dA")).toBeUndefined();
    },
  },
  {
    nome: "apagar a Luz, nunca paga: a fixa sai inteira",
    pedir: () => registar.encerrarDespesaFixa("A", "fL"),
    chaves: ["despesasFixas/fL"],
    depois: () => expect(noServidor("despesasFixas/fL")).toBeUndefined(),
  },
  {
    nome: "encerrar a Internet, paga só antes: fim no mês passado, os meses pagos ficam",
    pedir: () => registar.encerrarDespesaFixa("A", "fI"),
    chaves: ["despesasFixas/fI/fim"],
    depois: () => {
      expect(noServidor("despesasFixas/fI/fim")).toBe("2026-06");
      expect(noServidor("despesasFixas/fI/pagoPorMes/2026-06")).toBe(true);
    },
  },
  {
    nome: "encerrar a Água, paga neste mês: só o fim (julho), os meses pagos ficam",
    pedir: () => registar.encerrarDespesaFixa("A", "fA"),
    chaves: ["despesasFixas/fA/fim"],
    depois: () => {
      expect(noServidor("despesasFixas/fA/fim")).toBe("2026-07");
      expect(noServidor("despesasFixas/fA/pagoPorMes/2026-07")).toBe(true);
    },
  },
  {
    nome: "criar uma fixa: o registo inteiro, com o id nascido no telemóvel",
    pedir: () =>
      registar.criarFixaGeral(
        "A",
        {
          valor: 3000,
          descricao: "Gás",
          dia: "",
          categoria: "Casa",
          conta: "",
          inicio: "",
          fim: "",
          autoDebit: false,
        },
        ["Casa"],
      ),
    chaves: ["despesasFixas/NOVO"],
    depois: () =>
      expect(noServidor("despesasFixas/NOVO")).toEqual({
        descricao: "Gás",
        valor: 3000,
        categoria: "Casa",
        // O pacote leva `pagoPorMes: {}` como a web (o RTDB verdadeiro não guarda objetos vazios).
        pagoPorMes: {},
      }),
  },
];

const EDICAO_LUZ = {
  valor: 4500,
  descricao: "Luz",
  dia: "",
  categoria: "Casa",
  conta: "",
  inicio: "",
  fim: "",
  autoDebit: false,
} as const;

OPERACOES.push({
  nome: "editar a Luz: só o valor, no seu caminho",
  pedir: () => registar.editarFixaGeral("A", "fL", EDICAO_LUZ, ["Casa"]),
  chaves: ["despesasFixas/fL/valor"],
  depois: () => expect(noServidor("despesasFixas/fL/valor")).toBe(4500),
});

describe("cada operação sem rede é UM pacote na caixa, e chega uma só vez", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s",
    async (_nome, op) => {
      banco.rede = false;
      const antes = JSON.stringify(banco.servidor);
      void op.pedir();
      await assentar();

      const fila = filaDoDisco();
      expect(fila).toHaveLength(1);
      expect(Object.keys(fila[0]!.patch).sort()).toEqual([...op.chaves].sort());
      expect(JSON.stringify(banco.servidor)).toBe(antes);

      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      op.depois();
      expect(outbox.contarPendentes("A")).toBe(0);
    },
    15000,
  );

  it("uma fixa em débito direto não se marca e nada entra na caixa", async () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const stores: typeof Lancamentos = require("@partilhado/stores/lancamentosStore");
    stores.useDespesasFixasStore.setState({
      itens: [{ ...FIXAS[0]!, autoDebit: true }],
    });
    banco.rede = false;
    expect(await registar.alternarPagoDespesaFixaGeral("A", "fL", "2026-07")).toEqual({
      estado: "invalido",
      erro: "Esta fixa paga sozinha (débito automático).",
    });
    expect(filaDoDisco()).toHaveLength(0);
  });

  // A diferença de propósito para a web (que reescreve a fixa inteira): o pedido guardado sem rede
  // e enviado tarde não apaga a marca de paga posta noutro aparelho entretanto.
  it.each([
    ["editar", () => registar.editarFixaGeral("A", "fL", EDICAO_LUZ, ["Casa"])],
    ["encerrar", () => registar.encerrarDespesaFixa("A", "fI")],
  ])("%s sem rede não apaga a marca de paga posta noutro aparelho", async (nome, pedir) => {
    // Encerrar usa a Internet: a Luz, nunca paga, apaga-se inteira.
    const id = nome === "editar" ? "fL" : "fI";
    banco.rede = false;
    void pedir();
    await assentar();
    // Outro aparelho marca a fixa como paga em julho enquanto este está sem rede.
    const conta = (banco.servidor.users as Arvore).A as Arvore;
    (((conta.fin_v5 as Arvore).despesasFixas as Arvore)[id] as Arvore).pagoPorMes = {
      "2026-07": true,
    };
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor(`despesasFixas/${id}/pagoPorMes/2026-07`)).toBe(true);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});
