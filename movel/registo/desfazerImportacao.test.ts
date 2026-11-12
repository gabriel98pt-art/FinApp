// «Desfazer importação» de ponta a ponta (P6d): `confirmarImportacaoNativa`, `desfazerImportacaoNativa`,
// a caixa de saída, o `historicoStore` e o rascunho (`importacaoStore`) verdadeiros sobre um «disco»
// que sobrevive a fechar a app; só o banco é simulado, com o eco LOCAL do SDK (uma escrita aplica-se
// logo à cópia local, mesmo sem rede, e desfaz-se se o servidor a recusar). Prova que:
//  - já chegou: o desfazer é UM passo e a conta volta ao que era, byte a byte; o selo sai e as linhas
//    voltam a ser editáveis;
//  - ainda à espera na fila: o desfazer entra na fila depois da importação e o resultado final é
//    nada;
//  - recusada (quarentena): sem desfazer;
//  - a conta mudou depois da importação (outro aparelho): recusa e não grava;
//  - as chaves de `diferencaDeEstados` coincidem com as do pacote, também ao apagar uma fixa;
//  - se o servidor recusa o desfazer, o rascunho fica como estava (senão importar outra vez duplicava);
//  - com pagamentos de fatura não se desfaz por aqui.
import type * as ConfirmarMod from "./confirmarImportacao";
import type * as DesfazerMod from "./desfazerImportacao";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Impo from "@partilhado/stores/importacaoStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as Outbox from "@partilhado/services/outbox";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Servico from "@partilhado/services/historicoService";
import {
  CASOS_ESCRITA,
  cfgImportacao,
  contaDeImportacao,
} from "@partilhado/testes/casosImportacaoEscrita";
import {
  aplicarEscritas,
  type ContaImportacao,
  type Escrita,
} from "@partilhado/testes/aplicarPacoteImportacao";
import { diferencaDeEstados } from "@partilhado/utils/dados/diferencaEstados";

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
  /** A cópia local da conta (o eco do SDK), em escritas aplicadas a `contaDeImportacao()`. */
  local: [] as Escrita[],
  chamadas: [] as { patch: Record<string, unknown> }[],
  rede: true,
  sessao: "A",
  /** Recusa o `update` com este código do SDK (por omissão aceita). */
  recusa: null as string | null,
  /** Chamado a cada escrita (já aplicada ao eco local) e a cada reversão. */
  aoMudarLocal: (() => {}) as () => void,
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
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: `ID_${++mockBanco.pedidos}` }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ patch });
    // O SDK aplica logo à cópia local, com ou sem rede...
    const antes = mockBanco.local.length;
    mockBanco.local.push(...Object.entries(patch));
    mockBanco.aoMudarLocal();
    // ...e se o servidor recusar, repõe-a.
    if (mockBanco.recusa !== null) {
      mockBanco.local.length = antes;
      mockBanco.aoMudarLocal();
      return Promise.reject(Object.assign(new Error(mockBanco.recusa), { code: mockBanco.recusa }));
    }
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
let desfazer: typeof DesfazerMod;
let impo: typeof Impo;
let lancamentos: typeof Lanc;
let veiculoStore: typeof VeiculoStore;
let cfgStore: typeof CfgStore;
let historico: typeof Hist;
let servico: typeof Servico;

const CASO = CASOS_ESCRITA[1]; // categoria vazia: uma despesa e uma receita, conta escolhida
const CASO_FIXA = CASOS_ESCRITA.find((c) => c.nome === "fixa num mês")!;
const CASO_APAGAR = CASOS_ESCRITA.find((c) => c.nome === "apagar uma despesa")!;
const CASO_MISTO = CASOS_ESCRITA.find((c) => c.nome.startsWith("lançamentos, carga"))!;

/** A conta local (o eco do SDK) é a de partida mais as escritas feitas até agora. */
const contaLocal = (): ContaImportacao => aplicarEscritas(contaDeImportacao(), banco.local);

/** Põe nas stores a conta local, como o ouvinte do SDK faria. */
function eco() {
  const c = contaLocal();
  cfgStore.useCfgStore.setState({ cfg: cfgImportacao(), carregado: true, erro: false });
  lancamentos.useReceitasStore.setState({ itens: c.receitas, carregado: true, erro: false });
  lancamentos.useDespesasStore.setState({ itens: c.despesas, carregado: true, erro: false });
  lancamentos.useDespesasFixasStore.setState({ itens: c.fixas, carregado: true, erro: false });
  lancamentos.useTransferenciasStore.setState({
    itens: c.transferencias,
    carregado: true,
    erro: false,
  });
  veiculoStore.useVeiculoStore.setState({
    dados: { cargas: c.cargas, despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
}

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  confirmar = require("./confirmarImportacao");
  desfazer = require("./desfazerImportacao");
  impo = require("@partilhado/stores/importacaoStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  historico = require("@partilhado/stores/historicoStore");
  servico = require("@partilhado/services/historicoService");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  banco.aoMudarLocal = eco;
  eco();
}
const assentar = () => new Promise((r) => setTimeout(r, 0));

const contaNoServidor = (): Arvore => {
  const c = contaDeImportacao();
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
          receitas: sem(c.receitas),
          despesasCorrentes: sem(c.despesas),
          despesasFixas: sem(c.fixas),
          transferencias: sem(c.transferencias),
          veiculo: { cargas: sem(c.cargas) },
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
/** Chaves por ordem alfabética, em profundidade: a ordem em que o RTDB devolve os filhos não conta. */
const ordenar = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(ordenar)
    : v !== null && typeof v === "object"
      ? Object.fromEntries(
          Object.entries(v)
            .sort(([a], [b]) => (a < b ? -1 : 1))
            .map(([k, x]) => [k, ordenar(x)]),
        )
      : v;
const noEstadoInicial = () => expect(ordenar(banco.servidor)).toEqual(ordenar(contaNoServidor()));

function prepararRascunho(c = CASO) {
  impo.useImportacaoStore.getState().resetar();
  impo.useImportacaoStore.getState().setLinhas(c.linhas);
}
const passoDeDesfazer = () => historico.useHistoricoStore.getState().desfazer();

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = contaNoServidor();
  banco.local = [];
  banco.chamadas = [];
  banco.rede = true;
  banco.sessao = "A";
  banco.recusa = null;
  banco.ligacao = null;
  banco.pedidos = 0;
  reabrir();
});

describe("a importação já chegou", () => {
  it("um só passo devolve a conta ao que era e liberta o rascunho", async () => {
    prepararRascunho();
    await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    expect(rascunho().importadoEm).not.toBeNull();
    expect(historico.useHistoricoStore.getState().pilha.pilha).toHaveLength(1);
    expect(JSON.stringify(banco.servidor)).not.toBe(JSON.stringify(contaNoServidor()));

    const r = await desfazer.desfazerImportacaoNativa("A", passoDeDesfazer, false);
    expect(r).toEqual({ estado: "feito" });
    noEstadoInicial();
    // O selo e o «importado» saíram juntos; as linhas continuam e voltam a ser editáveis.
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(rascunho().caminhosDaConfirmacao).toBeNull();
    expect(rascunho().snapshotTirado).toBe(false);
    expect(rascunho().importadoEm).toBeNull();
    expect(rascunho().indiceAoImportar).toBeNull();
    expect(rascunho().linhas).toEqual(CASO.linhas);
    // Importar outra vez gera ids novos (o pacote anterior já foi desfeito).
    expect(banco.chamadas).toHaveLength(2);
  });

  it("apagar uma despesa existente: o desfazer devolve-a", async () => {
    prepararRascunho(CASO_APAGAR);
    await confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, [
      CASO_APAGAR.linhas[0].duplicata.correspondencia!,
    ]);
    expect(await desfazer.desfazerImportacaoNativa("A", passoDeDesfazer, false)).toEqual({
      estado: "feito",
    });
    noEstadoInicial();
  });

  it("uma despesa fixa desmarcada: as chaves do desfazer coincidem com as do pacote", async () => {
    prepararRascunho(CASO_FIXA);
    const apagar = [CASO_FIXA.linhas[0].duplicata.correspondencia!];
    await confirmar.confirmarImportacaoNativa("A", CASO_FIXA.linhas, apagar);
    // A diferença entre a conta de agora e o ponto de desfazer é exatamente o pacote.
    const snapshot = historico.useHistoricoStore.getState().pilha.pilha[0];
    const chaves = Object.keys(
      diferencaDeEstados(JSON.parse(servico.capturarEstadoAtual()), JSON.parse(snapshot)),
    ).sort();
    expect(chaves).toEqual([...rascunho().caminhosDaConfirmacao!].sort());
    expect(chaves).toContain("despesasFixas/fx1/pagoPorMes/2026-07");
    // E desfaz: a fixa volta a estar paga e o espelho volta.
    expect(await desfazer.desfazerImportacaoNativa("A", passoDeDesfazer, false)).toEqual({
      estado: "feito",
    });
    noEstadoInicial();
  });

  it("carga e transferência também voltam", async () => {
    prepararRascunho(CASO_MISTO);
    await confirmar.confirmarImportacaoNativa("A", CASO_MISTO.linhas, []);
    expect(await desfazer.desfazerImportacaoNativa("A", passoDeDesfazer, false)).toEqual({
      estado: "feito",
    });
    noEstadoInicial();
  });
});

describe("a importação ainda está à espera na fila", () => {
  it("o desfazer entra na fila depois dela e, com rede, o resultado final é nada", async () => {
    banco.rede = false;
    prepararRascunho();
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => false });
    const r1 = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    expect(r1.estado).toBe("pedido");
    expect(confirmar.importacaoJaEnviada("A", rascunho().idsDaConfirmacao!)).toBe("espera");
    expect(filaDoDisco()).toHaveLength(1);

    const r = await desfazer.desfazerImportacaoNativa("A", passoDeDesfazer, false);
    expect(r).toEqual({ estado: "feito" });
    // Duas entradas, pela ordem: a importação e o desfazer.
    const fila = filaDoDisco();
    expect(fila).toHaveLength(2);
    expect(Object.keys(fila[0].patch)).toEqual(Object.keys(CASO.pacote));
    expect(Object.keys(fila[1].patch).sort()).toEqual(Object.keys(CASO.pacote).sort());
    expect(Object.values(fila[1].patch).every((v) => v === null)).toBe(true);
    expect(rascunho().idsDaConfirmacao).toBeNull();
    noEstadoInicial(); // o servidor ainda não viu nada

    // A app fecha e reabre com rede: as duas seguem pela ordem e o servidor fica como estava.
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await assentar();
    expect(banco.chamadas).toHaveLength(2);
    noEstadoInicial();
    expect(outbox.contarPendentes("A")).toBe(0);
  }, 15000);
});

describe("o que recusa o desfazer", () => {
  it("recusada pelo servidor (na quarentena): sem desfazer e o selo fica", async () => {
    banco.recusa = "toobig";
    prepararRascunho();
    const r = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    expect(r.estado).toBe("recusado");
    expect(confirmar.importacaoJaEnviada("A", rascunho().idsDaConfirmacao!)).toBe("recusada");
    banco.recusa = null;
    const passo = jest.fn(passoDeDesfazer);
    const d = await desfazer.desfazerImportacaoNativa("A", passo, false);
    expect(d).toEqual({ estado: "recusado", erro: confirmar.MSG_ENVIO_RECUSADO });
    expect(passo).not.toHaveBeenCalled();
    expect(rascunho().idsDaConfirmacao).not.toBeNull();
  });

  it("a conta mudou depois da importação (outro aparelho): recusa sem gravar", async () => {
    prepararRascunho();
    await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    banco.chamadas = [];
    // Outro aparelho mudou o valor de uma despesa que não é desta importação.
    lancamentos.useDespesasStore.setState({
      itens: lancamentos.useDespesasStore
        .getState()
        .itens.map((d) => (d.id === "dX1" ? { ...d, valor: 9999 } : d)),
    });
    const passo = jest.fn(passoDeDesfazer);
    const d = await desfazer.desfazerImportacaoNativa("A", passo, false);
    expect(d).toEqual({
      estado: "recusado",
      erro: "A conta mudou depois da importação. Desfaça à mão.",
    });
    expect(passo).not.toHaveBeenCalled();
    expect(banco.chamadas).toHaveLength(0);
    expect(rascunho().idsDaConfirmacao).not.toBeNull();
    expect(rascunho().importadoEm).not.toBeNull();
  });

  it("outra alteração a seguir na app (a importação já não é o último passo): recusa", async () => {
    prepararRascunho();
    await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    historico.snapshotHistorico(); // uma ação qualquer empilhou outro ponto
    const passo = jest.fn(passoDeDesfazer);
    const d = await desfazer.desfazerImportacaoNativa("A", passo, false);
    expect(d.estado).toBe("recusado");
    expect(passo).not.toHaveBeenCalled();
    expect(rascunho().idsDaConfirmacao).not.toBeNull();
  });

  it("depois de fechar a app já não há ponto de desfazer", async () => {
    prepararRascunho();
    await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    reabrir();
    const passo = jest.fn(passoDeDesfazer);
    const d = await desfazer.desfazerImportacaoNativa("A", passo, false);
    expect(d.estado).toBe("recusado");
    expect(passo).not.toHaveBeenCalled();
  });

  it("o servidor recusa o desfazer: a conta volta, mas o rascunho fica como estava (selado e importado)", async () => {
    prepararRascunho();
    await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    banco.recusa = "permission_denied";
    const d = await desfazer.desfazerImportacaoNativa("A", passoDeDesfazer, false);
    expect(d).toEqual({ estado: "recusado", erro: "Não foi possível desfazer." });
    expect(rascunho().idsDaConfirmacao).not.toBeNull();
    expect(rascunho().importadoEm).not.toBeNull();
  });

  it("com pagamentos de fatura: diz onde se desfaz e não desfaz nada", async () => {
    prepararRascunho();
    await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    const passo = jest.fn(passoDeDesfazer);
    const d = await desfazer.desfazerImportacaoNativa("A", passo, true);
    expect(d).toEqual({
      estado: "recusado",
      erro: "Esta importação tem pagamentos de fatura: para desfazer, apague-os em Cartões.",
    });
    expect(passo).not.toHaveBeenCalled();
    expect(rascunho().idsDaConfirmacao).not.toBeNull();
  });
});
