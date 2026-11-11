// Editar e apagar sem rede, de ponta a ponta (P4b): o serviço de lançamentos verdadeiro, a caixa de
// saída verdadeira sobre um «disco» que sobrevive a fechar a app (reimportar os módulos) e só o
// banco simulado. Prova que o pedido fica guardado no telemóvel, chega UMA vez ao reabrir com
// rede, e que apagar não é desfeito por um reenvio.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Servico from "@partilhado/services/lancamentosService";
import type * as Registar from "./registarLancamento";
import type { EntradaParcelada } from "@partilhado/utils/cartoes-e-parcelas/montarParcelada";
import type {
  EntradaCarga,
  EntradaDespesaVeiculo,
} from "@partilhado/utils/tvde-e-veiculo/montarVeiculo";
import type { DespesaCorrente } from "@partilhado/types";
import { montarTrocaDeLado } from "@partilhado/utils/lancamentos/trocaDeLado";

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

const mockBanco = {
  servidor: {} as Record<string, unknown>,
  chamadas: [] as { caminho: string; patch: Record<string, unknown> }[],
  rede: true,
};
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "NOVO" }),
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push({ caminho: r.caminho, patch });
    // Sem rede o RTDB deixa a promessa pendente; com rede aplica e confirma.
    if (!mockBanco.rede) return new Promise<void>(() => {});
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) delete mockBanco.servidor[`${r.caminho}/${k}`];
      else mockBanco.servidor[`${r.caminho}/${k}`] = v;
    }
    return Promise.resolve();
  },
  onValue: () => () => {},
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));

const banco = mockBanco;
let outbox: typeof Outbox;
let servico: typeof Servico;
let registar: typeof Registar;
function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  servico = require("@partilhado/services/lancamentosService");
  registar = require("./registarLancamento");
  /* eslint-enable @typescript-eslint/no-require-imports */
}
const assentar = () => new Promise((r) => setTimeout(r, 0));
const CAMINHO = "users/A/fin_v5/despesasCorrentes/k1";
const registo = {
  id: "k1",
  descricao: "Café",
  valor: 1250,
  data: "2026-07-10",
  categoria: "Outros",
};

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = { [CAMINHO]: { ...registo, id: undefined } };
  banco.chamadas = [];
  banco.rede = true;
  reabrir();
});

describe("editar e apagar sem rede", () => {
  it("editar: fica na caixa; fechar a app e reabrir com rede grava o registo inteiro, uma vez", async () => {
    banco.rede = false;
    void servico.atualizarDespesa("A", { ...registo, valor: 999, nota: "Ref. julho" });
    await assentar();
    expect(JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A")!)).toHaveLength(1);
    expect(banco.servidor[CAMINHO]).toMatchObject({ valor: 1250 });

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    expect(outbox.contarPendentes("A")).toBe(1);
    await outbox.reenviarPendentes("A");
    expect(banco.servidor[CAMINHO]).toEqual({
      descricao: "Café",
      valor: 999,
      data: "2026-07-10",
      categoria: "Outros",
      nota: "Ref. julho",
    });
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);

    // Reabrir outra vez não reenvia o que o servidor já confirmou.
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
  });

  it("apagar: fica na caixa; reabrir com rede apaga uma vez e um segundo reenvio não ressuscita", async () => {
    banco.rede = false;
    void servico.removerDespesa("A", "k1");
    await assentar();
    expect(banco.servidor[CAMINHO]).toBeDefined();

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.servidor[CAMINHO]).toBeUndefined();
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.chamadas[0].patch).toEqual({ "despesasCorrentes/k1": null });

    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(banco.servidor[CAMINHO]).toBeUndefined();
  });

  it("editar e depois apagar sem rede: no reenvio o registo acaba apagado, pela ordem de entrada", async () => {
    banco.rede = false;
    void servico.atualizarDespesa("A", { ...registo, valor: 999 });
    void servico.removerDespesa("A", "k1");
    await assentar();

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas.map((c) => c.patch["despesasCorrentes/k1"] === null)).toEqual([
      false,
      true,
    ]);
    expect(banco.servidor[CAMINHO]).toBeUndefined();
  });

  it("apagar e depois criar outro registo sem rede: o novo não é tocado pelo apagar", async () => {
    banco.rede = false;
    void servico.removerDespesa("A", "k1");
    void servico.criarDespesa("A", {
      descricao: "Pão",
      valor: 100,
      data: "2026-07-11",
      categoria: "Outros",
    });
    await assentar();

    banco.rede = true;
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.servidor[CAMINHO]).toBeUndefined();
    expect(banco.servidor["users/A/fin_v5/despesasCorrentes/NOVO"]).toMatchObject({
      descricao: "Pão",
    });
  });

  describe("trocar o lado (despesa para receita) num só pacote", () => {
    const despesaGuardada: DespesaCorrente = { ...registo, nota: "n" };
    const paraReceita = {
      tipo: "receita" as const,
      descricao: "Café",
      valor: 1250,
      data: "2026-07-10",
      etiqueta: "Outros",
      conta: "",
      opcoes: ["Outros"],
      contasCartoes: [],
    };
    /** Como a nativa faz: o id nasce antes de gravar, o pacote sai pela caixa. */
    function trocar() {
      const id = servico.novoIdDeLancamento("A", "receitas");
      const r = montarTrocaDeLado(despesaGuardada, paraReceita, id, [despesaGuardada]);
      if (!r.ok) throw new Error(r.erro);
      return servico.gravarTrocaDeLado("A", r.patch);
    }

    it("sem rede fica UM pacote na caixa com as duas operações; nada a meio no servidor", async () => {
      banco.rede = false;
      void trocar();
      await assentar();
      const fila = JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A")!);
      expect(fila).toHaveLength(1);
      expect(Object.keys(fila[0].patch).sort()).toEqual(["despesasCorrentes/k1", "receitas/NOVO"]);
      // O servidor ainda tem a despesa e não tem a receita: nem criada nem apagada pela metade.
      expect(banco.servidor[CAMINHO]).toBeDefined();
      expect(banco.servidor["users/A/fin_v5/receitas/NOVO"]).toBeUndefined();
    });

    it("fechar a app e reabrir com rede grava tudo numa só chamada, e só uma vez", async () => {
      banco.rede = false;
      void trocar();
      await assentar();

      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      expect(Object.keys(banco.chamadas[0].patch).sort()).toEqual([
        "despesasCorrentes/k1",
        "receitas/NOVO",
      ]);
      expect(banco.servidor[CAMINHO]).toBeUndefined();
      expect(banco.servidor["users/A/fin_v5/receitas/NOVO"]).toEqual({
        descricao: "Café",
        valor: 1250,
        data: "2026-07-10",
        fonte: "Outros",
        nota: "n",
      });
      expect(outbox.contarPendentes("A")).toBe(0);

      banco.chamadas = [];
      reabrir();
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(0);
    });
  });
});

// A compra parcelada (P4e) pelo caminho verdadeiro da nativa: `registarParcelada`, o limite de
// espera, o serviço e a caixa de saída. A parcela é UM valor em `parcelas/{id}` (o total e o número
// de parcelas, nunca uma lista de prestações): ou chega inteira ou não chega.
describe("compra parcelada sem rede", () => {
  const CAMINHO_PARCELA = "users/A/fin_v5/parcelas/NOVO";
  const entrada: EntradaParcelada = {
    descricao: "Telemóvel",
    valor: 5599,
    data: "2026-07-15",
    etiqueta: "Lazer",
    conta: "Nubank",
    opcoes: ["Lazer", "Outros"],
    contasCartoes: ["Nubank"],
    numParcelas: 3,
    modo: "total",
    diaVencimento: "",
    debitoDireto: true,
    intermediador: "",
  };
  const parcelaEsperada = {
    descricao: "Telemóvel",
    total: 5599,
    numParcelas: 3,
    primeiroMes: "2026-07",
    categoria: "Lazer",
    cartao: "Nubank",
    autoDebit: true,
    pagoPorMes: {},
  };

  it("com rede chega inteira numa só chamada, com o id feito no telemóvel", async () => {
    const avisos: string[] = [];
    const r = await registar.registarParcelada("A", entrada, (m) => avisos.push(m));
    expect(r).toEqual({ estado: "pedido" });
    expect(avisos).toEqual(["Parcela criada em 3x"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(Object.keys(banco.chamadas[0].patch)).toEqual(["parcelas/NOVO"]);
    expect(banco.servidor[CAMINHO_PARCELA]).toEqual(parcelaEsperada);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("sem rede: um pacote na caixa, nada a meio; fechar a app e reabrir com rede grava uma só vez", async () => {
    banco.rede = false;
    const avisos: string[] = [];
    // Passado o limite de espera a folha fecha: o pedido já está guardado no telemóvel.
    await registar.registarParcelada("A", entrada, (m) => avisos.push(m));
    // Um só aviso (o texto «Guardado no telemóvel» depende do estado da ligação, que aqui não existe).
    expect(avisos).toHaveLength(1);
    const fila = JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A")!);
    expect(fila).toHaveLength(1);
    expect(Object.keys(fila[0].patch)).toEqual(["parcelas/NOVO"]);
    expect(banco.servidor[CAMINHO_PARCELA]).toBeUndefined();

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    expect(outbox.contarPendentes("A")).toBe(1);
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(banco.servidor[CAMINHO_PARCELA]).toEqual(parcelaEsperada);
    expect(outbox.contarPendentes("A")).toBe(0);

    // Reabrir outra vez não reenvia o que o servidor já confirmou: não duplica.
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(Object.keys(banco.servidor).filter((k) => k.includes("/parcelas/"))).toHaveLength(1);
  }, 15000);

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    const r = await registar.registarParcelada("A", { ...entrada, numParcelas: 1 });
    expect(r).toEqual({
      estado: "invalido",
      erro: "Escolha em quantas parcelas — pelo menos 2.",
    });
    expect(mockDisco("finapp-outbox").get("finapp_outbox_A")).toBeUndefined();
    expect(banco.chamadas).toHaveLength(0);
  });
});

// O abastecimento e a despesa do veículo (P4f) pelo caminho verdadeiro da nativa: `registarCarga` e
// `registarDespesaVeiculo`, o limite de espera, o serviço e a caixa de saída. Cada um é UM valor na
// árvore do veículo e não cria nenhum lançamento financeiro ao lado: ou chega inteiro ou não chega.
describe("veículo sem rede", () => {
  const CAMINHO_CARGA = "users/A/fin_v5/veiculo/cargas/NOVO";
  const CAMINHO_DESPESA = "users/A/fin_v5/veiculo/despesas/NOVO";
  const carga: EntradaCarga = {
    dimensao: "eletrico",
    modo: "total",
    valor: 1250,
    quantidade: "25",
    data: "2026-07-15",
    local: "Ionity",
    conta: "Nubank",
    contasCartoes: ["Nubank"],
    frota: false,
  };
  const despesa: EntradaDespesaVeiculo = {
    descricao: "Revisão",
    valor: 12000,
    data: "2026-07-15",
    conta: "Nubank",
    contasCartoes: ["Nubank"],
  };
  const cargaEsperada = {
    data: "2026-07-15",
    kwh: 25,
    precoKwh: 50,
    custo: 1250,
    local: "Ionity",
    contaCartao: "Nubank",
  };
  const despesaEsperada = {
    data: "2026-07-15",
    valor: 12000,
    categoria: "Veículo",
    descricao: "Revisão",
    contaCartao: "Nubank",
  };

  it("com rede chega inteiro numa só chamada, sem lançamento financeiro ao lado", async () => {
    const avisos: string[] = [];
    expect(await registar.registarCarga("A", carga, (m) => avisos.push(m))).toEqual({
      estado: "pedido",
    });
    expect(await registar.registarDespesaVeiculo("A", despesa, (m) => avisos.push(m))).toEqual({
      estado: "pedido",
    });
    expect(avisos).toEqual(["Abastecimento registado", "Despesa do veículo registada"]);
    expect(banco.chamadas).toHaveLength(2);
    expect(Object.keys(banco.chamadas[0].patch)).toEqual(["veiculo/cargas/NOVO"]);
    expect(Object.keys(banco.chamadas[1].patch)).toEqual(["veiculo/despesas/NOVO"]);
    expect(banco.servidor[CAMINHO_CARGA]).toEqual(cargaEsperada);
    expect(banco.servidor[CAMINHO_DESPESA]).toEqual(despesaEsperada);
    // Nada fora da árvore do veículo.
    expect(
      Object.keys(banco.servidor).filter((k) => !k.includes("/veiculo/") && k !== CAMINHO),
    ).toEqual([]);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it.each([
    ["abastecimento", CAMINHO_CARGA, "veiculo/cargas/NOVO", cargaEsperada],
    ["despesa do veículo", CAMINHO_DESPESA, "veiculo/despesas/NOVO", despesaEsperada],
  ] as const)(
    "%s sem rede: um pacote na caixa, nada a meio; fechar a app e reabrir com rede grava uma só vez",
    async (_nome, caminho, chave, esperado) => {
      banco.rede = false;
      const avisos: string[] = [];
      // Passado o limite de espera a folha fecha: o pedido já está guardado no telemóvel.
      if (chave.includes("cargas")) {
        await registar.registarCarga("A", carga, (m) => avisos.push(m));
      } else {
        await registar.registarDespesaVeiculo("A", despesa, (m) => avisos.push(m));
      }
      expect(avisos).toHaveLength(1);
      const fila = JSON.parse(mockDisco("finapp-outbox").get("finapp_outbox_A")!);
      expect(fila).toHaveLength(1);
      expect(Object.keys(fila[0].patch)).toEqual([chave]);
      expect(banco.servidor[caminho]).toBeUndefined();

      banco.rede = true;
      banco.chamadas = [];
      reabrir();
      expect(outbox.contarPendentes("A")).toBe(1);
      await outbox.reenviarPendentes("A");
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(1);
      expect(banco.servidor[caminho]).toEqual(esperado);
      expect(outbox.contarPendentes("A")).toBe(0);

      // Reabrir outra vez não reenvia o que o servidor já confirmou: não duplica.
      banco.chamadas = [];
      reabrir();
      await outbox.reenviarPendentes("A");
      expect(banco.chamadas).toHaveLength(0);
      expect(Object.keys(banco.servidor).filter((k) => k.includes("/veiculo/"))).toHaveLength(1);
    },
    15000,
  );

  it("uma entrada inválida não grava nada nem entra na caixa", async () => {
    banco.rede = false;
    expect(await registar.registarCarga("A", { ...carga, quantidade: "0" })).toEqual({
      estado: "invalido",
      erro: "kWh inválido.",
    });
    expect(await registar.registarDespesaVeiculo("A", { ...despesa, valor: 0 })).toEqual({
      estado: "invalido",
      erro: "Valor inválido — use por exemplo 12,50.",
    });
    expect(mockDisco("finapp-outbox").get("finapp_outbox_A")).toBeUndefined();
    expect(banco.chamadas).toHaveLength(0);
  });
});
