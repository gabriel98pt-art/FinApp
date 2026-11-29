// Os Fundos SEM REDE de ponta a ponta (P7d): os serviços de fundos, o `historicoStore` e a caixa de
// saída verdadeiros sobre um «disco» que sobrevive a fechar a app (reimportar os módulos); só o banco
// é simulado, como uma árvore (um caminho com várias partes escreve a folha certa, como o RTDB).
// Prova que:
//  - criar e apagar um fundo sem rede são UM pacote na caixa cada, que nada chega a meio e que
//    reabrir com rede grava uma só vez (sem duplicar);
//  - contribuir sem rede recusa com a frase de sem rede, não entra na caixa, não chega ao servidor e
//    não deixa ponto de desfazer novo; com um fundo criado sem rede ainda na fila diz que há registos
//    por enviar;
//  - com rede, contribuir soma no servidor (duas vezes seguidas somam as duas), nunca pela caixa;
//  - as contas A e B não se misturam.
import type * as ErroServico from "@partilhado/services/erroService";
import type * as Outbox from "@partilhado/services/outbox";
import type * as FundosStore from "@partilhado/stores/fundosStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import { contaDoCasoFundos } from "@partilhado/testes/casosFundosEscrita";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import type * as Fundos from "./registarFundos";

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
  /** As somas (`runTransaction`) que chegaram ao servidor. */
  somas: [] as string[],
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

/** Chega à folha do caminho (cria o que falta), como o RTDB. */
function mockFolhaDe(caminho: string): { no: Arvore; chave: string } {
  const partes = caminho.split("/");
  const chave = partes.pop()!;
  let no = mockBanco.servidor;
  for (const p of partes) {
    if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
    no = no[p] as Arvore;
  }
  return { no, chave };
}
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "NOVO" }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ patch });
    // Sem rede (ou com o servidor calado) o RTDB deixa a promessa pendente; com rede aplica e confirma.
    if (!mockBanco.rede || mockBanco.travado) return new Promise<void>(() => {});
    for (const [k, v] of Object.entries(patch)) {
      const { no, chave } = mockFolhaDe(`${r.caminho}/${k}`);
      if (v === null) delete no[chave];
      else no[chave] = v;
    }
    return Promise.resolve();
  },
  runTransaction: (r: { caminho: string }, f: (v: number | null) => number) => {
    mockBanco.somas.push(r.caminho);
    if (!mockBanco.rede || mockBanco.travado) return new Promise<void>(() => {});
    const { no, chave } = mockFolhaDe(r.caminho);
    no[chave] = f((no[chave] as number | undefined) ?? null);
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
let fundos: typeof Fundos;
let historico: typeof Hist;
// O mock de `erroService` renasce a cada `reabrir` (resetModules): lê-se a instância desta abertura.
let erroServico: typeof ErroServico;
let fundosStore: typeof FundosStore;

const lista = <T>(itens: T[]) => ({ itens, carregado: true, erro: false });

/** Reabre a app (os módulos são novos, o disco é o mesmo) e põe os fundos nas stores, como o eco do
 *  servidor faria. */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  erroServico = require("@partilhado/services/erroService");
  fundos = require("./registarFundos");
  historico = require("@partilhado/stores/historicoStore");
  fundosStore = require("@partilhado/stores/fundosStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
  fundosStore.useFundosStore.setState(lista(contaDoCasoFundos().fundos));
}

const assentar = () => new Promise((r) => setTimeout(r, 0));
const contaNoServidor = (): Arvore => ({
  users: {
    A: {
      fin_v5: {
        fundos: Object.fromEntries(
          contaDoCasoFundos().fundos.map(({ id, ...dados }) => [id, { ...dados }]),
        ),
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
  }[];
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = contaNoServidor();
  banco.chamadas = [];
  banco.somas = [];
  banco.rede = true;
  banco.travado = false;
  banco.sessao = "A";
  reabrir();
});

/** Criar e apagar: o pedido, a chave do pacote e o que tem de existir no servidor depois. */
const OPERACOES: {
  nome: string;
  pedir: () => Promise<unknown>;
  chave: string;
  depois: unknown;
}[] = [
  {
    nome: "criar um fundo",
    pedir: () => fundos.criarFundoNativo("A", { nome: "Japão", alvo: 300000, prazo: "2026-07-31" }),
    chave: "fundos/NOVO",
    depois: { nome: "Japão", alvo: 300000, atual: 0, prazo: "2026-07-31" },
  },
  {
    nome: "apagar um fundo",
    pedir: () => fundos.apagarFundoNativo("A", "F1"),
    chave: "fundos/F1",
    depois: undefined,
  },
];

describe("criar e apagar sem rede são UM pacote na caixa, e chegam uma só vez", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))(
    "%s",
    async (_nome, op) => {
      outbox.iniciarReenvio("A");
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
      // Nenhuma soma: criar e apagar nunca usam a transação.
      expect(banco.somas).toEqual([]);
    },
    15000,
  );

  it("o outro fundo da conta fica como estava", async () => {
    outbox.iniciarReenvio("A");
    await fundos.apagarFundoNativo("A", "F1");
    expect(noServidor("fundos/F1")).toBeUndefined();
    expect(noServidor("fundos/F2")).toEqual({ nome: "Carro", alvo: 500000, atual: 0 });
  });
});

describe("cada operação é UM ponto de desfazer", () => {
  it.each(OPERACOES.map((o) => [o.nome, o] as const))("%s", async (_nome, op) => {
    outbox.iniciarReenvio("A");
    await op.pedir();
    expect(pontos()).toBe(1);
  });

  it("contribuir com rede: um ponto, e a soma não passa pela caixa", async () => {
    outbox.iniciarReenvio("A");
    const r = await fundos.contribuirParaFundo("A", "F1", 2500);
    expect(r).toEqual({ estado: "feito" });
    expect(pontos()).toBe(1);
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);
  });
});

describe("contribuir soma no servidor, por transação, nunca pela caixa", () => {
  it("duas contribuições seguidas somam as duas: 100,00 + 25,00 + 0,01 = 125,01", async () => {
    outbox.iniciarReenvio("A");
    expect(await fundos.contribuirParaFundo("A", "F1", 2500)).toEqual({ estado: "feito" });
    expect(await fundos.contribuirParaFundo("A", "F1", 1)).toEqual({ estado: "feito" });
    expect(noServidor("fundos/F1/atual")).toBe(12501);
    expect(banco.somas).toEqual([
      "users/A/fin_v5/fundos/F1/atual",
      "users/A/fin_v5/fundos/F1/atual",
    ]);
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("o aviso de sucesso diz o valor e o nome do fundo", async () => {
    outbox.iniciarReenvio("A");
    const avisos: string[] = [];
    await fundos.contribuirParaFundo("A", "F1", 2500, (m) => avisos.push(m));
    expect(avisos).toEqual(["Contribuição de € 25,00 registada em Viagem"]);
  });
});

describe("contribuir sem rede: recusa, caixa a 0, nada no servidor, nenhum ponto novo", () => {
  it("a frase de sem ligação passa tal e qual", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    const antes = pontos();
    const r = await fundos.contribuirParaFundo("A", "F1", 2500);
    expect(r).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(filaDoDisco()).toHaveLength(0);
    expect(banco.chamadas).toHaveLength(0);
    expect(banco.somas).toEqual([]);
    expect(pontos()).toBe(antes);
    expect(noServidor("fundos/F1/atual")).toBe(10000);
  }, 15000);

  it("a recusa não fica registada como erro da app e liberta o pedido seguinte", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    await fundos.contribuirParaFundo("A", "F1", 2500);
    // Uma recusa por falta de rede é um aviso, não uma falha da app: nada vai para `erros_app`.
    expect(erroServico.registrarErro).not.toHaveBeenCalled();
    expect(banco.chamadas).toHaveLength(0);
    // Passou: o botão não fica preso. A rede volta e o pedido seguinte soma.
    banco.rede = true;
    outbox.iniciarReenvio("A");
    expect(await fundos.contribuirParaFundo("A", "F1", 2500)).toEqual({ estado: "feito" });
    expect(noServidor("fundos/F1/atual")).toBe(12500);
  }, 15000);

  it("com um fundo criado sem rede ainda na fila: há registos por enviar", async () => {
    // Há ligação mas o servidor não confirma: o fundo novo fica na caixa.
    banco.travado = true;
    outbox.iniciarReenvio("A");
    void fundos.criarFundoNativo("A", { nome: "Novo", alvo: 1000, prazo: "" });
    await assentar();
    expect(outbox.contarPendentes("A")).toBe(1);
    // O eco local já mostra o fundo novo.
    fundosStore.useFundosStore.setState(
      lista([...contaDoCasoFundos().fundos, { id: "NOVO", nome: "Novo", alvo: 1000, atual: 0 }]),
    );
    const antes = pontos();
    const r = await fundos.contribuirParaFundo("A", "NOVO", 500);
    expect(r).toEqual({ estado: "recusado", erro: outbox.MSG_FILA_PENDENTE });
    // Só o pacote do fundo, que já lá estava: nenhuma soma e nada de novo na caixa.
    expect(outbox.contarPendentes("A")).toBe(1);
    expect(banco.somas).toEqual([]);
    expect(banco.chamadas).toHaveLength(1);
    expect(pontos()).toBe(antes);
  }, 15000);
});

describe("trocar de conta com um pacote pendente", () => {
  it("a conta B não envia nem vê o pacote da A; ao voltar a A, segue uma só vez", async () => {
    outbox.iniciarReenvio("A");
    banco.rede = false;
    void fundos.criarFundoNativo("A", { nome: "Japão", alvo: 300000, prazo: "" });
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
    expect(noServidor("fundos/NOVO")).toBeUndefined();

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("fundos/NOVO")).toEqual({ nome: "Japão", alvo: 300000, atual: 0 });
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});
