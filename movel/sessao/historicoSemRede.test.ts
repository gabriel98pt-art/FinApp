// Desfazer e refazer de ponta a ponta na nativa (P4c): serviço de lançamentos, `historicoStore`,
// `historicoService` e caixa de saída verdadeiros, sobre um «disco» que sobrevive a fechar a app;
// só o banco é simulado. O eco local do RTDB (as stores a acompanhar a gravação) faz-se à mão.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Servico from "@partilhado/services/lancamentosService";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Toast from "@partilhado/stores/toastStore";
import type * as FundosStore from "@partilhado/stores/fundosStore";
import type * as ParcelasStore from "@partilhado/stores/parcelasStore";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import type * as VeiculoServico from "@partilhado/services/veiculoService";
import type { DespesaCorrente } from "@partilhado/types";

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

/** O servidor simulado é uma árvore: um caminho com várias partes escreve (ou apaga) a folha
 *  certa, como o RTDB, e um valor objeto substitui o ramo. */
type Arvore = { [k: string]: unknown };
const mockBanco = {
  servidor: {} as Arvore,
  chamadas: [] as { patch: Record<string, unknown> }[],
  rede: true,
};
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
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
  // `.info/connected` diz o que a rede simulada diz (só `exigirRede` precisa dele).
  onValue: (r: { caminho: string }, cb: (snap: { val: () => unknown }) => void) => {
    if (r.caminho === ".info/connected") cb({ val: () => mockBanco.rede });
    return () => {};
  },
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const banco = mockBanco;
let outbox: typeof Outbox;
let servico: typeof Servico;
let historico: typeof Hist;
let lancamentos: typeof Lanc;
let fundos: typeof FundosStore;
let cfgStore: typeof CfgStore;
let toastStore: typeof Toast;
let parcelasStore: typeof ParcelasStore;
let veiculoStore: typeof VeiculoStore;
let veiculoServico: typeof VeiculoServico;
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  servico = require("@partilhado/services/lancamentosService");
  historico = require("@partilhado/stores/historicoStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  fundos = require("@partilhado/stores/fundosStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  toastStore = require("@partilhado/stores/toastStore");
  parcelasStore = require("@partilhado/stores/parcelasStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  veiculoServico = require("@partilhado/services/veiculoService");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
}
const assentar = () => new Promise((r) => setTimeout(r, 0));
const CAMINHO = "users/A/fin_v5/despesasCorrentes/NOVO";
/** O que o servidor tem neste caminho. */
const noServidor = (caminho: string): unknown =>
  caminho.split("/").reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const dados = { descricao: "Café", valor: 1250, data: "2026-07-10", categoria: "Outros" };
const registo = (extra: Partial<DespesaCorrente> = {}): DespesaCorrente => ({
  id: "NOVO",
  ...dados,
  ...extra,
});
/** O eco local do RTDB: as stores passam a ter o que acabou de se gravar. */
const eco = (itens: DespesaCorrente[]) =>
  lancamentos.useDespesasStore.setState({ itens, carregado: true });
const lista = () => lancamentos.useDespesasStore.getState().itens;

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = {};
  banco.chamadas = [];
  banco.rede = true;
  reabrir();
});

describe("desfazer e refazer pela caixa de saída", () => {
  it("criar e desfazer sem rede: ao voltar a rede o registo fica ausente, e não fica nada por enviar", async () => {
    banco.rede = false;
    void servico.criarDespesa("A", dados);
    await assentar();
    eco([registo()]);
    await historico.useHistoricoStore.getState().desfazer();
    eco([]);
    // O pacote do desfazer apaga o registo: dois pacotes, por ordem, na caixa.
    expect(outbox.contarPendentes("A")).toBe(2);
    expect(noServidor(CAMINHO)).toBeUndefined();

    // A app fecha e reabre com rede.
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas.map((c) => c.patch["despesasCorrentes/NOVO"] === null)).toEqual([
      false,
      true,
    ]);
    expect(noServidor(CAMINHO)).toBeUndefined();
    expect(outbox.contarPendentes("A")).toBe(0);

    // Reabrir outra vez não envia nada de novo.
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
  }, 20000);

  it("desfazer sem rede e refazer: o registo volta com o mesmo id e chega uma só vez no fim", async () => {
    banco.rede = false;
    void servico.criarDespesa("A", dados);
    await assentar();
    eco([registo()]);
    await historico.useHistoricoStore.getState().desfazer();
    eco([]);
    await historico.useHistoricoStore.getState().refazer();
    eco([registo()]);
    expect(outbox.contarPendentes("A")).toBe(3);

    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(noServidor(CAMINHO)).toEqual(dados);
    expect(outbox.contarPendentes("A")).toBe(0);
  }, 20000);

  it("criar, editar e apagar; desfazer cada passo em ordem e refazer cada passo, com rede", async () => {
    const h = () => historico.useHistoricoStore.getState();
    await servico.criarDespesa("A", dados);
    eco([registo()]);
    await servico.atualizarDespesa("A", registo({ valor: 999, nota: "n" }));
    eco([registo({ valor: 999, nota: "n" })]);
    await servico.removerDespesa("A", "NOVO");
    eco([]);
    expect(noServidor(CAMINHO)).toBeUndefined();

    await h().desfazer(); // volta a apagar: registo editado
    eco([registo({ valor: 999, nota: "n" })]);
    expect(noServidor(CAMINHO)).toEqual({ ...dados, valor: 999, nota: "n" });
    await h().desfazer(); // volta à criação
    eco([registo()]);
    expect(noServidor(CAMINHO)).toEqual(dados);
    await h().desfazer(); // volta a antes de criar
    eco([]);
    expect(noServidor(CAMINHO)).toBeUndefined();
    // Já não há mais nada a desfazer.
    const antes = banco.chamadas.length;
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(antes);
    expect(lista()).toEqual([]);

    await h().refazer();
    eco([registo()]);
    expect(noServidor(CAMINHO)).toEqual(dados);
    await h().refazer();
    eco([registo({ valor: 999, nota: "n" })]);
    expect(noServidor(CAMINHO)).toEqual({ ...dados, valor: 999, nota: "n" });
    await h().refazer();
    eco([]);
    expect(noServidor(CAMINHO)).toBeUndefined();
    const fim = banco.chamadas.length;
    await h().refazer();
    expect(banco.chamadas).toHaveLength(fim);

    // Depois de refazer até ao fim, desfazer volta ao passo anterior (e não fica um toque sem efeito).
    await h().desfazer();
    eco([registo({ valor: 999, nota: "n" })]);
    expect(noServidor(CAMINHO)).toEqual({ ...dados, valor: 999, nota: "n" });
  });

  it("o desfazer envia só o que mudou: não toca no que outro aparelho gravou noutros registos", async () => {
    eco([registo({ id: "OUTRO", descricao: "Outro" })]);
    await servico.criarDespesa("A", dados);
    eco([registo({ id: "OUTRO", descricao: "Outro" }), registo()]);
    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch)).toEqual(["despesasCorrentes/NOVO"]);
  });

  it("sair da conta esvazia o histórico: nada para desfazer da outra sessão", async () => {
    await servico.criarDespesa("A", dados);
    historico.useHistoricoStore.getState().parar();
    expect(historico.useHistoricoStore.getState().pilha.pilha).toEqual([]);
    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    expect(banco.chamadas).toHaveLength(0);
  });

  it("limite conhecido: desfazer uma contribuição para um fundo grava o valor de antes (absoluto)", async () => {
    fundos.useFundosStore.setState({
      itens: [{ id: "F1", nome: "Férias", alvo: 100000, atual: 10000 }],
      carregado: true,
    });
    historico.snapshotHistorico(); // o que a contribuição faz antes de gravar
    // A contribuição (aqui o eco, depois de somar 5000) e, noutro aparelho, mais 2000 por cima.
    fundos.useFundosStore.setState({
      itens: [{ id: "F1", nome: "Férias", alvo: 100000, atual: 17000 }],
    });
    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    // Vai o valor final de antes (10000), não «menos 5000»: pisa os 2000 do outro aparelho.
    expect(banco.chamadas[0].patch).toEqual({ "fundos/F1/atual": 10000 });
  });

  it("trocar o lado é UM ponto de desfazer: um desfazer devolve a despesa e tira a receita", async () => {
    const guardada = registo({ nota: "n" });
    eco([guardada]);
    const id = servico.novoIdDeLancamento("A", "receitas");
    await servico.gravarTrocaDeLado("A", {
      [`receitas/${id}`]: { descricao: "Café", valor: 1250, data: "2026-07-10", fonte: "Outros" },
      "despesasCorrentes/NOVO": null,
    });
    // O eco local do RTDB: a despesa sumiu e a receita nasceu.
    eco([]);
    lancamentos.useReceitasStore.setState({
      itens: [{ id, descricao: "Café", valor: 1250, data: "2026-07-10", fonte: "Outros" }],
      carregado: true,
    });
    expect(historico.useHistoricoStore.getState().pilha.pilha).toHaveLength(1);

    banco.chamadas = [];
    await historico.useHistoricoStore.getState().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual([
      "despesasCorrentes/NOVO",
      `receitas/${id}`,
    ]);
    expect(banco.chamadas[0].patch[`receitas/${id}`]).toBeNull();
  });
  it("compra parcelada é UM ponto de desfazer: um desfazer tira a parcela, um refazer devolve-a", async () => {
    const h = () => historico.useHistoricoStore.getState();
    const parcela = {
      descricao: "Telemóvel",
      total: 5599,
      numParcelas: 3,
      primeiroMes: "2026-07",
      categoria: "Lazer",
      cartao: "Nubank",
      autoDebit: true,
      pagoPorMes: {},
    };
    const id = await servico.criarParcela("A", parcela);
    expect(h().pilha.pilha).toHaveLength(1);
    // O eco local do RTDB: a parcela passa a existir.
    parcelasStore.useParcelasStore.setState({ itens: [{ id, ...parcela }], carregado: true });

    banco.chamadas = [];
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.chamadas[0].patch).toEqual({ "parcelas/NOVO": null });
    expect(noServidor("users/A/fin_v5/parcelas/NOVO")).toBeUndefined();
    parcelasStore.useParcelasStore.setState({ itens: [], carregado: true });

    await h().refazer();
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("users/A/fin_v5/parcelas/NOVO")).toEqual(parcela);
  });
  it("abastecimento e despesa do veículo são UM ponto de desfazer cada: desfazer tira, refazer devolve", async () => {
    const h = () => historico.useHistoricoStore.getState();
    const carga = { data: "2026-07-15", kwh: 25, precoKwh: 50, custo: 1250, local: "Ionity" };
    const id = await veiculoServico.criarCarga("A", carga);
    expect(h().pilha.pilha).toHaveLength(1);
    const dadosVeiculo = (cargas: object[]) => ({
      dados: { cargas, despesas: [], despesasFixas: [], quilometragem: [] },
      carregado: true,
      erro: false,
    });
    // O eco local do RTDB: o abastecimento passa a existir.
    veiculoStore.useVeiculoStore.setState(dadosVeiculo([{ id, ...carga }]) as never);

    banco.chamadas = [];
    await h().desfazer();
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.chamadas[0].patch).toEqual({ "veiculo/cargas/NOVO": null });
    expect(noServidor("users/A/fin_v5/veiculo/cargas/NOVO")).toBeUndefined();
    veiculoStore.useVeiculoStore.setState(dadosVeiculo([]) as never);

    await h().refazer();
    expect(banco.chamadas).toHaveLength(2);
    expect(noServidor("users/A/fin_v5/veiculo/cargas/NOVO")).toEqual(carga);
  });
});

describe("desfazer algo que toque nos pagamentos de fatura (P5d): pede rede e escreve direto", () => {
  // O estado de ANTES do pagamento é o que o desfazer repõe; o de agora tem a lista de pagamentos.
  const PAGAMENTO = { id: "dcP", data: "2026-07-10", valor: 4000, de: "Conta D" };
  const pagamentosNaConta = () => {
    const base = cfgStore.useCfgStore.getState().cfg;
    historico.snapshotHistorico(); // o ponto que o pagamento faz antes de gravar
    cfgStore.useCfgStore.setState({
      cfg: {
        ...base,
        faturasPagas: { "Visa A": { "2026-07": { pagamentos: [PAGAMENTO] } } },
      },
      carregado: true,
    });
  };
  const toast = () => toastStore.mostrarToast as jest.Mock;

  it("sem rede: recusa, não entra na caixa e não escreve nada", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    pagamentosNaConta();
    await historico.useHistoricoStore.getState().desfazer();
    expect(toast()).toHaveBeenCalledWith("Não foi possível desfazer.");
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("com rede: escreve direto, num só pacote, sem passar pela caixa", async () => {
    outbox.iniciarReenvio("A");
    const pelaCaixa = jest.spyOn(outbox, "gravarPatch");
    pagamentosNaConta();
    await historico.useHistoricoStore.getState().desfazer();
    expect(pelaCaixa).not.toHaveBeenCalled();
    expect(banco.chamadas).toHaveLength(1);
    const chaves = Object.keys(banco.chamadas[0].patch);
    expect(chaves.length).toBeGreaterThan(0);
    for (const c of chaves) expect(c.startsWith("cfg/faturasPagas")).toBe(true);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("um desfazer que não toca nas faturas continua a ir pela caixa de saída, mesmo sem rede", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    void servico.criarDespesa("A", dados);
    await assentar();
    eco([registo()]);
    await historico.useHistoricoStore.getState().desfazer();
    expect(outbox.contarPendentes("A")).toBe(2);
    expect(toast()).not.toHaveBeenCalledWith("Não foi possível desfazer.");
  });
});
