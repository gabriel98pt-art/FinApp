// A escrita das faturas SEM REDE de ponta a ponta (P5d): os serviços de faturas e de configuração, o
// `historicoStore` e a caixa de saída verdadeiros sobre um «disco» que sobrevive a fechar a app
// (reimportar os módulos); só o banco é simulado, como uma árvore. Prova que:
//  - pagar, apagar um pagamento e reabrir SEM REDE recusam com a frase de sem rede (ou de fila
//    pendente), não entram na caixa, não chegam ao servidor e não deixam ponto de desfazer novo;
//  - a lista que mudou entretanto recusa sem gravar;
//  - o valor manual e o saldo são UM pacote na caixa, enviado uma só vez depois de fechar e abrir;
//  - desfazer um pagamento sem rede recusa e não entra na caixa; com rede escreve direto;
//  - a conta A e a conta B não se misturam.
import type * as Outbox from "@partilhado/services/outbox";
import type * as Faturas from "./registarFaturas";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as ServicoLanc from "@partilhado/services/lancamentosService";
import type * as ParcelasStore from "@partilhado/stores/parcelasStore";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import { contaDoCaso, type AjusteDeConta } from "@partilhado/testes/casosFaturas";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { pagamentosDaFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { calcularFatura, montarDadosFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";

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
let faturas: typeof Faturas;
let historico: typeof Hist;
let cfgStore: typeof CfgStore;
let lancamentos: typeof Lanc;
let parcelasStore: typeof ParcelasStore;
let veiculoStore: typeof VeiculoStore;
let servicoLanc: typeof ServicoLanc;
let toast: jest.Mock;

const lista = <T>(itens: T[]) => ({ itens, carregado: true, erro: false });

/** Reabre a app (os módulos são novos, o disco é o mesmo) e põe a conta de teste nas stores, como
 *  o eco do servidor faria. */
function reabrir(ajuste?: AjusteDeConta) {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  faturas = require("./registarFaturas");
  historico = require("@partilhado/stores/historicoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  parcelasStore = require("@partilhado/stores/parcelasStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  servicoLanc = require("@partilhado/services/lancamentosService");
  toast = require("@partilhado/stores/toastStore").mostrarToast;
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar(banco.sessao);
  eco(ajuste);
}

/** O eco local do RTDB: as stores têm a conta como o servidor a tem. */
function eco(ajuste?: AjusteDeConta) {
  const c = contaDoCaso(ajuste);
  cfgStore.useCfgStore.setState({ cfg: c.cfg, carregado: true, erro: false });
  lancamentos.useDespesasStore.setState(lista(c.despesas));
  lancamentos.useDespesasFixasStore.setState(lista(c.despesasFixas));
  lancamentos.useReceitasStore.setState(lista(c.receitas));
  lancamentos.useTransferenciasStore.setState(lista(c.transferencias));
  parcelasStore.useParcelasStore.setState(lista(c.parcelas));
  veiculoStore.useVeiculoStore.setState({ dados: c.veiculo, carregado: true, erro: false });
}

const assentar = () => new Promise((r) => setTimeout(r, 0));
const noServidor = (caminho: string): unknown =>
  `users/A/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as {
    patch: Record<string, unknown>;
  }[];
const pontos = () => historico.useHistoricoStore.getState().pilha.pilha.length;

/** A fatura como a folha a mostra (Visa A, julho de 2026: 525,00 por pagar). */
function vistaDe(
  cartao: string,
  mes: string,
  ajuste?: AjusteDeConta,
): import("./registarFaturas").FaturaVista {
  const c = contaDoCaso(ajuste);
  const dados = montarDadosFatura({
    despesas: c.despesas,
    despesasFixas: c.despesasFixas,
    transferencias: c.transferencias,
    parcelas: c.parcelas,
    veiculo: c.veiculo,
    receitas: c.receitas,
  });
  const f = calcularFatura(cartao, mes, dados, c.cfg);
  return {
    cartao,
    mes,
    devido: f.devido,
    pagamentos: pagamentosDaFatura(c.cfg.faturasPagas?.[cartao]?.[mes]),
  };
}

// Amex C julho já tem dois pagamentos (5000 e 3000 de 8000): serve para apagar e reabrir.
const PAGAMENTO_C = { id: "pgC2", data: "2026-07-12", valor: 3000, de: "Conta D" };

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = {};
  banco.chamadas = [];
  banco.rede = true;
  banco.travado = false;
  banco.sessao = "A";
  reabrir();
});

describe("pagar, apagar e reabrir sem rede: recusam, não entram na caixa e não deixam ponto de desfazer", () => {
  const PEDIDOS = [
    {
      nome: "pagar",
      pedir: () =>
        faturas.pagarFaturaNativa("A", {
          vista: vistaDe("Visa A", "2026-07"),
          valor: 52500,
          de: "Conta D",
          data: "2026-07-15",
        }),
    },
    {
      nome: "apagar um pagamento",
      pedir: () => faturas.removerPagamento("A", vistaDe("Amex C", "2026-07"), PAGAMENTO_C),
    },
    { nome: "reabrir", pedir: () => faturas.reabrir("A", vistaDe("Amex C", "2026-07")) },
  ];

  it.each(PEDIDOS.map((p) => [p.nome, p] as const))(
    "%s: a frase de sem rede, caixa a 0, nada no servidor, nenhum ponto novo",
    async (_nome, p) => {
      banco.rede = false;
      outbox.iniciarReenvio("A");
      const antes = pontos();
      const r = await p.pedir();
      expect(r).toEqual({ estado: "recusado", erro: MSG_SEM_REDE });
      expect(outbox.contarPendentes("A")).toBe(0);
      expect(filaDoDisco()).toHaveLength(0);
      expect(banco.chamadas).toHaveLength(0);
      expect(pontos()).toBe(antes);
      expect(noServidor("cfg")).toBeUndefined();
    },
  );

  it.each(PEDIDOS.map((p) => [p.nome, p] as const))(
    "%s: com envios por enviar diz que há registos por enviar",
    async (_nome, p) => {
      // Há ligação mas o servidor não confirma: um registo fica na caixa.
      banco.travado = true;
      outbox.iniciarReenvio("A");
      // O servidor não confirma, por isso o pedido não termina: fica na caixa.
      void servicoLanc.criarDespesa("A", {
        descricao: "Café",
        valor: 250,
        data: "2026-07-15",
        categoria: "Outros",
      });
      await assentar();
      expect(outbox.contarPendentes("A")).toBe(1);
      const antes = pontos();
      const r = await p.pedir();
      expect(r).toEqual({ estado: "recusado", erro: outbox.MSG_FILA_PENDENTE });
      // Nada de novo na caixa nem no servidor: só o registo que já lá estava.
      expect(outbox.contarPendentes("A")).toBe(1);
      expect(banco.chamadas).toHaveLength(1);
      expect(pontos()).toBe(antes);
    },
    15000,
  );

  it("a lista de pagamentos mudou entretanto: recusa sem gravar, sem ponto e sem caixa", async () => {
    outbox.iniciarReenvio("A");
    const vista = vistaDe("Visa A", "2026-07");
    // Outro aparelho pagou 50,00 e a conta já o sabe; a pessoa ainda via a fatura sem pagamentos.
    eco({
      faturasPagas: [
        {
          cartao: "Visa A",
          mes: "2026-07",
          entrada: {
            pagamentos: [{ id: "outro", data: "2026-07-15", valor: 5000, de: "Conta D" }],
          },
        },
      ],
    });
    const antes = pontos();
    const r = await faturas.pagarFaturaNativa("A", {
      vista,
      valor: 52500,
      de: "Conta D",
      data: "2026-07-15",
    });
    expect(r).toEqual({ estado: "recusado", erro: faturas.MSG_FATURA_MUDOU });
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(pontos()).toBe(antes);
  });

  it("com rede, pagar escreve direto: UM envio, nada na caixa, um ponto de desfazer", async () => {
    outbox.iniciarReenvio("A");
    const antes = pontos();
    const r = await faturas.pagarFaturaNativa("A", {
      vista: vistaDe("Visa A", "2026-07"),
      valor: 52500,
      de: "Conta D",
      data: "2026-07-15",
    });
    expect(r).toEqual({ estado: "feito" });
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(pontos()).toBe(antes + 1);
    expect(noServidor("cfg/faturasPagas/Visa A/2026-07")).toEqual({
      pagamentos: [{ id: "NOVO", data: "2026-07-15", valor: 52500, de: "Conta D" }],
    });
  });
});

describe("o valor manual e o saldo vão pela caixa: um pacote, enviado uma só vez", () => {
  it("valor manual sem rede: guardado, nada a meio; fechar e reabrir com rede envia uma só vez", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    const r = await faturas.definirValorManual("A", "Visa A", "2026-07", 50000);
    expect(r).toEqual({ estado: "feito" });
    expect(outbox.contarPendentes("A")).toBe(1);
    expect(filaDoDisco()[0].patch).toEqual({ "cfg/faturaManual/Visa A/2026-07": 50000 });
    expect(noServidor("cfg/faturaManual")).toBeUndefined();

    // A app fecha e reabre com rede.
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/faturaManual/Visa A/2026-07")).toBe(50000);
    expect(outbox.contarPendentes("A")).toBe(0);

    // Reabrir outra vez não envia nada de novo.
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
  });

  it("repor o automático sem rede é um pacote que apaga a chave", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    await faturas.definirValorManual("A", "Mastercard B", "2026-07", null);
    expect(filaDoDisco()[0].patch).toEqual({ "cfg/faturaManual/Mastercard B/2026-07": null });
  });

  it("saldo sem rede: um pacote com o ponto de partida, enviado uma só vez", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    // Conta D: saldo de hoje 4.629,99 com ponto de partida 1.000,00; para ter 5.000,00 parte de 1.370,01.
    const r = await faturas.ajustarSaldo(
      "A",
      { id: "Conta D", saldoAtual: 462999, despesasMes: 7, receitasMes: 2 },
      100000,
      500000,
    );
    expect(r).toEqual({ estado: "feito" });
    expect(filaDoDisco()).toHaveLength(1);
    expect(filaDoDisco()[0].patch).toEqual({ "cfg/saldosIniciais/Conta D": 137001 });

    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/saldosIniciais/Conta D")).toBe(137001);
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
  });

  it("um saldo vazio ou um valor manual inválido nem chegam a gravar", async () => {
    outbox.iniciarReenvio("A");
    expect(
      await faturas.ajustarSaldo(
        "A",
        { id: "Conta D", saldoAtual: 1, despesasMes: 0, receitasMes: 0 },
        0,
        null,
      ),
    ).toEqual({ estado: "recusado", erro: "Informe o saldo da conta." });
    expect(await faturas.definirValorManual("A", "Visa A", "2026-07", -5)).toEqual({
      estado: "recusado",
      erro: "Valor inválido.",
    });
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});

describe("desfazer um pagamento de fatura", () => {
  const h = () => historico.useHistoricoStore.getState();
  /** Paga e deixa as stores com o eco do pagamento (a lista de pagamentos já existe). */
  async function pagarComEco() {
    outbox.iniciarReenvio("A");
    const r = await faturas.pagarFaturaNativa("A", {
      vista: vistaDe("Mastercard B", "2026-08"),
      valor: 9000,
      de: "Conta D",
      data: "2026-07-15",
    });
    expect(r).toEqual({ estado: "feito" });
    eco({
      faturasPagas: [
        {
          cartao: "Mastercard B",
          mes: "2026-08",
          entrada: { pagamentos: [{ id: "NOVO", data: "2026-07-15", valor: 9000, de: "Conta D" }] },
        },
      ],
    });
    banco.chamadas = [];
  }

  it("sem rede: recusa, não entra na caixa e não escreve nada", async () => {
    await pagarComEco();
    banco.rede = false;
    reabrirLigacao();
    await h().desfazer();
    expect(toast).toHaveBeenCalledWith("Não foi possível desfazer.");
    expect(outbox.contarPendentes("A")).toBe(0);
    expect(banco.chamadas).toHaveLength(0);
  });

  it("com rede: escreve direto, num só envio, sem passar pela caixa", async () => {
    await pagarComEco();
    const pelaCaixa = jest.spyOn(outbox, "gravarPatch");
    await h().desfazer();
    expect(pelaCaixa).not.toHaveBeenCalled();
    expect(banco.chamadas).toHaveLength(1);
    expect(
      Object.keys(banco.chamadas[0].patch).every((k) => k.startsWith("cfg/faturasPagas")),
    ).toBe(true);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  /** A ligação caiu depois de pagar: o `ligado` do módulo passa a falso. */
  function reabrirLigacao() {
    outbox.iniciarReenvio("A");
  }
});

describe("a conta A e a conta B não se misturam", () => {
  it("o valor manual guardado na A não é enviado nem visto pela B; ao voltar a A, segue uma só vez", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    await faturas.definirValorManual("A", "Visa A", "2026-07", 50000);
    expect(filaDoDisco("A")).toHaveLength(1);

    // Entra a conta B, com rede: nada da A segue.
    banco.rede = true;
    banco.sessao = "B";
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("B")).toBe(0);
    expect(noServidor("cfg/faturaManual")).toBeUndefined();

    // A volta: o pacote segue.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(noServidor("cfg/faturaManual/Visa A/2026-07")).toBe(50000);
    expect(outbox.contarPendentes("A")).toBe(0);
  });

  it("um pagamento da conta B vai para o caminho da B, e a A não vê nada", async () => {
    banco.sessao = "B";
    reabrir();
    outbox.iniciarReenvio("B");
    const r = await faturas.pagarFaturaNativa("B", {
      vista: vistaDe("Visa A", "2026-07"),
      valor: 52500,
      de: "Conta D",
      data: "2026-07-15",
    });
    expect(r).toEqual({ estado: "feito" });
    expect(
      ((banco.servidor.users as Arvore).B as Arvore | undefined) !== undefined &&
        (banco.servidor.users as Arvore).A === undefined,
    ).toBe(true);
    expect(outbox.contarPendentes("A")).toBe(0);
  });
});
