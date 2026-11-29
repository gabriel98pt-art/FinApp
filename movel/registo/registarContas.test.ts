// Criar, registar um método, renomear, apagar e acertar os dias da fatura (P9f). Só o ponto de
// escrita e a rede são simulados: os serviços de configuração da web, o limite de espera e a lógica
// pura correm a sério. As contas são FICTÍCIAS (`contaContasDeTeste.ts`), uma por migrar e uma
// migrada, e o pacote que entra na caixa compara-se com um escrito À MÃO e com o que o serviço da
// web gera sozinho para a mesma conta.
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { registrarErro } from "@partilhado/services/erroService";
import {
  adicionarCartao,
  adicionarMetodo,
  definirDiaFechamentoFatura,
  definirDiaVencimentoFatura,
  normalizarConfig,
  removerCartao,
  renomearCartao,
} from "@partilhado/services/cfgService";
import { MSG_FILA_PENDENTE } from "@partilhado/services/outbox";
import type { ConfigConta, ConfigContaBruta } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { MSG_DIA_FATURA } from "@partilhado/utils/dados/montarDefinicoes";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { aplicarPacote, cfgNoServidor, contaMigrada, contaPorMigrar } from "./contaContasDeTeste";
import {
  apagarContaOuCartao,
  criarConta,
  definirDia,
  MSG_CONTA_JA_NAO_EXISTE,
  MSG_PEDIDO_DE_CONTAS_EM_CURSO,
  MSG_SO_CREDITO_TEM_DIAS,
  registarMetodo,
  renomearConta,
} from "./registarContas";

const mockPacotes: Record<string, unknown>[] = [];
const mockRede = { erro: null as Error | null, espera: null as Promise<void> | null };
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve() };
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  exigirRede: jest.fn(async () => {
    if (mockRede.espera) await mockRede.espera;
    if (mockRede.erro) throw mockRede.erro;
  }),
  // Os caminhos de um pacote com sub-árvore (`cfg`) são relativos a ela: junta-se o prefixo.
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>, sub?: string) => {
    mockPacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
    return mockEscrita.resposta();
  }),
  estaLigado: () => true,
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: { uid: "A" } } }));
jest.mock("firebase/database", () => ({ onValue: jest.fn(), ref: jest.fn(), update: jest.fn() }));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

const UID = "A";

const carregarCfg = (cfg: ConfigConta) =>
  useCfgStore.setState({ cfg, carregado: true, erro: false });

beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockRede.erro = null;
  mockRede.espera = null;
  mockEscrita.resposta = () => Promise.resolve();
  carregarCfg(contaPorMigrar());
});

/** Nada chegou à caixa, ao ponto de desfazer, ao toast nem a `erros_app`. */
function nadaMudou() {
  expect(mockPacotes).toHaveLength(0);
  expect(mockSnapshot).not.toHaveBeenCalled();
  expect(registrarErro).not.toHaveBeenCalled();
  expect(mostrarToast).not.toHaveBeenCalled();
}

/** Nenhum valor `undefined` em lado nenhum (o RTDB recusa-os). */
function semIndefinidos(valor: unknown, caminho = "pacote"): void {
  if (valor === undefined) throw new Error(`${caminho} é undefined`);
  if (Array.isArray(valor)) valor.forEach((v, i) => semIndefinidos(v, `${caminho}[${i}]`));
  else if (valor !== null && typeof valor === "object") {
    for (const [k, v] of Object.entries(valor)) semIndefinidos(v, `${caminho}.${k}`);
  }
}

const nulos = (pacote: Record<string, unknown>) =>
  Object.entries(pacote).filter(([, v]) => v === null).length;

// ---------------------------------------------------------------------------------------------
// Os 12 casos: as 6 ações, numa conta por migrar e numa já migrada
// ---------------------------------------------------------------------------------------------

const NUBANK_CREDITO = { nome: "Nubank", metodos: { Nubank: { tipo: "credito" } } };
const CARTEIRA = { nome: "Carteira", metodos: { Carteira: { tipo: "debito" } } };
const REVOLUT = { nome: "Revolut", metodos: { Revolut: { tipo: "debito" } } };
const NULOS_DE = (id: string) => ({
  [`cfg/tipoCartao/${id}`]: null,
  [`cfg/diaVencimentoFatura/${id}`]: null,
  [`cfg/diaFechamentoFatura/${id}`]: null,
  [`cfg/saldosIniciais/${id}`]: null,
  [`cfg/faturaManual/${id}`]: null,
  [`cfg/faturasPagas/${id}`]: null,
});

interface Caso {
  nome: string;
  conta: () => ConfigConta;
  pedir: (avisar: (m: string) => void) => Promise<unknown>;
  /** O mesmo pedido pelo serviço da web, sem a nativa pelo meio. */
  servico: (cfg: ConfigConta) => Promise<unknown>;
  pacote: Record<string, unknown>;
  aviso: string;
  /** O que a conta tem de mostrar depois de o pacote chegar. */
  depois: (cfg: ConfigConta) => void;
}

const CASOS: Caso[] = [
  // --- conta por migrar: TODO pacote leva a árvore `instituicoes` inteira ---
  {
    nome: "por migrar: criar",
    conta: contaPorMigrar,
    pedir: (a) => criarConta(UID, "Revolut", "debit", a),
    servico: (cfg) => adicionarCartao(UID, cfg, "Revolut", "debit"),
    pacote: {
      "cfg/contasCartoes": ["Nubank", "Carteira", "Revolut"],
      "cfg/tipoCartao/Revolut": "debit",
      "cfg/instituicoes": { Nubank: NUBANK_CREDITO, Carteira: CARTEIRA, Revolut: REVOLUT },
    },
    aviso: "Conta de débito registada",
    depois: (cfg) => {
      expect(cfg.contasCartoes).toEqual(["Nubank", "Carteira", "Revolut"]);
      expect(nomeAtualDoMetodo(cfg, "Revolut")).toBe("Revolut");
    },
  },
  {
    nome: "por migrar: registar método",
    conta: contaPorMigrar,
    pedir: (a) => registarMetodo(UID, "Nubank", "debit", a),
    servico: (cfg) => adicionarMetodo(UID, cfg, "Nubank", "debit"),
    pacote: {
      "cfg/contasCartoes": ["Nubank", "Carteira", "Nubank · Débito"],
      "cfg/tipoCartao/Nubank · Débito": "debit",
      "cfg/instituicoes": {
        Nubank: {
          nome: "Nubank",
          metodos: { Nubank: { tipo: "credito" }, "Nubank · Débito": { tipo: "debito" } },
        },
        Carteira: CARTEIRA,
      },
    },
    aviso: "Conta de débito registada",
    depois: (cfg) => {
      expect(nomeAtualDoMetodo(cfg, "Nubank · Débito")).toBe("Nubank · Débito");
      expect(nomeAtualDoMetodo(cfg, "Nubank")).toBe("Nubank · Crédito");
      expect(cfg.contasCartoes).toContain("Carteira");
    },
  },
  {
    nome: "por migrar: renomear",
    conta: contaPorMigrar,
    pedir: (a) => renomearConta(UID, "Carteira", "Dinheiro", a),
    servico: (cfg) => renomearCartao(UID, cfg, "Carteira", "Dinheiro"),
    pacote: {
      "cfg/instituicoes": {
        Nubank: NUBANK_CREDITO,
        Carteira: { nome: "Dinheiro", metodos: { Carteira: { tipo: "debito" } } },
      },
    },
    aviso: "Agora chama-se Dinheiro",
    depois: (cfg) => {
      expect(nomeAtualDoMetodo(cfg, "Carteira")).toBe("Dinheiro");
      expect(cfg.contasCartoes).toEqual(["Nubank", "Carteira"]);
    },
  },
  {
    nome: "por migrar: apagar",
    conta: contaPorMigrar,
    pedir: (a) => apagarContaOuCartao(UID, "Carteira", a),
    servico: (cfg) => removerCartao(UID, cfg, "Carteira"),
    pacote: {
      "cfg/contasCartoes": ["Nubank"],
      ...NULOS_DE("Carteira"),
      "cfg/instituicoes": { Nubank: NUBANK_CREDITO },
    },
    aviso: "Carteira apagado",
    depois: (cfg) => {
      expect(cfg.contasCartoes).toEqual(["Nubank"]);
      expect(nomeAtualDoMetodo(cfg, "Carteira")).toBe("Carteira");
    },
  },
  {
    nome: "por migrar: dia de fecho",
    conta: contaPorMigrar,
    pedir: (a) => definirDia(UID, "Nubank", "fechamento", "5", a),
    servico: (cfg) => definirDiaFechamentoFatura(UID, cfg, "Nubank", 5),
    pacote: {
      "cfg/diaFechamentoFatura/Nubank": 5,
      "cfg/instituicoes": {
        Nubank: {
          nome: "Nubank",
          metodos: { Nubank: { tipo: "credito", diaFechamentoFatura: 5 } },
        },
        Carteira: CARTEIRA,
      },
    },
    aviso: "Dia de fechamento guardado",
    depois: (cfg) => {
      expect(cfg.diaFechamentoFatura).toEqual({ Nubank: 5 });
      expect(cfg.contasCartoes).toEqual(["Nubank", "Carteira"]);
    },
  },
  {
    nome: "por migrar: dia de vencimento",
    conta: contaPorMigrar,
    pedir: (a) => definirDia(UID, "Nubank", "vencimento", "12", a),
    servico: (cfg) => definirDiaVencimentoFatura(UID, cfg, "Nubank", 12),
    pacote: {
      "cfg/diaVencimentoFatura/Nubank": 12,
      "cfg/instituicoes": {
        Nubank: {
          nome: "Nubank",
          metodos: { Nubank: { tipo: "credito", diaVencimentoFatura: 12 } },
        },
        Carteira: CARTEIRA,
      },
    },
    aviso: "Dia de vencimento guardado",
    depois: (cfg) => {
      expect(cfg.diaVencimentoFatura).toEqual({ Nubank: 12 });
      expect(cfg.contasCartoes).toEqual(["Nubank", "Carteira"]);
    },
  },
  // --- conta migrada, com uma instituição de dois métodos: só o ramo que mudou ---
  {
    nome: "migrada: criar",
    conta: contaMigrada,
    pedir: (a) => criarConta(UID, "Revolut", "debit", a),
    servico: (cfg) => adicionarCartao(UID, cfg, "Revolut", "debit"),
    pacote: {
      "cfg/contasCartoes": ["Nubank", "Itaú", "Itaú · Crédito", "Revolut"],
      "cfg/tipoCartao/Revolut": "debit",
      "cfg/instituicoes/Revolut": REVOLUT,
    },
    aviso: "Conta de débito registada",
    depois: (cfg) => {
      expect(cfg.contasCartoes).toEqual(["Nubank", "Itaú", "Itaú · Crédito", "Revolut"]);
      expect(nomeAtualDoMetodo(cfg, "Revolut")).toBe("Revolut");
    },
  },
  {
    nome: "migrada: registar método",
    conta: contaMigrada,
    pedir: (a) => registarMetodo(UID, "Nubank", "debit", a),
    servico: (cfg) => adicionarMetodo(UID, cfg, "Nubank", "debit"),
    pacote: {
      "cfg/contasCartoes": ["Nubank", "Itaú", "Itaú · Crédito", "Nubank · Débito"],
      "cfg/tipoCartao/Nubank · Débito": "debit",
      "cfg/instituicoes/Nubank/metodos/Nubank · Débito": { tipo: "debito" },
    },
    aviso: "Conta de débito registada",
    depois: (cfg) => {
      expect(nomeAtualDoMetodo(cfg, "Nubank · Débito")).toBe("Nubank · Débito");
      expect(nomeAtualDoMetodo(cfg, "Itaú")).toBe("Itaú · Débito");
    },
  },
  {
    nome: "migrada: renomear um método de uma instituição com dois métodos",
    conta: contaMigrada,
    pedir: (a) => renomearConta(UID, "Itaú · Crédito", "Itaú Unibanco", a),
    servico: (cfg) => renomearCartao(UID, cfg, "Itaú · Crédito", "Itaú Unibanco"),
    pacote: { "cfg/instituicoes/Itaú/nome": "Itaú Unibanco" },
    aviso: "Agora chama-se Itaú Unibanco",
    depois: (cfg) => {
      // Muda o nome da instituição, por isso dos DOIS métodos.
      expect(nomeAtualDoMetodo(cfg, "Itaú · Crédito")).toBe("Itaú Unibanco · Crédito");
      expect(nomeAtualDoMetodo(cfg, "Itaú")).toBe("Itaú Unibanco · Débito");
    },
  },
  {
    nome: "migrada: apagar um método de uma instituição com dois métodos",
    conta: contaMigrada,
    pedir: (a) => apagarContaOuCartao(UID, "Itaú · Crédito", a),
    servico: (cfg) => removerCartao(UID, cfg, "Itaú · Crédito"),
    pacote: {
      "cfg/contasCartoes": ["Nubank", "Itaú"],
      ...NULOS_DE("Itaú · Crédito"),
      // Só o método sai; a instituição Itaú fica com o outro.
      "cfg/instituicoes/Itaú/metodos/Itaú · Crédito": null,
    },
    aviso: "Itaú · Crédito apagado",
    depois: (cfg) => {
      expect(cfg.contasCartoes).toEqual(["Nubank", "Itaú"]);
      expect(nomeAtualDoMetodo(cfg, "Itaú")).toBe("Itaú");
    },
  },
  {
    nome: "migrada: dia de fecho",
    conta: contaMigrada,
    pedir: (a) => definirDia(UID, "Nubank", "fechamento", "5", a),
    servico: (cfg) => definirDiaFechamentoFatura(UID, cfg, "Nubank", 5),
    pacote: {
      "cfg/diaFechamentoFatura/Nubank": 5,
      "cfg/instituicoes/Nubank/metodos/Nubank/diaFechamentoFatura": 5,
    },
    aviso: "Dia de fechamento guardado",
    depois: (cfg) => expect(cfg.diaFechamentoFatura).toEqual({ Nubank: 5 }),
  },
  {
    nome: "migrada: dia de vencimento",
    conta: contaMigrada,
    pedir: (a) => definirDia(UID, "Nubank", "vencimento", "12", a),
    servico: (cfg) => definirDiaVencimentoFatura(UID, cfg, "Nubank", 12),
    pacote: {
      "cfg/diaVencimentoFatura/Nubank": 12,
      "cfg/instituicoes/Nubank/metodos/Nubank/diaVencimentoFatura": 12,
    },
    aviso: "Dia de vencimento guardado",
    depois: (cfg) => expect(cfg.diaVencimentoFatura).toEqual({ Nubank: 12 }),
  },
];

describe.each(CASOS.map((c) => [c.nome, c] as const))("%s", (_nome, caso) => {
  it("o pacote na caixa é o escrito à mão, igual ao do serviço da web, sem undefined", async () => {
    carregarCfg(caso.conta());
    const avisar = jest.fn();
    expect(await caso.pedir(avisar)).toEqual({ estado: "pedido" });
    expect(mockPacotes).toHaveLength(1);
    expect(mockPacotes[0]).toEqual(caso.pacote);
    semIndefinidos(mockPacotes[0]);
    expect(avisar).toHaveBeenCalledWith(caso.aviso);
    expect(mockSnapshot).toHaveBeenCalledTimes(1);

    // O serviço da web, chamado sozinho sobre a mesma conta, escreve exatamente o mesmo.
    mockPacotes.length = 0;
    await caso.servico(caso.conta());
    expect(mockPacotes).toEqual([caso.pacote]);
  });

  it("aplicado ao servidor, a conta mostra o resultado certo", async () => {
    const antes = caso.conta();
    carregarCfg(antes);
    await caso.pedir(jest.fn());
    const servidor = aplicarPacote(cfgNoServidor(antes), mockPacotes[0]);
    // O que a app lê depois: o que o servidor tem, normalizado como a leitura real.
    caso.depois(normalizarConfig(servidor as ConfigContaBruta));
  });
});

describe("o apagar leva os nulos todos", () => {
  it("numa conta migrada: 7 nulos (6 mapas por id e o ramo); num método de dois, só o método", async () => {
    carregarCfg(contaMigrada());
    await apagarContaOuCartao(UID, "Itaú · Crédito");
    expect(nulos(mockPacotes[0])).toBe(7);
    mockPacotes.length = 0;
    await apagarContaOuCartao(UID, "Nubank");
    expect(nulos(mockPacotes[0])).toBe(7);
    expect(mockPacotes[0]["cfg/instituicoes/Nubank"]).toBeNull();
  });
});

describe("os dias da fatura", () => {
  it("vazio apaga o dia (null) no campo antigo e no método", async () => {
    carregarCfg({
      ...contaMigrada(),
      ...{
        instituicoes: [
          {
            id: "Nubank",
            nome: "Nubank",
            metodos: [{ id: "Nubank", tipo: "credito", diaFechamentoFatura: 5 }],
          },
        ],
        contasCartoes: ["Nubank"],
        tipoCartao: { Nubank: "credit" },
        diaFechamentoFatura: { Nubank: 5 },
      },
    });
    expect((await definirDia(UID, "Nubank", "fechamento", "")).estado).toBe("pedido");
    expect(mockPacotes).toEqual([
      {
        "cfg/diaFechamentoFatura/Nubank": null,
        "cfg/instituicoes/Nubank/metodos/Nubank/diaFechamentoFatura": null,
      },
    ]);
  });

  it.each(["0", "32", "45", "abc", "1,5", "-3"])("«%s» recusa e não grava nada", async (texto) => {
    carregarCfg(contaMigrada());
    expect(await definirDia(UID, "Nubank", "fechamento", texto)).toEqual({
      estado: "invalido",
      erro: MSG_DIA_FATURA,
    });
    nadaMudou();
  });

  it.each(["1", "15", "31"])("«%s» grava", async (texto) => {
    carregarCfg(contaMigrada());
    expect((await definirDia(UID, "Nubank", "vencimento", texto)).estado).toBe("pedido");
    expect(mockPacotes[0]["cfg/diaVencimentoFatura/Nubank"]).toBe(Number(texto));
  });

  it("igual ao guardado não grava, nem apagar um dia que não existe", async () => {
    carregarCfg(contaMigrada());
    expect(await definirDia(UID, "Nubank", "fechamento", "")).toEqual({ estado: "pedido" });
    carregarCfg({
      ...contaMigrada(),
      diaFechamentoFatura: { Nubank: 5 },
      instituicoes: contaMigrada().instituicoes.map((i) =>
        i.id === "Nubank"
          ? { ...i, metodos: [{ id: "Nubank", tipo: "credito" as const, diaFechamentoFatura: 5 }] }
          : i,
      ),
    });
    expect(await definirDia(UID, "Nubank", "fechamento", " 5 ")).toEqual({ estado: "pedido" });
    nadaMudou();
  });

  it("«05» com 5 guardado é igual: nem pede rede nem mostra «sem rede», com ou sem ligação", async () => {
    carregarCfg({
      ...contaMigrada(),
      diaFechamentoFatura: { Nubank: 5 },
      instituicoes: contaMigrada().instituicoes.map((i) =>
        i.id === "Nubank"
          ? { ...i, metodos: [{ id: "Nubank", tipo: "credito" as const, diaFechamentoFatura: 5 }] }
          : i,
      ),
    });
    mockRede.erro = new Error(MSG_SEM_REDE);
    expect(await definirDia(UID, "Nubank", "fechamento", "05")).toEqual({ estado: "pedido" });
    expect(await definirDia(UID, "Nubank", "fechamento", " 005 ")).toEqual({ estado: "pedido" });
    nadaMudou();
    // Um dia que de facto muda continua a pedir rede.
    expect((await definirDia(UID, "Nubank", "fechamento", "06")).estado).toBe("recusado");
  });

  it("só o cartão de crédito tem dias", async () => {
    carregarCfg(contaMigrada());
    expect(await definirDia(UID, "Itaú", "fechamento", "5")).toEqual({
      estado: "invalido",
      erro: MSG_SO_CREDITO_TEM_DIAS,
    });
    nadaMudou();
  });
});

// ---------------------------------------------------------------------------------------------
// Rede, configuração por carregar, trava, nomes
// ---------------------------------------------------------------------------------------------

const AS_SEIS = [
  ["criar", () => criarConta(UID, "Revolut", "debit")],
  ["registar método", () => registarMetodo(UID, "Nubank", "debit")],
  ["renomear", () => renomearConta(UID, "Carteira", "Dinheiro")],
  ["apagar", () => apagarContaOuCartao(UID, "Carteira")],
  ["dia de fecho", () => definirDia(UID, "Nubank", "fechamento", "5")],
  ["dia de vencimento", () => definirDia(UID, "Nubank", "vencimento", "12")],
] as const;

describe("sem rede ou com registos por enviar", () => {
  it.each([
    ["sem rede", MSG_SEM_REDE],
    ["com a fila por enviar", MSG_FILA_PENDENTE],
  ])("as 6 ações %s: a frase tal e qual, nada gravado, nada em erros_app", async (_n, frase) => {
    mockRede.erro = new Error(frase);
    for (const [, pedir] of AS_SEIS) {
      expect(await pedir()).toEqual({ estado: "recusado", erro: frase });
    }
    nadaMudou();
  });

  it("depois de uma recusa sem rede, a trava não fica presa", async () => {
    mockRede.erro = new Error(MSG_SEM_REDE);
    await criarConta(UID, "Revolut", "debit");
    mockRede.erro = null;
    expect((await criarConta(UID, "Revolut", "debit")).estado).toBe("pedido");
  });
});

describe("configuração por carregar ou com erro", () => {
  it.each([
    ["por carregar", { carregado: false, erro: false }],
    ["com erro", { carregado: true, erro: true }],
  ])("%s: as 6 ações recusam com «não sincronizaram» e nada é gravado", async (_n, estado) => {
    useCfgStore.setState(estado);
    for (const [, pedir] of AS_SEIS) {
      expect(await pedir()).toEqual({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });
    }
    nadaMudou();
  });
});

describe("a conta lê-se DEPOIS da rede", () => {
  it("um cartão criado noutro aparelho durante a espera não é pisado", async () => {
    let chegou: () => void = () => {};
    mockRede.espera = new Promise<void>((r) => (chegou = r));
    const pedido = criarConta(UID, "Revolut", "debit");
    // Enquanto a rede se confirma, a conta ganha um cartão (outro aparelho, já com o eco aqui).
    const outra = contaPorMigrar();
    carregarCfg({
      ...outra,
      contasCartoes: [...outra.contasCartoes, "Inter"],
      tipoCartao: { ...outra.tipoCartao, Inter: "credit" },
      instituicoes: [
        ...outra.instituicoes,
        { id: "Inter", nome: "Inter", metodos: [{ id: "Inter", tipo: "credito" }] },
      ],
    });
    chegou();
    await pedido;
    expect(mockPacotes[0]["cfg/contasCartoes"]).toEqual(["Nubank", "Carteira", "Inter", "Revolut"]);
    expect(Object.keys(mockPacotes[0]["cfg/instituicoes"] as object)).toEqual([
      "Nubank",
      "Carteira",
      "Inter",
      "Revolut",
    ]);
  });
});

describe("um pedido de contas de cada vez", () => {
  it("com um pedido a correr, as outras ações recusam sem gravar; depois a trava solta-se", async () => {
    let chegou: () => void = () => {};
    mockRede.espera = new Promise<void>((r) => (chegou = r));
    const primeiro = criarConta(UID, "Revolut", "debit");
    for (const [, pedir] of AS_SEIS) {
      expect(await pedir()).toEqual({ estado: "invalido", erro: MSG_PEDIDO_DE_CONTAS_EM_CURSO });
    }
    expect(mockPacotes).toHaveLength(0);
    chegou();
    expect((await primeiro).estado).toBe("pedido");
    mockRede.espera = null;
    expect((await renomearConta(UID, "Carteira", "Dinheiro")).estado).toBe("pedido");
  });

  it("a trava solta-se também depois de uma gravação que falha", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("falhou"));
    expect((await criarConta(UID, "Revolut", "debit")).estado).toBe("recusado");
    mockEscrita.resposta = () => Promise.resolve();
    expect((await criarConta(UID, "Revolut", "debit")).estado).toBe("pedido");
  });
});

describe("nomes e contas que já não existem", () => {
  it("nome vazio ou só espaços: «Escreva um nome primeiro.»", async () => {
    for (const nome of ["", "   "]) {
      expect(await criarConta(UID, nome, "credit")).toEqual({
        estado: "invalido",
        erro: "Escreva um nome primeiro.",
      });
    }
    nadaMudou();
  });

  it("nome repetido (de outra instituição): recusa sem gravar nem ir para erros_app", async () => {
    expect(await criarConta(UID, "  Nubank ", "credit")).toEqual({
      estado: "invalido",
      erro: "Já existe um item com esse nome.",
    });
    nadaMudou();
  });

  it.each([".", "#", "$", "[", "]", "/"])("recusa o nome com «%s»", async (c) => {
    const erro = { estado: "invalido", erro: "O nome não pode ter . # $ [ ] nem barra." };
    expect(await criarConta(UID, `Banco${c}X`, "credit")).toEqual(erro);
    expect(await renomearConta(UID, "Carteira", `Banco${c}X`)).toEqual(erro);
    nadaMudou();
  });

  it("renomear: o mesmo nome, vazio ou o de outra instituição recusam; o da própria compara-se com as outras", async () => {
    expect(await renomearConta(UID, "Carteira", "Carteira")).toEqual({
      estado: "invalido",
      erro: "O nome é o mesmo.",
    });
    expect(await renomearConta(UID, "Carteira", "  ")).toEqual({
      estado: "invalido",
      erro: "Nome vazio.",
    });
    expect(await renomearConta(UID, "Carteira", "Nubank")).toEqual({
      estado: "invalido",
      erro: "Já existe um item com esse nome.",
    });
    nadaMudou();
  });

  it("renomear a instituição de dois métodos: «.» recusa e um nome limpo grava", async () => {
    carregarCfg(contaMigrada());
    expect((await renomearConta(UID, "Itaú", "Itaú S.A")).estado).toBe("invalido"); // «.» proibido
    expect((await renomearConta(UID, "Itaú", "Itaú SA")).estado).toBe("pedido");
    expect(mockPacotes).toEqual([{ "cfg/instituicoes/Itaú/nome": "Itaú SA" }]);
  });

  it.each([
    ["registar método", () => registarMetodo(UID, "Fantasma", "debit")],
    ["renomear", () => renomearConta(UID, "Fantasma", "Outro")],
    ["apagar", () => apagarContaOuCartao(UID, "Fantasma")],
    ["dia de fecho", () => definirDia(UID, "Fantasma", "fechamento", "5")],
  ])("%s numa conta que já não existe: a frase, nada gravado", async (_n, pedir) => {
    expect(await pedir()).toEqual({ estado: "invalido", erro: MSG_CONTA_JA_NAO_EXISTE });
    nadaMudou();
  });

  it("uma gravação recusada pelo servidor sem rede de volta fica registada em erros_app", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("falhou"));
    await criarConta(UID, "Revolut", "debit");
    expect(registrarErro).toHaveBeenCalledTimes(1);
  });
});
