// A escrita das parcelas SEM REDE de ponta a ponta (P5c): os serviços de parcelas, de lançamentos e
// de configuração verdadeiros, o `historicoStore` e a caixa de saída verdadeiros sobre um «disco»
// que sobrevive a fechar a app (reimportar os módulos); só o banco é simulado, como uma árvore (um
// caminho com várias partes escreve a folha certa, como o RTDB). Prova, em cada operação, que o
// pedido fica guardado no telemóvel como UM pacote, que nada chega a meio, que reabrir com rede
// grava uma só vez (sem duplicar) e que um desfazer devolve tudo num só passo.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Parcelas from "./registarParcelas";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as ParcelasStore from "@partilhado/stores/parcelasStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type { DespesaCorrente, Parcela } from "@partilhado/types";
import {
  cfgEscrita,
  despesasEscrita,
  parcelasEscrita,
} from "@partilhado/testes/casosParcelasEscrita";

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
let registar: typeof Parcelas;
let historico: typeof Hist;
let parcelasStore: typeof ParcelasStore;
let lancamentos: typeof Lanc;
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarParcelas");
  historico = require("@partilhado/stores/historicoStore");
  parcelasStore = require("@partilhado/stores/parcelasStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

// Cópia funda: o banco simulado escreve nas folhas, e os registos de teste não podem mudar.
const sem = <T extends { id: string }>(registo: T) => {
  const resto: Partial<T> = structuredClone(registo);
  delete resto.id;
  return resto;
};
/** A conta no servidor: cada parcela e cada despesa em `users/A/fin_v5`, sem o `id` (é a chave). */
const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        parcelas: Object.fromEntries(parcelasEscrita.map((p) => [p.id, sem(p)])),
        despesasCorrentes: Object.fromEntries(despesasEscrita.map((d) => [d.id, sem(d)])),
        cfg: { intermediadoresParcelamento: ["Scalapay"] },
      },
    },
  },
});
const noServidor = (caminho: string): unknown =>
  `users/A/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const parcelaDe = (id: string): Parcela => parcelasEscrita.find((p) => p.id === id)!;
const despesaDe = (id: string): DespesaCorrente => despesasEscrita.find((d) => d.id === id)!;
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

/** Cada operação: o pedido (por `registarParcelas`) e o que tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  /** As chaves do pacote, que têm de entrar JUNTAS na caixa. */
  chaves: string[];
  depois: () => void;
}[] = [
  {
    nome: "pagar um mês",
    pedir: () => registar.pagarMes("A", parcelaDe("pH"), "2026-07"),
    chaves: ["despesasCorrentes/NOVO", "parcelas/pH/pagoPorMes/2026-07"],
    depois: () => {
      expect(noServidor("parcelas/pH/pagoPorMes/2026-07")).toBe(true);
      expect(noServidor("despesasCorrentes/NOVO")).toMatchObject({
        parcelaId: "pH",
        parcelaMes: "2026-07",
        valor: 3334,
        origem: "parc",
      });
    },
  },
  {
    nome: "pagar tudo",
    pedir: () =>
      registar.pagarTudo(
        "A",
        parcelaDe("pB"),
        "2026-07",
        "2026-07-15",
        "EUR",
        cfgEscrita.tipoCartao,
      ),
    chaves: [
      "despesasCorrentes/NOVO",
      "parcelas/pB/pagoPorMes/2026-08",
      "parcelas/pB/pagoPorMes/2026-09",
      "parcelas/pB/pagoPorMes/2026-10",
    ],
    depois: () => {
      expect(noServidor("despesasCorrentes/NOVO")).toMatchObject({
        parcelaMes: "quit",
        valor: 30000,
      });
      expect(noServidor("parcelas/pB/pagoPorMes")).toEqual({
        "2026-05": true,
        "2026-06": true,
        "2026-07": true,
        "2026-08": true,
        "2026-09": true,
        "2026-10": true,
      });
    },
  },
  {
    nome: "estornar um mês",
    pedir: () => registar.estornarMes("A", parcelaDe("pB"), "2026-07", despesasEscrita),
    chaves: ["despesasCorrentes/mB7", "parcelas/pB/pagoPorMes/2026-07"],
    depois: () => {
      expect(noServidor("despesasCorrentes/mB7")).toBeUndefined();
      expect(noServidor("parcelas/pB/pagoPorMes/2026-07")).toBeUndefined();
      // Os outros meses e lançamentos ficam.
      expect(noServidor("despesasCorrentes/mB6")).toBeDefined();
      expect(noServidor("parcelas/pB/pagoPorMes/2026-06")).toBe(true);
    },
  },
  {
    nome: "acertar o valor de um mês pago (parcela e lançamento juntos)",
    pedir: () =>
      registar.definirValor("A", parcelaDe("pB"), "2026-07", 10500, despesasEscrita, "EUR"),
    chaves: ["parcelas/pB/overridePorMes/2026-07", "despesasCorrentes/mB7/valor"],
    depois: () => {
      expect(noServidor("parcelas/pB/overridePorMes/2026-07")).toBe(10500);
      expect(noServidor("despesasCorrentes/mB7/valor")).toBe(10500);
    },
  },
  {
    nome: "voltar ao valor automático de um mês pago",
    pedir: () => registar.usarValorAutomatico("A", parcelaDe("pI"), "2026-06", despesasEscrita),
    chaves: ["parcelas/pI/overridePorMes/2026-06", "despesasCorrentes/dI6/valor"],
    depois: () => {
      expect(noServidor("parcelas/pI/overridePorMes/2026-06")).toBeUndefined();
      expect(noServidor("despesasCorrentes/dI6/valor")).toBe(3501);
    },
  },
  {
    nome: "editar a parcela",
    pedir: () =>
      registar.editarParcela("A", parcelaDe("pH"), {
        descricao: "Frigorífico",
        total: 12000,
        numParcelas: "3",
        primeiroMes: "2026-07",
        diaVencimento: "20",
        categoria: "Casa",
        cartao: "Visa A",
        intermediador: "",
        debitoDireto: false,
        tipoCartao: cfgEscrita.tipoCartao,
      }),
    chaves: ["parcelas/pH"],
    depois: () => expect(noServidor("parcelas/pH/total")).toBe(12000),
  },
  {
    nome: "apagar a parcela e soltar os lançamentos",
    pedir: () => registar.apagarParcela("A", parcelaDe("pB"), despesasEscrita),
    chaves: [
      "parcelas/pB",
      "despesasCorrentes/mB5/origem",
      "despesasCorrentes/mB5/parcelaId",
      "despesasCorrentes/mB5/parcelaMes",
      "despesasCorrentes/mB6/origem",
      "despesasCorrentes/mB6/parcelaId",
      "despesasCorrentes/mB6/parcelaMes",
      "despesasCorrentes/mB7/origem",
      "despesasCorrentes/mB7/parcelaId",
      "despesasCorrentes/mB7/parcelaMes",
    ],
    depois: () => {
      expect(noServidor("parcelas/pB")).toBeUndefined();
      expect(noServidor("despesasCorrentes/mB7")).toEqual({
        descricao: "Sofá",
        valor: 10000,
        data: "2026-07-12",
        categoria: "Casa",
      });
    },
  },
  {
    nome: "registar um serviço de prestações",
    pedir: () => registar.registarServico("A", cfgEscrita, "Klarna"),
    chaves: ["cfg/intermediadoresParcelamento"],
    depois: () =>
      expect(noServidor("cfg/intermediadoresParcelamento")).toEqual(["Scalapay", "Klarna"]),
  },
  {
    nome: "mudar o cartão de um pagamento",
    pedir: () => registar.mudarCartaoDoPagamento("A", despesaDe("mB7"), "Visa A"),
    chaves: ["despesasCorrentes/mB7"],
    depois: () => expect(noServidor("despesasCorrentes/mB7/contaCartao")).toBe("Visa A"),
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
    const r = await registar.pagarMes("A", parcelaDe("pH"), "2026-07", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Frigorífico · julho 2026 paga"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("sem rede o aviso chega passado o limite e o pacote fica guardado", async () => {
    banco.rede = false;
    const avisos: string[] = [];
    await registar.pagarMes("A", parcelaDe("pH"), "2026-07", (m) => avisos.push(m));
    expect(avisos).toHaveLength(1);
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida (editar) não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    const r = await registar.editarParcela("A", parcelaDe("pH"), {
      descricao: "Frigorífico",
      total: 0,
      numParcelas: "3",
      primeiroMes: "2026-07",
      diaVencimento: "",
      categoria: "",
      cartao: "",
      intermediador: "",
      debitoDireto: false,
      tipoCartao: cfgEscrita.tipoCartao,
    });
    expect(r).toEqual({ estado: "invalido", erro: "Valor total inválido." });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("um serviço vazio ou repetido nem chega à caixa", async () => {
    banco.rede = false;
    expect(await registar.registarServico("A", cfgEscrita, "  ")).toEqual({
      estado: "invalido",
      erro: "Escreva um nome primeiro.",
    });
    expect(await registar.registarServico("A", cfgEscrita, "Scalapay")).toEqual({
      estado: "invalido",
      erro: "Já existe um item com esse nome.",
    });
    expect(filaDoDisco()).toEqual([]);
  });
});

describe("duas operações seguidas sem rede entram por ordem e nunca se misturam", () => {
  it("pagar um mês e estornar esse mesmo mês: chega pela ordem e acaba estornado", async () => {
    banco.rede = false;
    void registar.pagarMes("A", parcelaDe("pH"), "2026-07");
    await assentar();
    // O eco local: a parcela já está paga e o lançamento existe.
    const paga = { ...parcelaDe("pH"), pagoPorMes: { "2026-07": true as const } };
    const lancamento: DespesaCorrente = {
      id: "NOVO",
      descricao: "Frigorífico",
      valor: 3334,
      data: "2026-07-15",
      categoria: "Casa",
      origem: "parc",
      parcelaId: "pH",
      parcelaMes: "2026-07",
    };
    void registar.estornarMes("A", paga, "2026-07", [lancamento]);
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("despesasCorrentes/NOVO")).toBeUndefined();
    expect(noServidor("parcelas/pH/pagoPorMes/2026-07")).toBeUndefined();
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});

describe("pagar tudo: a conta do pagamento", () => {
  const tipos = { Revolut: "debit", Visa: "credit" } as const;
  const lancamento = () =>
    banco.chamadas[0].patch["despesasCorrentes/NOVO"] as Record<string, unknown>;

  it("parcela de uma conta de débito: o pagamento sai dessa conta", async () => {
    await registar.pagarTudo(
      "A",
      { ...parcelaDe("pB"), cartao: "Revolut" },
      "2026-07",
      "2026-07-15",
      "EUR",
      tipos,
    );
    expect(lancamento().contaCartao).toBe("Revolut");
  });

  it("parcela de um cartão de crédito: fica sem conta, como antes", async () => {
    await registar.pagarTudo(
      "A",
      { ...parcelaDe("pB"), cartao: "Visa" },
      "2026-07",
      "2026-07-15",
      "EUR",
      tipos,
    );
    expect(lancamento()).not.toHaveProperty("contaCartao");
  });
});

describe("estornar nunca apaga o lançamento de um pagamento parcial de fatura", () => {
  it("o espelho com fatPagId fica e a marca sai", async () => {
    const parcial: DespesaCorrente = { ...despesaDe("mB7"), id: "fp1", fatPagId: "pagamento1" };
    banco.servidor = contaNoServidor();
    await registar.estornarMes("A", parcelaDe("pB"), "2026-07", [despesaDe("mB7"), parcial]);
    await assentar();
    expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual([
      "despesasCorrentes/mB7",
      "parcelas/pB/pagoPorMes/2026-07",
    ]);
  });
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void registar.pagarMes("A", parcelaDe("pH"), "2026-07");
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
    expect(noServidor("parcelas/pH/pagoPorMes/2026-07")).toBeUndefined();

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("parcelas/pH/pagoPorMes/2026-07")).toBe(true);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});

describe("desfazer: cada operação é UM ponto", () => {
  const h = () => historico.useHistoricoStore.getState();

  it.each(
    OPERACOES.filter((o) => o.nome !== "registar um serviço de prestações").map(
      (o) => [o.nome, o] as const,
    ),
  )("%s: um só ponto de desfazer", async (_nome, op) => {
    await op.pedir();
    expect(h().pilha.pilha).toHaveLength(1);
  });

  it("pagar um mês e desfazer: um só passo devolve o lançamento e a marca de pago", async () => {
    // O eco local do RTDB antes: a conta como está.
    parcelasStore.useParcelasStore.setState({ itens: parcelasEscrita, carregado: true });
    lancamentos.useDespesasStore.setState({ itens: despesasEscrita, carregado: true });
    await registar.pagarMes("A", parcelaDe("pH"), "2026-07");
    expect(h().pilha.pilha).toHaveLength(1);
    // O eco depois: a marca e o lançamento existem.
    parcelasStore.useParcelasStore.setState({
      itens: parcelasEscrita.map((p) =>
        p.id === "pH" ? { ...p, pagoPorMes: { "2026-07": true } } : p,
      ),
      carregado: true,
    });
    lancamentos.useDespesasStore.setState({
      itens: [
        ...despesasEscrita,
        {
          id: "NOVO",
          descricao: "Frigorífico",
          valor: 3334,
          data: "2026-07-15",
          categoria: "Casa",
          origem: "parc",
          parcelaId: "pH",
          parcelaMes: "2026-07",
        },
      ],
      carregado: true,
    });

    banco.chamadas = [];
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual(
      ["despesasCorrentes/NOVO", "parcelas/pH/pagoPorMes/2026-07"].sort(),
    );
    expect(noServidor("despesasCorrentes/NOVO")).toBeUndefined();
    expect(noServidor("parcelas/pH/pagoPorMes/2026-07")).toBeUndefined();
  });
});
