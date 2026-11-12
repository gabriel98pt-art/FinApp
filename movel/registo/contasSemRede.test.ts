// As contas e os cartões SEM REDE de ponta a ponta (P9f): os serviços de configuração, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore. Prova que, nas 6 ações (criar,
// registar método, renomear, apagar, dia de fecho e dia de vencimento):
//  - sem rede, ou com registos por enviar, a frase certa, caixa a 0, nada no servidor e nenhum
//    ponto de desfazer novo (nada fica na fila para sair horas depois e pisar outro aparelho);
//  - com rede, UM envio direto; numa conta por migrar o servidor fica com a árvore `instituicoes`
//    inteira e, lido de novo, as OUTRAS contas continuam lá; numa já migrada muda só o ramo;
//  - a conta A e a conta B não se misturam.
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgService from "@partilhado/services/cfgService";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import type { ConfigConta, ConfigContaBruta } from "@partilhado/types";
import { cfgNoServidor, contaMigrada, contaPorMigrar } from "./contaContasDeTeste";
import type * as Contas from "./registarContas";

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
let contas: typeof Contas;
let servico: typeof CfgService;
let historico: typeof Hist;
let cfgStore: typeof CfgStore;

/** Reabre a app (os módulos são novos, o disco é o mesmo). */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  contas = require("./registarContas");
  servico = require("@partilhado/services/cfgService");
  historico = require("@partilhado/stores/historicoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
}

/** O servidor tem a conta; a app mostra-a (o eco local). */
function comConta(cfg: ConfigConta, uid = "A") {
  banco.servidor = { users: { [uid]: { fin_v5: { cfg: cfgNoServidor(cfg) } } } };
  eco(cfg);
}
function eco(cfg: ConfigConta) {
  cfgStore.useCfgStore.setState({ cfg, carregado: true, erro: false });
}

const assentar = () => new Promise((r) => setTimeout(r, 0));
const noServidor = (caminho: string, uid = "A"): unknown =>
  `users/${uid}/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as unknown[];
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;
/** O que a app lê do servidor, como a leitura real (`normalizarConfig`). */
const lidoDoServidor = (uid = "A"): ConfigConta =>
  servico.normalizarConfig(noServidor("cfg", uid) as ConfigContaBruta);

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = {};
  banco.chamadas = [];
  banco.rede = true;
  banco.travado = false;
  banco.sessao = "A";
  reabrir();
});

const SEIS = [
  ["criar", () => contas.criarConta("A", "Revolut", "debit")],
  ["registar método", () => contas.registarMetodo("A", "Nubank", "debit")],
  ["renomear", () => contas.renomearConta("A", "Nubank", "Nubank Roxo")],
  ["apagar", () => contas.apagarContaOuCartao("A", "Nubank")],
  ["dia de fecho", () => contas.definirDia("A", "Nubank", "fechamento", "5")],
  ["dia de vencimento", () => contas.definirDia("A", "Nubank", "vencimento", "12")],
] as const;

describe.each([
  ["por migrar", contaPorMigrar],
  ["migrada", contaMigrada],
])("conta %s: as 6 ações sem rede recusam e não deixam rasto", (_n, conta) => {
  it.each(SEIS.map((s) => [s[0], s[1]] as const))(
    "%s sem rede: a frase, caixa a 0, nada no servidor, nenhum ponto novo",
    async (_nome, pedir) => {
      comConta(conta());
      const antes = JSON.stringify(banco.servidor);
      banco.rede = false;
      outbox.iniciarReenvio("A");
      const pontosAntes = pontos();
      expect(await pedir()).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
      expect(outbox.contarPendentes("A")).toBe(0);
      expect(filaDoDisco()).toHaveLength(0);
      expect(banco.chamadas).toHaveLength(0);
      expect(pontos()).toBe(pontosAntes);
      expect(JSON.stringify(banco.servidor)).toBe(antes);
    },
  );

  it.each(SEIS.map((s) => [s[0], s[1]] as const))(
    "%s com registos por enviar: diz que há registos por enviar e não acrescenta nada",
    async (_nome, pedir) => {
      comConta(conta());
      // Há ligação mas o servidor não confirma: um registo fica na caixa.
      banco.travado = true;
      outbox.iniciarReenvio("A");
      void servico.atualizarConfig("A", { modoDiscreto: true });
      await assentar();
      expect(outbox.contarPendentes("A")).toBe(1);
      const pontosAntes = pontos();
      expect(await pedir()).toEqual({ estado: "recusado", erro: outbox.MSG_FILA_PENDENTE });
      expect(outbox.contarPendentes("A")).toBe(1);
      expect(banco.chamadas).toHaveLength(1);
      expect(pontos()).toBe(pontosAntes);
    },
    15000,
  );
});

describe("com rede: um envio direto, nada na caixa, um ponto de desfazer", () => {
  it("conta por migrar, criar: o servidor fica com a árvore inteira e as OUTRAS contas continuam lá", async () => {
    comConta(contaPorMigrar());
    outbox.iniciarReenvio("A");
    const antes = pontos();
    expect(await contas.criarConta("A", "Revolut", "debit")).toEqual({ estado: "pedido" });
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(pontos()).toBe(antes + 1);
    expect(Object.keys(noServidor("cfg/instituicoes") as object)).toEqual([
      "Nubank",
      "Carteira",
      "Revolut",
    ]);
    // Lido de novo, como a app o lê: nenhuma conta desapareceu.
    const lido = lidoDoServidor();
    expect(lido.instituicoesGravadas).toBe(true);
    expect(lido.contasCartoes).toEqual(["Nubank", "Carteira", "Revolut"]);
  });

  it.each(SEIS.map((s) => [s[0], s[1]] as const))(
    "conta por migrar, %s: depois de gravar e ler, a conta que não se tocou continua lá",
    async (_nome, pedir) => {
      comConta(contaPorMigrar());
      outbox.iniciarReenvio("A");
      expect((await pedir()).estado).toBe("pedido");
      expect(banco.chamadas).toHaveLength(1);
      const lido = lidoDoServidor();
      // A Carteira nenhuma destas ações a toca; se o pacote fosse cirúrgico numa conta por migrar,
      // a leitura seguinte dava a conta por migrada e ela desaparecia.
      expect(nomeAtualDoMetodo(lido, "Carteira")).toBe("Carteira");
      expect(lido.contasCartoes).toContain("Carteira");
    },
  );

  it("conta migrada, apagar um método de dois: o outro fica e o servidor não perde a instituição", async () => {
    comConta(contaMigrada());
    outbox.iniciarReenvio("A");
    expect((await contas.apagarContaOuCartao("A", "Itaú · Crédito")).estado).toBe("pedido");
    expect(noServidor("cfg/instituicoes/Itaú/metodos/Itaú")).toEqual({ tipo: "debito" });
    expect(noServidor("cfg/instituicoes/Itaú/metodos/Itaú · Crédito")).toBeUndefined();
    expect(lidoDoServidor().contasCartoes).toEqual(["Nubank", "Itaú"]);
  });

  it("conta migrada, dia de fecho e depois vazio: grava e volta a apagar", async () => {
    comConta(contaMigrada());
    outbox.iniciarReenvio("A");
    await contas.definirDia("A", "Nubank", "fechamento", "5");
    expect(noServidor("cfg/instituicoes/Nubank/metodos/Nubank/diaFechamentoFatura")).toBe(5);
    // O eco local do servidor: a app já sabe do dia 5.
    eco(lidoDoServidor());
    await contas.definirDia("A", "Nubank", "fechamento", "");
    expect(noServidor("cfg/diaFechamentoFatura/Nubank")).toBeUndefined();
    expect(
      noServidor("cfg/instituicoes/Nubank/metodos/Nubank/diaFechamentoFatura"),
    ).toBeUndefined();
    expect(banco.chamadas).toHaveLength(2);
  });

  it("a conta A e a conta B não se misturam", async () => {
    comConta(contaMigrada());
    banco.servidor = {
      users: {
        A: { fin_v5: { cfg: cfgNoServidor(contaMigrada()) } },
        B: { fin_v5: { cfg: cfgNoServidor(contaPorMigrar()) } },
      },
    };
    outbox.iniciarReenvio("A");
    await contas.criarConta("A", "Revolut", "debit");
    expect(noServidor("cfg/instituicoes/Revolut", "A")).toBeDefined();
    expect(noServidor("cfg/instituicoes", "B")).toBeUndefined();
    expect(noServidor("cfg/contasCartoes", "B")).toEqual(["Nubank", "Carteira"]);
  });
});
