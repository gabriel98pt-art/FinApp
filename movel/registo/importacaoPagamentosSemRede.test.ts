// A importação COM PAGAMENTOS DE FATURA sem rede e com falhas, de ponta a ponta (P6d), no modelo de
// `faturasSemRede.test.ts`: `confirmarImportacaoNativa`, a caixa de saída, o `historicoStore` e o
// rascunho verdadeiros sobre um «disco» que sobrevive a fechar a app; só o banco é simulado. Prova que:
//  - sem rede recusa (a frase tal e qual), caixa a 0, servidor igual, sem selo e sem ponto de desfazer;
//  - com envios por enviar recusa (a frase da fila pendente);
//  - a lista de pagamentos que mudou entretanto recusa sem gravar;
//  - com rede é UMA escrita direta (nunca pela caixa) e o servidor nunca vê metade;
//  - sem resposta em 15 s o resultado é «semResposta», o rascunho fica selado até haver resposta e
//    depois marca-se (aceite) ou tira-se o selo (recusada);
//  - a recusa do servidor deixa o servidor como estava e tira o selo;
//  - as contas A e B não se misturam.
import type * as ConfirmarMod from "./confirmarImportacao";
import type * as Faturas from "./registarFaturas";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Impo from "@partilhado/stores/importacaoStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as Outbox from "@partilhado/services/outbox";
import type * as ParcelasStore from "@partilhado/stores/parcelasStore";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Contas from "../sessao/contaAtiva";
import {
  CASOS_PAGAMENTOS,
  cfgPagamentos,
  contaDePagamentos,
  linhaPagamento,
  type CasoPagamentos,
} from "@partilhado/testes/casosImportacaoPagamentos";
import { CASOS_ESCRITA } from "@partilhado/testes/casosImportacaoEscrita";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import type { VistaDeFatura } from "@partilhado/utils/importacao/confirmacaoImportacao";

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
  /** O servidor liga mas não responde: a promessa fica pendente até `soltar`. */
  travado: false,
  /** Termina a escrita pendente: aceite (aplica ao servidor) ou recusada. */
  soltar: null as null | { aceitar: () => void; recusar: () => void },
  sessao: "A",
  /** Recusa o `update` com este código do SDK (por omissão aceita). */
  recusa: null as string | null,
  ligacao: null as ((snap: { val: () => boolean }) => void) | null,
  pedidos: 0,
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
function mockAplicar(raiz: string, patch: Record<string, unknown>) {
  for (const [k, v] of Object.entries(patch)) {
    const partes = `${raiz}/${k}`.split("/");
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
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: `ID_${++mockBanco.pedidos}` }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ patch });
    if (mockBanco.recusa !== null) {
      return Promise.reject(Object.assign(new Error(mockBanco.recusa), { code: mockBanco.recusa }));
    }
    // Sem rede o RTDB deixa a promessa pendente; com rede aplica e confirma.
    if (!mockBanco.rede) return new Promise<void>(() => {});
    if (mockBanco.travado) {
      return new Promise<void>((ok, nao) => {
        mockBanco.soltar = {
          aceitar: () => {
            mockAplicar(r.caminho, patch);
            ok();
          },
          recusar: () => nao(Object.assign(new Error("UNAVAILABLE"), { code: "unavailable" })),
        };
      });
    }
    mockAplicar(r.caminho, patch);
    return Promise.resolve();
  },
  onValue: (_r: unknown, cb: (snap: { val: () => boolean }) => void) => {
    mockBanco.ligacao = cb;
    return () => {};
  },
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));

const banco = mockBanco;
let outbox: typeof Outbox;
let confirmar: typeof ConfirmarMod;
let faturas: typeof Faturas;
let impo: typeof Impo;
let lancamentos: typeof Lanc;
let parcelasStore: typeof ParcelasStore;
let veiculoStore: typeof VeiculoStore;
let cfgStore: typeof CfgStore;
let historico: typeof Hist;
let contas: typeof Contas;

const CASO = CASOS_PAGAMENTOS[0]; // pagamento parcial
const CASO_DOIS = CASOS_PAGAMENTOS.find((c) => c.nome === "dois parciais da mesma fatura")!;
const MSG_FILA_PENDENTE = "Ainda há registos por enviar. Tente de novo daqui a pouco.";
const MSG_SEM_RESPOSTA_IMPORTACAO =
  "Sem resposta do servidor. Confira em Cartões antes de importar outra vez.";

const lista = <T>(itens: T[]) => ({ itens, carregado: true, erro: false });

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  confirmar = require("./confirmarImportacao");
  faturas = require("./registarFaturas");
  impo = require("@partilhado/stores/importacaoStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  parcelasStore = require("@partilhado/stores/parcelasStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  historico = require("@partilhado/stores/historicoStore");
  contas = require("../sessao/contaAtiva");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
  eco();
}

/** O eco local: as stores têm a conta de pagamentos como o servidor a tem. */
function eco(faturasPagas?: unknown) {
  const c = contaDePagamentos();
  cfgStore.useCfgStore.setState({
    cfg: { ...cfgPagamentos(), faturasPagas: (faturasPagas ?? c.faturasPagas) as never },
    carregado: true,
    erro: false,
  });
  lancamentos.useReceitasStore.setState(lista(c.receitas));
  lancamentos.useDespesasStore.setState(lista(c.despesas));
  lancamentos.useDespesasFixasStore.setState(lista(c.fixas));
  lancamentos.useTransferenciasStore.setState(lista(c.transferencias));
  parcelasStore.useParcelasStore.setState(lista(c.parcelas ?? []));
  veiculoStore.useVeiculoStore.setState({
    dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => {
  const c = contaDePagamentos();
  const sem = <T extends { id: string }>(l: T[]) =>
    Object.fromEntries(
      l.map((x) => {
        const resto: Partial<T> = structuredClone(x);
        delete resto.id;
        return [x.id, resto];
      }),
    );
  return {
    users: {
      A: {
        fin_v5: {
          despesasCorrentes: sem(c.despesas),
          parcelas: sem(c.parcelas ?? []),
        },
      },
    },
  };
};
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as {
    patch: Record<string, unknown>;
  }[];
const rascunho = () => impo.useImportacaoStore.getState();
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;
const noServidor = (caminho: string, uid = "A"): unknown =>
  `users/${uid}/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);

/** As faturas como a folha de confirmação as mostrava (devido e pagamentos de agora). */
function vistas(c: CasoPagamentos): VistaDeFatura[] {
  // Carregado só aqui: importa a caixa de saída, que precisa do «disco» simulado já criado.
  /* eslint-disable-next-line @typescript-eslint/no-require-imports */
  const { vistasDasFaturas } = require("@partilhado/utils/importacao/confirmacaoImportacao");
  const conta = contaDePagamentos();
  return vistasDasFaturas(c.linhas, {
    faturasPagas: conta.faturasPagas as never,
    diaFechamentoFatura: cfgPagamentos().diaFechamentoFatura,
    parcelas: conta.parcelas ?? [],
    dados: {
      despesasFixas: [],
      despesasFixasVeiculo: [],
      despesasCorrentes: conta.despesas,
      parcelas: conta.parcelas ?? [],
      transferencias: [],
    },
  });
}

function prepararRascunho(c: CasoPagamentos = CASO) {
  impo.useImportacaoStore.getState().resetar();
  impo.useImportacaoStore.getState().setLinhas(c.linhas);
}
const importar = (c: CasoPagamentos = CASO, avisar?: (m: string) => void) =>
  confirmar.confirmarImportacaoNativa("A", c.linhas, [], avisar, vistas(c));

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = contaNoServidor();
  banco.chamadas = [];
  banco.rede = true;
  banco.travado = false;
  banco.soltar = null;
  banco.sessao = "A";
  banco.recusa = null;
  banco.ligacao = null;
  banco.pedidos = 0;
  reabrir();
  faturas.limiteDaResposta.ms = faturas.LIMITE_RESPOSTA_MS;
});

describe("sem rede a importação com pagamentos recusa e não deixa rasto", () => {
  it("a frase de sem rede, caixa a 0, servidor igual, sem selo e sem ponto de desfazer", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => false });
    const antes = JSON.stringify(banco.servidor);
    const pontosAntes = pontos();
    prepararRascunho();
    const r = await importar();
    expect(r).toEqual({ estado: "invalido", erro: MSG_SEM_REDE });
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(filaDoDisco()).toHaveLength(0);
    expect(banco.chamadas).toHaveLength(0);
    expect(JSON.stringify(banco.servidor)).toBe(antes);
    expect(pontos()).toBe(pontosAntes);
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(rascunho().importadoEm).toBeNull();
    expect(banco.pedidos).toBe(0);
  }, 15000);

  it("com envios por enviar: a frase da fila pendente, e a fila fica como estava", async () => {
    // Há ligação mas o servidor não confirma: um registo normal fica na caixa.
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    banco.travado = true;
    const normal = CASOS_ESCRITA[1];
    impo.useImportacaoStore.getState().setLinhas(normal.linhas);
    void confirmar.confirmarImportacaoNativa("A", normal.linhas, []);
    await assentar();
    expect(outbox.contarPendentes("A")).toBe(1);
    const pontosAntes = pontos();
    const chamadasAntes = banco.chamadas.length;
    // Agora uma importação com pagamentos.
    impo.useImportacaoStore.getState().resetar();
    prepararRascunho();
    const r = await importar();
    expect(r).toEqual({ estado: "invalido", erro: MSG_FILA_PENDENTE });
    expect(outbox.contarPendentes("A")).toBe(1);
    expect(banco.chamadas).toHaveLength(chamadasAntes);
    expect(pontos()).toBe(pontosAntes);
    expect(rascunho().idsDaConfirmacao).toBeNull();
  }, 15000);
});

describe("a lista que a folha mostrava já não é a da conta", () => {
  it("lista de pagamentos mudou entretanto: recusa sem gravar, sem selo e sem ponto", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    prepararRascunho();
    const vistasAntes = vistas(CASO);
    // Outro aparelho pagou 10,00 desta fatura e a conta já o sabe.
    eco({
      "Visa A": {
        "2026-08": {
          pagamentos: [{ id: "outro", data: "2026-08-01", valor: 1000, de: "Conta D" }],
        },
      },
    });
    const pontosAntes = pontos();
    const r = await confirmar.confirmarImportacaoNativa(
      "A",
      CASO.linhas,
      [],
      undefined,
      vistasAntes,
    );
    expect(r).toEqual({ estado: "invalido", erro: faturas.MSG_FATURA_MUDOU });
    expect(banco.chamadas).toHaveLength(0);
    expect(pontos()).toBe(pontosAntes);
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(banco.pedidos).toBe(0);
  });
});

describe("com rede é UMA escrita direta, nunca pela caixa", () => {
  it("os dois pagamentos da mesma fatura chegam num só envio e a lista fica com os dois", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    prepararRascunho(CASO_DOIS);
    const pontosAntes = pontos();
    const avisos: string[] = [];
    const r = await importar(CASO_DOIS, (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido", total: 2 });
    expect(avisos).toEqual(["2 lançamento(s) importado(s)"]);
    // UM envio, com o pacote do caso, nada na caixa.
    expect(banco.chamadas).toHaveLength(1);
    expect(JSON.stringify(banco.chamadas[0].patch)).toBe(JSON.stringify(CASO_DOIS.pacote));
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(pontos()).toBe(pontosAntes + 1);
    // O servidor tem a lista com os dois pagamentos (a web perde o primeiro).
    expect(
      (
        noServidor("cfg/faturasPagas/Visa A/2026-08") as { pagamentos: { id: string }[] }
      ).pagamentos.map((p) => p.id),
    ).toEqual(["ID_1", "ID_3"]);
    expect(rascunho().importadoEm).not.toBeNull();
    expect(rascunho().caminhosDaConfirmacao).toEqual(Object.keys(CASO_DOIS.pacote));
  });

  it("repetir o «Importar» de um rascunho selado com pagamentos nunca reenvia", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    prepararRascunho();
    await importar();
    banco.chamadas = [];
    impo.useImportacaoStore.setState({ importadoEm: null });
    const r = await importar();
    expect(r).toEqual({ estado: "invalido", erro: confirmar.MSG_ENVIO_INCERTO });
    expect(banco.chamadas).toHaveLength(0);
  });
});

describe("a resposta do servidor", () => {
  it("o servidor recusa: nada fica no servidor, o selo sai e nada se marca", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    banco.recusa = "permission_denied";
    const antes = JSON.stringify(banco.servidor);
    prepararRascunho();
    const r = await importar();
    expect(r.estado).toBe("invalido");
    expect(JSON.stringify(banco.servidor)).toBe(antes);
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(rascunho().importadoEm).toBeNull();
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("sem resposta em 15 s: «semResposta», selado, e aceite tarde fica importado (o servidor nunca vê metade)", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    banco.travado = true;
    faturas.limiteDaResposta.ms = 30;
    const antes = JSON.stringify(banco.servidor);
    prepararRascunho(CASO_DOIS);
    const r = await importar(CASO_DOIS);
    expect(r.estado).toBe("semResposta");
    if (r.estado !== "semResposta") return;
    expect(r.erro).toBe(MSG_SEM_RESPOSTA_IMPORTACAO);
    // Enquanto não há resposta: o servidor intacto, o rascunho selado, nada marcado.
    expect(JSON.stringify(banco.servidor)).toBe(antes);
    expect(rascunho().idsDaConfirmacao).not.toBeNull();
    expect(rascunho().importadoEm).toBeNull();
    // A resposta chega (aceite): tudo entrou de uma vez e a importação marca-se.
    banco.soltar?.aceitar();
    expect(await r.fim).toBe(true);
    expect(rascunho().importadoEm).not.toBeNull();
    expect(
      Object.keys(noServidor("despesasCorrentes") as Arvore).filter((k) => k.startsWith("ID_")),
    ).toEqual(["ID_1", "ID_2", "ID_3", "ID_4"]);
  });

  it("sem resposta e depois recusada: nada entrou e o selo sai", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    banco.travado = true;
    faturas.limiteDaResposta.ms = 30;
    const antes = JSON.stringify(banco.servidor);
    prepararRascunho();
    const r = await importar();
    expect(r.estado).toBe("semResposta");
    if (r.estado !== "semResposta") return;
    banco.soltar?.recusar();
    expect(await r.fim).toBe(false);
    expect(JSON.stringify(banco.servidor)).toBe(antes);
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(rascunho().importadoEm).toBeNull();
  });
});

describe("as contas A e B não se misturam", () => {
  it("a B não vê a fila da A, não envia o pacote da A e importa com a sua conta", async () => {
    // A tem um registo normal por enviar (sem rede).
    banco.rede = false;
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => false });
    contas.prepararConta("A");
    const normal = CASOS_ESCRITA[1];
    impo.useImportacaoStore.getState().setLinhas(normal.linhas);
    await confirmar.confirmarImportacaoNativa("A", normal.linhas, []);
    expect(filaDoDisco("A")).toHaveLength(1);

    // A sai e entra a B, com rede.
    contas.esquecerConta();
    expect(rascunho().idsDaConfirmacao).toBeNull();
    banco.rede = true;
    banco.sessao = "B";
    banco.chamadas = [];
    banco.pedidos = 0; // o `push` simulado conta desde 1 para a conta B
    reabrir();
    contas.prepararConta("B");
    eco(); // a conta da B chega do servidor
    outbox.iniciarReenvio("B");
    banco.ligacao?.({ val: () => true });
    prepararRascunho();
    // A fila da A não trava a B, e a B só envia o pacote dela.
    const r = await confirmar.confirmarImportacaoNativa(
      "B",
      CASO.linhas,
      [],
      undefined,
      vistas(CASO),
    );
    expect(r).toEqual({ estado: "pedido", total: 1 });
    expect(banco.chamadas).toHaveLength(1);
    expect(JSON.stringify(banco.chamadas[0].patch)).toBe(JSON.stringify(CASO.pacote));
    expect(filaDoDisco("A")).toHaveLength(1);
    expect(noServidor("cfg/faturasPagas/Visa A/2026-08", "A")).toBeUndefined();
  }, 15000);
});

describe("os pagamentos não se importam sem as faturas vistas", () => {
  it("sem as faturas que a folha mostrava (ou de outra fatura) recusa", async () => {
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    prepararRascunho();
    const r1 = await confirmar.confirmarImportacaoNativa(
      "A",
      CASO.linhas,
      [],
      undefined,
      undefined,
    );
    expect(r1).toEqual({ estado: "invalido", erro: faturas.MSG_FATURA_MUDOU });
    const outra = vistas(CASO).map((v) => ({ ...v, cartao: "Mastercard B" }));
    const r2 = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, [], undefined, outra);
    expect(r2).toEqual({ estado: "invalido", erro: faturas.MSG_FATURA_MUDOU });
    expect(banco.chamadas).toHaveLength(0);
    expect(linhaPagamento(0, 1)).toBeTruthy();
  });
});
