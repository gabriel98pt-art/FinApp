// Registar a receita da semana TVDE nas finanças e desfazer o lançamento SEM REDE de ponta a ponta
// (P8f, dinheiro). Os serviços do TVDE, o `historicoStore` e a caixa de saída verdadeiros sobre um
// «disco» que sobrevive a fechar a app (reimportar os módulos); só o banco é simulado, como uma
// árvore. Prova que:
//  - registar e desfazer SEM REDE recusam com a frase de sem rede, não entram na caixa, não chegam
//    ao servidor e não deixam ponto de desfazer novo;
//  - com a fila por enviar recusam com `MSG_FILA_PENDENTE`;
//  - a semana ou o lançamento que mudaram entretanto recusam sem gravar;
//  - sem resposta em 15 s fica ocupado (outro pedido recusa) e a resposta tardia, aceite ou
//    recusada, diz o que aconteceu e liberta;
//  - cada operação que segue é UMA escrita direta e UM ponto de desfazer, e a receita e a marca
//    chegam juntas;
//  - as contas A e B não se misturam.
import type * as Outbox from "@partilhado/services/outbox";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as TvdeStore from "@partilhado/stores/tvdeStore";
import {
  cfgContaTvdeLancamento,
  contaTvdeLancamento,
} from "@partilhado/testes/casosTvdeLancamento";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import type * as Faturas from "./registarFaturas";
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
interface Pendente {
  caminho: string;
  patch: Record<string, unknown>;
  aceitar: () => void;
  recusar: (e: Error) => void;
}
const mockBanco = {
  servidor: {} as Arvore,
  chamadas: [] as { caminho: string; patch: Record<string, unknown> }[],
  /** A ligação ao servidor (`.info/connected`). */
  rede: true,
  /** O servidor não confirma nada (liga mas não responde); cada pedido fica à espera. */
  travado: false,
  pendentes: [] as Pendente[],
  sessao: "A",
  ids: 0,
};
function mockAplicar(caminho: string, patch: Record<string, unknown>) {
  for (const [k, v] of Object.entries(patch)) {
    const partes = `${caminho}/${k}`.split("/");
    const ultima = partes.pop()!;
    let no = mockBanco.servidor;
    for (const p of partes) {
      if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
      no = no[p] as Arvore;
    }
    if (v === null) delete no[ultima];
    else no[ultima] = v;
  }
}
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
  push: () => ({ key: `NOVO${++mockBanco.ids}` }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ caminho: r.caminho, patch });
    // Sem rede o RTDB deixa a promessa pendente; calado, fica à espera de a resolverem; com rede aplica.
    if (!mockBanco.rede) return new Promise<void>(() => {});
    if (mockBanco.travado) {
      return new Promise<void>((resolver, rejeitar) => {
        mockBanco.pendentes.push({
          caminho: r.caminho,
          patch,
          aceitar: () => {
            mockAplicar(r.caminho, patch);
            resolver();
          },
          recusar: rejeitar,
        });
      });
    }
    mockAplicar(r.caminho, patch);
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
let faturas: typeof Faturas;
let historico: typeof Hist;
let tvdeStore: typeof TvdeStore;
let cfgStore: typeof CfgStore;
let lancamentos: typeof Lanc;
let toast: jest.Mock;
let erros: jest.Mock;

/** A conta TVDE de teste: a semana 16 sem lançamento (receita 191,20) e a 17 registada («recA»). */
const CONTA = () => contaTvdeLancamento({});
const VALOR_16 = 19120;

const contaNoServidor = (uid = "A"): Arvore => ({
  users: {
    [uid]: {
      fin_v5: {
        tvde: {
          cfg: structuredClone(CONTA().cfg),
          semanas: structuredClone(CONTA().semanas),
          lancamentos: structuredClone(CONTA().lancamentos),
        },
        receitas: {
          recA: { descricao: "TVDE — Semana 17", valor: 5000, data: "2026-07-01", fonte: "TVDE" },
        },
      },
    },
  },
});

/** Reabre a app (os módulos são novos, o disco é o mesmo) e põe a conta nas stores, como o eco do
 *  servidor faria. */
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  registar = require("./registarTvde");
  faturas = require("./registarFaturas");
  historico = require("@partilhado/stores/historicoStore");
  tvdeStore = require("@partilhado/stores/tvdeStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  toast = require("@partilhado/stores/toastStore").mostrarToast;
  erros = require("@partilhado/services/erroService").registrarErro;
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
  tvdeStore.useTvdeStore.setState({ dados: CONTA(), carregado: true, erro: false });
  cfgStore.useCfgStore.setState({ cfg: cfgContaTvdeLancamento(), carregado: true, erro: false });
  lancamentos.useReceitasStore.setState({ itens: [], carregado: true, erro: false });
  outbox.iniciarReenvio(banco.sessao);
}

const assentar = () => new Promise((r) => setTimeout(r, 0));
const noServidor = (caminho: string, uid = "A"): unknown =>
  `users/${uid}/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as unknown[];
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;

beforeAll(() =>
  // Só o relógio é falso (o dia de hoje é 15/07/2026).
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
  banco.pendentes = [];
  banco.rede = true;
  banco.travado = false;
  banco.sessao = "A";
  banco.ids = 0;
  reabrir();
  faturas.limiteDaResposta.ms = 15_000;
});

const registarA = () => registar.registarReceitaSemana("A", 16, VALOR_16);
const desfazerA = () => registar.desfazerReceitaSemana("A", 17, "recA");
/** Deixa o servidor calado mas ligado, e põe um registo qualquer na caixa. */
async function pendurarUmRegisto() {
  banco.travado = true;
  outbox.iniciarReenvio("A");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const servicoLanc = require("@partilhado/services/lancamentosService");
  void servicoLanc.criarDespesa("A", {
    descricao: "Café",
    valor: 250,
    data: "2026-07-15",
    categoria: "Outros",
  });
  await assentar();
  expect(outbox.contarPendentes("A")).toBe(1);
}

describe("sem rede, registar e desfazer recusam: caixa a 0, servidor igual, nenhum ponto novo", () => {
  const PEDIDOS = [
    ["registar a receita", () => registarA()],
    ["desfazer o lançamento", () => desfazerA()],
  ] as const;

  it.each(PEDIDOS)(
    "%s: a frase de sem rede, tal e qual, e sem erro em erros_app",
    async (_n, pedir) => {
      banco.rede = false;
      outbox.iniciarReenvio("A");
      const antes = pontos();
      const r = await pedir();
      expect(r).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
      expect(outbox.contarPendentes("A")).toBe(0);
      expect(filaDoDisco()).toHaveLength(0);
      expect(banco.chamadas).toHaveLength(0);
      expect(pontos()).toBe(antes);
      expect(noServidor("receitas/NOVO1")).toBeUndefined();
      expect(noServidor("tvde/lancamentos")).toEqual({ "17": "recA" });
      expect(noServidor("receitas/recA")).toBeDefined();
      expect(erros).not.toHaveBeenCalled();
    },
    15000,
  );

  it.each(PEDIDOS)(
    "%s: com a fila por enviar diz que há registos por enviar",
    async (_n, pedir) => {
      await pendurarUmRegisto();
      const antes = pontos();
      const r = await pedir();
      expect(r).toEqual({ estado: "recusado", erro: outbox.MSG_FILA_PENDENTE });
      // Nada de novo na caixa nem no servidor: só o registo que já lá estava.
      expect(outbox.contarPendentes("A")).toBe(1);
      expect(banco.chamadas).toHaveLength(1);
      expect(pontos()).toBe(antes);
      expect(erros).not.toHaveBeenCalled();
    },
    15000,
  );

  it("recusado sem rede, não deixa nada para reenviar quando a rede volta", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    await registarA();
    await desfazerA();
    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(noServidor("tvde/lancamentos")).toEqual({ "17": "recA" });
  }, 15000);
});

describe("a conta mudou entretanto: recusa sem gravar", () => {
  it("a semana mudou (o valor já não é o que a pessoa viu)", async () => {
    const dados = tvdeStore.useTvdeStore.getState().dados;
    tvdeStore.useTvdeStore.setState({
      dados: {
        ...dados,
        semanas: { ...dados.semanas, "16": { ...dados.semanas["16"], fat: 50000 } },
      },
    });
    const antes = pontos();
    const r = await registarA();
    expect(r).toEqual({ estado: "recusado", erro: registar.MSG_SEMANA_MUDOU });
    expect(banco.chamadas).toHaveLength(0);
    expect(pontos()).toBe(antes);
  });

  it("outro aparelho já registou a semana: recusa e não lança duas vezes", async () => {
    const dados = tvdeStore.useTvdeStore.getState().dados;
    tvdeStore.useTvdeStore.setState({
      dados: { ...dados, lancamentos: { ...dados.lancamentos, "16": "recX" } },
    });
    const r = await registarA();
    expect(r).toEqual({ estado: "recusado", erro: "Semana já registada nas finanças." });
    expect(banco.chamadas).toHaveLength(0);
  });

  it("o lançamento mudou (a marca já não é a que a pessoa viu)", async () => {
    const dados = tvdeStore.useTvdeStore.getState().dados;
    tvdeStore.useTvdeStore.setState({
      dados: { ...dados, lancamentos: { ...dados.lancamentos, "17": "recB" } },
    });
    const antes = pontos();
    const r = await desfazerA();
    expect(r).toEqual({ estado: "recusado", erro: registar.MSG_LANCAMENTO_MUDOU });
    expect(banco.chamadas).toHaveLength(0);
    expect(pontos()).toBe(antes);
    // A marca nova e a receita do outro aparelho ficam intactas.
    expect(noServidor("receitas/recA")).toBeDefined();
  });

  it("o TVDE por carregar ou com erro: falta sincronizar", async () => {
    tvdeStore.useTvdeStore.setState({ carregado: false });
    expect(await registarA()).toEqual({ estado: "recusado", erro: faturas.MSG_SEM_SINCRONIZAR });
    tvdeStore.useTvdeStore.setState({ carregado: true, erro: true });
    expect(await desfazerA()).toEqual({ estado: "recusado", erro: faturas.MSG_SEM_SINCRONIZAR });
    expect(banco.chamadas).toHaveLength(0);
  });
});

describe("com rede: UMA escrita direta, UM ponto de desfazer, a receita e a marca juntas", () => {
  it("registar: a receita nova e a marca chegam no mesmo envio, nada na caixa", async () => {
    const antes = pontos();
    const r = await registarA();
    expect(r).toEqual({ estado: "feito" });
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.chamadas[0].caminho).toBe("users/A/fin_v5");
    expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual([
      "receitas/NOVO1",
      "tvde/lancamentos/16",
    ]);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(filaDoDisco()).toHaveLength(0);
    expect(pontos()).toBe(antes + 1);
    expect(noServidor("tvde/lancamentos/16")).toBe("NOVO1");
    expect(noServidor("receitas/NOVO1")).toEqual({
      conta: "conta-azul",
      data: "2026-07-15",
      descricao: "TVDE — Semana 16 (15/06 – 21/06)",
      fonte: "TVDE",
      valor: VALOR_16,
    });
    expect(toast).toHaveBeenCalledWith("Receita registada nas finanças");
  });

  it("desfazer: a receita e a marca saem no mesmo envio", async () => {
    const antes = pontos();
    const r = await desfazerA();
    expect(r).toEqual({ estado: "feito" });
    expect(banco.chamadas).toHaveLength(1);
    expect(pontos()).toBe(antes + 1);
    expect(noServidor("receitas/recA")).toBeUndefined();
    expect(noServidor("tvde/lancamentos/17")).toBeUndefined();
    expect(toast).toHaveBeenCalledWith("↩ Lançamento desfeito");
  });

  it("desfazer com a receita já apagada do servidor apaga a marca na mesma", async () => {
    delete (noServidorRaiz().receitas as Arvore).recA;
    const r = await desfazerA();
    expect(r).toEqual({ estado: "feito" });
    expect(noServidor("tvde/lancamentos/17")).toBeUndefined();
  });
});

function noServidorRaiz(uid = "A") {
  return ((banco.servidor.users as Arvore)[uid] as Arvore).fin_v5 as Arvore;
}

describe("sem resposta em 15 s", () => {
  beforeEach(() => {
    faturas.limiteDaResposta.ms = 30;
    banco.travado = true;
  });

  it("fica ocupado: outro pedido recusa até a resposta chegar; a resposta tardia aceite diz o sucesso e liberta", async () => {
    const r = await registarA();
    expect(r.estado).toBe("semResposta");
    if (r.estado !== "semResposta") return;
    expect(banco.pendentes).toHaveLength(1);
    // Outro pedido (desfazer) enquanto a resposta não chega: recusa e não escreve.
    expect(await desfazerA()).toEqual({ estado: "recusado", erro: registar.MSG_RECEITA_EM_CURSO });
    expect(banco.chamadas).toHaveLength(1);
    // A resposta chega tarde e foi aceite.
    banco.pendentes[0].aceitar();
    expect(await r.fim).toBe(true);
    expect(toast).toHaveBeenCalledWith("Receita registada nas finanças");
    expect(noServidor("tvde/lancamentos/16")).toBe("NOVO1");
    // Libertou: aceita outro pedido.
    banco.travado = false;
    expect(await desfazerA()).toEqual({ estado: "feito" });
  });

  it("a resposta tardia recusada diz a frase, vai para erros_app e liberta", async () => {
    const r = await registarA();
    expect(r.estado).toBe("semResposta");
    if (r.estado !== "semResposta") return;
    banco.pendentes[0].recusar(new Error("Dados inválidos."));
    expect(await r.fim).toBe(false);
    expect(toast).toHaveBeenCalledWith("Dados inválidos.");
    expect(erros).toHaveBeenCalledTimes(1);
    expect(noServidor("tvde/lancamentos/16")).toBeUndefined();
    banco.travado = false;
    expect(await registarA()).toEqual({ estado: "feito" });
  });
});

describe("um só ponto de desfazer por operação", () => {
  it("registar +1, desfazer +1; recusar +0", async () => {
    const p0 = pontos();
    expect((await registarA()).estado).toBe("feito");
    expect(pontos()).toBe(p0 + 1);
    expect((await desfazerA()).estado).toBe("feito");
    expect(pontos()).toBe(p0 + 2);
    // O eco do servidor: a marca já não existe, por isso desfazer outra vez recusa.
    const dados = tvdeStore.useTvdeStore.getState().dados;
    tvdeStore.useTvdeStore.setState({ dados: { ...dados, lancamentos: {} } });
    expect((await desfazerA()).estado).toBe("recusado");
    expect(pontos()).toBe(p0 + 2);
  });
});

describe("a conta A e a conta B não se misturam", () => {
  it("a fila por enviar da A não bloqueia nem leva o pedido da B; a B escreve só no seu caminho", async () => {
    await pendurarUmRegisto();
    expect(filaDoDisco("A")).toHaveLength(1);

    // Entra a conta B, com rede e o servidor a responder: o pacote da A não segue.
    banco.travado = false;
    banco.sessao = "B";
    banco.servidor = { ...banco.servidor, ...contaNoServidor("B") };
    banco.chamadas = [];
    banco.ids = 0;
    reabrir();
    const r = await registar.registarReceitaSemana("B", 16, VALOR_16);
    expect(r).toEqual({ estado: "feito" });
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.chamadas[0].caminho).toBe("users/B/fin_v5");
    expect(noServidor("tvde/lancamentos/16", "B")).toBe("NOVO1");
    // A conta A fica como estava, com o seu pacote ainda por enviar.
    expect(noServidor("tvde/lancamentos/16", "A")).toBeUndefined();
    expect(outbox.contarPendentes("B")).toBe(0);
    expect(filaDoDisco("A")).toHaveLength(1);
  }, 15000);
});
