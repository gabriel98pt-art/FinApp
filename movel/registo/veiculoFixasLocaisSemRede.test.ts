// As fixas e os locais do Veículo SEM REDE de ponta a ponta (P8d). Os serviços do veículo e da
// configuração, o `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a
// fechar a app (reimportar os módulos); só o banco é simulado, como uma árvore (um caminho com várias
// partes escreve a folha certa, como o RTDB). Prova que:
//  - criar, editar e encerrar uma fixa sem rede são UM pacote na caixa cada, que nada chega a meio,
//    que reabrir com rede grava uma só vez e que uma segunda reabertura não reenvia;
//  - uma edição guardada sem rede não apaga a marca de «paga» posta noutro aparelho entretanto
//    (grava campo a campo, não a fixa inteira);
//  - criar, apagar e renomear um local sem rede recusa com a frase de sem ligação, a caixa fica a 0,
//    o servidor não muda e não fica ponto de desfazer; renomear com um envio por fazer também recusa;
//  - desfazer um renomear devolve, num só passo, o nome à lista e aos abastecimentos;
//  - cada operação é UM ponto de desfazer e as contas A e B não se misturam.
import type * as ErroServico from "@partilhado/services/erroService";
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import { cfgFixasLocais, contaFixasLocais } from "@partilhado/testes/casosVeiculoFixasLocais";
import type { DadosVeiculo } from "@partilhado/types";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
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
let registar: typeof Veiculo;
let historico: typeof Hist;
let veiculoStore: typeof VeiculoStore;
let cfgStore: typeof CfgStore;
// O mock de `erroService` renasce a cada `reabrir` (resetModules): lê-se a instância desta abertura.
let erroServico: typeof ErroServico;

const VEICULO: DadosVeiculo = contaFixasLocais();
const LOCAIS = cfgFixasLocais().locaisCarregamento;

/** Cópia funda sem o `id` (é a chave no servidor). */
const sem = <T extends { id: string }>(registo: T) => {
  const resto: Partial<T> = structuredClone(registo);
  delete resto.id;
  return resto;
};
const doServidor = <T extends { id: string }>(lista: T[]) =>
  Object.fromEntries(lista.map((r) => [r.id, sem(r)]));

/** Reabre a app (os módulos são novos, o disco é o mesmo) e põe a conta nas stores, como o eco do
 *  servidor faria. */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  erroServico = require("@partilhado/services/erroService");
  registar = require("./registarVeiculo");
  historico = require("@partilhado/stores/historicoStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
  veiculoStore.useVeiculoStore.setState({
    dados: structuredClone(VEICULO),
    carregado: true,
    erro: false,
  });
  cfgStore.useCfgStore.setState({ cfg: cfgFixasLocais(), carregado: true, erro: false });
  outbox.iniciarReenvio(banco.sessao);
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        cfg: { locaisCarregamento: [...LOCAIS] },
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

/** Cada operação de fixa: o pedido, as chaves do pacote (que têm de entrar JUNTAS na caixa) e o que
 *  tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chaves: string[];
  depois: () => void;
}[] = [
  {
    nome: "criar uma fixa",
    pedir: () => registar.criarFixa("A", { valor: 2500, descricao: "Portagem", dia: "15" }),
    chaves: ["veiculo/despesasFixas/NOVO"],
    depois: () =>
      expect(noServidor("veiculo/despesasFixas/NOVO")).toEqual({
        categoria: "Veículo",
        descricao: "Portagem",
        diaVencimento: 15,
        pagoPorMes: {},
        valor: 2500,
      }),
  },
  {
    nome: "editar uma fixa",
    pedir: () => registar.editarFixa("A", "fxA", { valor: 1800, descricao: "Lavagem", dia: "" }),
    chaves: [
      "veiculo/despesasFixas/fxA/categoria",
      "veiculo/despesasFixas/fxA/descricao",
      "veiculo/despesasFixas/fxA/diaVencimento",
      "veiculo/despesasFixas/fxA/nota",
      "veiculo/despesasFixas/fxA/valor",
    ],
    depois: () =>
      expect(noServidor("veiculo/despesasFixas/fxA")).toEqual({
        categoria: "Veículo",
        contaCartao: "Visa",
        descricao: "Lavagem",
        pagoPorMes: {},
        valor: 1800,
      }),
  },
  {
    nome: "editar uma fixa com nota, dia, cartão, débito automático e meses pagos",
    pedir: () =>
      registar.editarFixa("A", "fxG", { valor: 2000, descricao: "Ginásio · mensal", dia: "7" }),
    chaves: [
      "veiculo/despesasFixas/fxG/categoria",
      "veiculo/despesasFixas/fxG/descricao",
      "veiculo/despesasFixas/fxG/diaVencimento",
      "veiculo/despesasFixas/fxG/nota",
      "veiculo/despesasFixas/fxG/valor",
    ],
    depois: () =>
      expect(noServidor("veiculo/despesasFixas/fxG")).toEqual({
        autoDebit: true,
        categoria: "Veículo",
        contaCartao: "Visa",
        descricao: "Ginásio · mensal",
        diaVencimento: 7,
        pagoPorMes: { "2026-06": true },
        valor: 2000,
      }),
  },
  {
    nome: "encerrar uma fixa",
    pedir: () => registar.encerrarFixa("A", "fxB"),
    chaves: ["veiculo/despesasFixas/fxB/fim"],
    depois: () =>
      expect(noServidor("veiculo/despesasFixas/fxB")).toEqual({
        categoria: "Veículo",
        contaCartao: "Visa",
        descricao: "Seguro auto",
        fim: "2026-07",
        pagoPorMes: { "2026-07": true },
        valor: 9000,
      }),
  },
];

/** As chaves do pacote na caixa, completas (a sub-árvore «veiculo» faz parte do caminho). */
const chavesDaFila = (e: { patch: Record<string, unknown>; sub?: string }) =>
  Object.keys(e.patch)
    .map((k) => (e.sub ? `${e.sub}/${k}` : k))
    .sort();

describe("cada operação de fixa sem rede é UM pacote na caixa, e chega uma só vez", () => {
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

  it("uma edição guardada sem rede não apaga a marca de paga posta noutro aparelho entretanto", async () => {
    banco.rede = false;
    void registar.editarFixa("A", "fxA", { valor: 1800, descricao: "Lavagem", dia: "" });
    await assentar();
    // Outro aparelho marca a Lavagem como paga em julho, com o espelho dela.
    const fixaNoServidor = noServidor("veiculo/despesasFixas/fxA") as Arvore;
    fixaNoServidor.pagoPorMes = { "2026-07": true };
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor("veiculo/despesasFixas/fxA/valor")).toBe(1800);
    expect(noServidor("veiculo/despesasFixas/fxA/pagoPorMes/2026-07")).toBe(true);
  });

  it("encerrar, com rede, só põe o fim: o histórico de meses pagos fica", async () => {
    await registar.encerrarFixa("A", "fxG");
    expect(noServidor("veiculo/despesasFixas/fxG/fim")).toBe("2026-07");
    expect(noServidor("veiculo/despesasFixas/fxG/pagoPorMes/2026-06")).toBe(true);
  });
});

describe("duas operações seguidas sem rede entram por ordem e nunca se misturam", () => {
  it("editar e depois encerrar a mesma fixa chega por ordem", async () => {
    banco.rede = false;
    void registar.editarFixa("A", "fxA", { valor: 1800, descricao: "Lavagem", dia: "" });
    await assentar();
    void registar.encerrarFixa("A", "fxA");
    await assentar();
    expect(filaDoDisco()).toHaveLength(2);
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("veiculo/despesasFixas/fxA/valor")).toBe(1800);
    expect(noServidor("veiculo/despesasFixas/fxA/fim")).toBe("2026-07");
  });
});

describe("o pedido pelo caminho verdadeiro da nativa", () => {
  it("com rede chega numa só chamada e avisa uma vez", async () => {
    const avisos: string[] = [];
    const r = await registar.encerrarFixa("A", "fxA", (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Despesa fixa encerrada — o histórico de meses pagos continua ali"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await registar.criarFixa("A", { valor: 0, descricao: "x", dia: "" })).toEqual({
      estado: "invalido",
      erro: "Valor inválido.",
    });
    expect(
      await registar.editarFixa("A", "fxA", { valor: 100, descricao: "x", dia: "1e1" }),
    ).toEqual({
      estado: "invalido",
      erro: "Dia do vencimento deve ser entre 1 e 31.",
    });
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("editar e encerrar uma fixa que já não existe dizem-no e não gravam", async () => {
    banco.rede = false;
    const frase = { estado: "invalido", erro: "Esta fixa já não existe." };
    expect(
      await registar.editarFixa("A", "fantasma", { valor: 100, descricao: "x", dia: "" }),
    ).toEqual(frase);
    expect(await registar.encerrarFixa("A", "fantasma")).toEqual(frase);
    expect(filaDoDisco()).toEqual([]);
  });

  it("com a lista por carregar ou com erro recusa em vez de dizer «já não existe»", async () => {
    const frase = "Alguns valores não sincronizaram. Tente de novo daqui a pouco.";
    veiculoStore.useVeiculoStore.setState({ carregado: false });
    expect(await registar.encerrarFixa("A", "fxA")).toEqual({ estado: "invalido", erro: frase });
    veiculoStore.useVeiculoStore.setState({ carregado: true, erro: true });
    expect(await registar.editarFixa("A", "fxA", { valor: 100, descricao: "x", dia: "" })).toEqual({
      estado: "invalido",
      erro: frase,
    });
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

  it("criar, apagar e renomear um local, com rede, são um ponto cada", async () => {
    await registar.criarLocal("A", "Hub Sul");
    expect(pontos()).toBe(1);
    await registar.apagarLocal("A", "Repsol Sul");
    expect(pontos()).toBe(2);
    await registar.renomearLocalVeiculo("A", "Galp Centro", "Galp Sul");
    expect(pontos()).toBe(3);
  });

  it("encerrar uma fixa e desfazer devolve-a sem fim", async () => {
    await registar.encerrarFixa("A", "fxA");
    expect(noServidor("veiculo/despesasFixas/fxA/fim")).toBe("2026-07");
    // O eco local: a fixa já aparece encerrada.
    const dados = structuredClone(VEICULO);
    dados.despesasFixas[0].fim = "2026-07";
    veiculoStore.useVeiculoStore.setState({ dados });
    await historico.useHistoricoStore.getState().desfazer();
    expect(noServidor("veiculo/despesasFixas/fxA/fim")).toBeUndefined();
  });

  it("renomear um local e desfazer devolve, num só passo, o nome à lista e aos abastecimentos", async () => {
    await registar.renomearLocalVeiculo("A", "Hub Norte", "Hub Sul");
    expect(noServidor("cfg/locaisCarregamento")).toEqual(["Hub Sul", "Galp Centro", "Repsol Sul"]);
    expect(noServidor("veiculo/cargas/cE1/local")).toBe("Hub Sul");
    expect(noServidor("veiculo/cargas/cE2/local")).toBe("Hub Sul");
    // O eco local: a lista e os dois abastecimentos já mostram o nome novo.
    cfgStore.useCfgStore.setState({
      cfg: { ...cfgFixasLocais(), locaisCarregamento: ["Hub Sul", "Galp Centro", "Repsol Sul"] },
    });
    const dados = structuredClone(VEICULO);
    for (const c of dados.cargas) if (c.local === "Hub Norte") c.local = "Hub Sul";
    veiculoStore.useVeiculoStore.setState({ dados });

    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/locaisCarregamento")).toEqual(LOCAIS);
    expect(noServidor("veiculo/cargas/cE1/local")).toBe("Hub Norte");
    expect(noServidor("veiculo/cargas/cE2/local")).toBe("Hub Norte");
    expect(noServidor("veiculo/cargas/cC1/local")).toBe("Galp Centro");
  });
});

describe("os locais sem rede: recusa, caixa a 0, nada no servidor, nenhum ponto novo", () => {
  const PEDIDOS: [string, () => Promise<unknown>][] = [
    ["criar", () => registar.criarLocal("A", "Hub Sul")],
    ["apagar", () => registar.apagarLocal("A", "Repsol Sul")],
    ["renomear", () => registar.renomearLocalVeiculo("A", "Hub Norte", "Hub Sul")],
  ];

  it.each(PEDIDOS)(
    "%s um local: a frase de sem ligação passa tal e qual",
    async (_nome, pedir) => {
      banco.rede = false;
      outbox.iniciarReenvio("A");
      const antes = JSON.stringify(banco.servidor);
      const r = await pedir();
      expect(r).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
      expect(outbox.contarPendentes("A")).toBe(0);
      expect(filaDoDisco()).toHaveLength(0);
      expect(banco.chamadas).toHaveLength(0);
      expect(JSON.stringify(banco.servidor)).toBe(antes);
      expect(pontos()).toBe(0);
      // Uma recusa por falta de rede é um aviso, não uma falha da app: nada vai para `erros_app`.
      expect(erroServico.registrarErro).not.toHaveBeenCalled();
    },
    15000,
  );

  it("passou: o pedido não fica preso e, com a rede de volta, criar grava uma só vez", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    await registar.criarLocal("A", "Hub Sul");
    banco.rede = true;
    outbox.iniciarReenvio("A");
    expect(await registar.criarLocal("A", "Hub Sul")).toEqual({ estado: "pedido" });
    expect(noServidor("cfg/locaisCarregamento")).toEqual([...LOCAIS, "Hub Sul"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
  }, 15000);

  it("com rede, criar e apagar gravam a lista inteira, uma só chamada cada", async () => {
    expect(await registar.criarLocal("A", "Hub Sul")).toEqual({ estado: "pedido" });
    expect(noServidor("cfg/locaisCarregamento")).toEqual([...LOCAIS, "Hub Sul"]);
    // O eco local: a lista já tem o local novo.
    cfgStore.useCfgStore.setState({
      cfg: { ...cfgFixasLocais(), locaisCarregamento: [...LOCAIS, "Hub Sul"] },
    });
    expect(await registar.apagarLocal("A", "Repsol Sul")).toEqual({ estado: "pedido" });
    expect(noServidor("cfg/locaisCarregamento")).toEqual(["Hub Norte", "Galp Centro", "Hub Sul"]);
    expect(banco.chamadas).toHaveLength(2);
  });

  it("com rede, apagar um local não mexe nos abastecimentos que o usam", async () => {
    const antes = JSON.stringify(noServidor("veiculo/cargas"));
    await registar.apagarLocal("A", "Hub Norte");
    expect(JSON.stringify(noServidor("veiculo/cargas"))).toBe(antes);
  });
});

describe("renomear com um envio por fazer: recusa", () => {
  it("a frase diz que há registos por enviar; só o pacote que lá estava, nada de novo", async () => {
    // Há ligação mas o servidor não confirma: a fixa nova fica na caixa.
    banco.travado = true;
    void registar.criarFixa("A", { valor: 2500, descricao: "Portagem", dia: "" });
    await assentar();
    expect(outbox.contarPendentes("A")).toBe(1);
    const antes = pontosDe();
    const r = await registar.renomearLocalVeiculo("A", "Hub Norte", "Hub Sul");
    expect(r).toEqual({ estado: "recusado", erro: outbox.MSG_FILA_PENDENTE });
    expect(outbox.contarPendentes("A")).toBe(1);
    expect(banco.chamadas).toHaveLength(1);
    expect(pontosDe()).toBe(antes);
    expect(noServidor("cfg/locaisCarregamento")).toEqual(LOCAIS);
  }, 15000);

  function pontosDe() {
    return pontos();
  }
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    void registar.editarFixa("A", "fxA", { valor: 1800, descricao: "Lavagem", dia: "" });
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
    expect(noServidor("veiculo/despesasFixas/fxA/valor")).toBe(1500);

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("veiculo/despesasFixas/fxA/valor")).toBe(1800);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});
