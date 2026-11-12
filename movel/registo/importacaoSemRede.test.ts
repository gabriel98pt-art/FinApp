// A confirmação da importação SEM REDE de ponta a ponta (P6c): `confirmarImportacaoNativa`, a caixa
// de saída, o `historicoStore` e o rascunho (`importacaoStore`) verdadeiros sobre um «disco» que
// sobrevive a fechar a app (reimportar os módulos); só o banco é simulado, como uma árvore. Prova
// que a importação é UM pacote na caixa e o servidor nunca vê metade; que fechar a app entre selar e
// pedir (ou depois de pedir) não perde nem duplica nada; que confirmar duas vezes dá o mesmo estado
// final; que uma recusa põe o pacote inteiro na quarentena; e que as contas A e B não se misturam.
import type * as ConfirmarMod from "./confirmarImportacao";
import type * as Contas from "../sessao/contaAtiva";
import type * as Hist from "@partilhado/stores/historicoStore";
import type * as Impo from "@partilhado/stores/importacaoStore";
import type * as Lanc from "@partilhado/stores/lancamentosStore";
import type * as Outbox from "@partilhado/services/outbox";
import type * as VeiculoStore from "@partilhado/stores/veiculoStore";
import type * as CfgStore from "@partilhado/stores/cfgStore";
import {
  CASOS_ESCRITA,
  cfgImportacao,
  contaDeImportacao,
  idN,
} from "@partilhado/testes/casosImportacaoEscrita";
import { aplicarEscritas, type Escrita } from "@partilhado/testes/aplicarPacoteImportacao";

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
// "A app morre aqui": o ponto de desfazer lança uma vez, entre o selo e o pedido.
let mockMorrer = false;
jest.mock("@partilhado/stores/historicoStore", () => {
  const real = jest.requireActual("@partilhado/stores/historicoStore");
  return {
    ...real,
    snapshotHistorico: () => {
      if (mockMorrer) {
        mockMorrer = false;
        throw new Error("a app fechou");
      }
      real.snapshotHistorico();
    },
  };
});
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
let impo: typeof Impo;
let lancamentos: typeof Lanc;
let veiculoStore: typeof VeiculoStore;
let cfgStore: typeof CfgStore;
let historico: typeof Hist;
let contas: typeof Contas;

const CASO = CASOS_ESCRITA[1]; // categoria vazia: uma despesa e uma receita, conta escolhida
const CASO_APAGAR = CASOS_ESCRITA.find((c) => c.nome === "apagar uma despesa")!;

function reabrir() {
  jest.resetModules();
  /* eslint-disable @typescript-eslint/no-require-imports */
  outbox = require("@partilhado/services/outbox");
  confirmar = require("./confirmarImportacao");
  impo = require("@partilhado/stores/importacaoStore");
  lancamentos = require("@partilhado/stores/lancamentosStore");
  veiculoStore = require("@partilhado/stores/veiculoStore");
  cfgStore = require("@partilhado/stores/cfgStore");
  historico = require("@partilhado/stores/historicoStore");
  contas = require("../sessao/contaAtiva");
  /* eslint-enable @typescript-eslint/no-require-imports */
  historico.useHistoricoStore.getState().iniciar("A");
  // O eco local: o que a app já tem na conta.
  const conta = contaDeImportacao();
  cfgStore.useCfgStore.setState({ cfg: cfgImportacao(), carregado: true, erro: false });
  lancamentos.useReceitasStore.setState({ itens: conta.receitas, carregado: true, erro: false });
  lancamentos.useDespesasStore.setState({ itens: conta.despesas, carregado: true, erro: false });
  lancamentos.useDespesasFixasStore.setState({ itens: conta.fixas, carregado: true, erro: false });
  lancamentos.useTransferenciasStore.setState({
    itens: conta.transferencias,
    carregado: true,
    erro: false,
  });
  veiculoStore.useVeiculoStore.setState({
    dados: { cargas: conta.cargas, despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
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
const noServidor = (caminho: string): unknown =>
  `users/A/fin_v5/${caminho}`
    .split("/")
    .reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], banco.servidor);
const filaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_${uid}`) ?? "[]") as {
    patch: Record<string, unknown>;
  }[];
const quarentenaDoDisco = (uid = "A") =>
  JSON.parse(mockDisco("finapp-outbox").get(`finapp_outbox_quarentena_${uid}`) ?? "[]") as {
    patch: Record<string, unknown>;
  }[];
const rascunho = () => impo.useImportacaoStore.getState();

/** O que a pessoa deixa no rascunho antes de tocar em «Importar». */
function prepararRascunho(c = CASO) {
  impo.useImportacaoStore.getState().resetar();
  impo.useImportacaoStore.getState().setLinhas(c.linhas);
}

beforeEach(() => {
  mockDiscos.clear();
  banco.servidor = contaNoServidor();
  banco.chamadas = [];
  banco.rede = true;
  banco.sessao = "A";
  banco.recusa = null;
  banco.ligacao = null;
  banco.pedidos = 0;
  mockMorrer = false;
  reabrir();
});

describe("a importação sem rede é UM pacote na caixa", () => {
  it("fica guardada no telemóvel, o servidor nunca vê metade, e chega uma só vez depois de fechar e reabrir", async () => {
    banco.rede = false;
    const antes = JSON.stringify(banco.servidor);
    prepararRascunho();
    void confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    await assentar();

    // Um só pacote, com todas as chaves juntas; nada chegou ao servidor.
    const fila = filaDoDisco();
    expect(fila).toHaveLength(1);
    expect(Object.keys(fila[0].patch)).toEqual(Object.keys(CASO.pacote));
    expect(JSON.stringify(banco.servidor)).toBe(antes);
    // O selo foi para o disco ANTES do pedido (o `flush` da cópia adiada).
    expect(rascunho().idsDaConfirmacao).toEqual([idN(1), idN(2)]);
    expect(
      JSON.parse(mockDisco("finapp-stores").get("finapp-importacao-rascunho") ?? "{}").state
        .idsDaConfirmacao,
    ).toEqual([idN(1), idN(2)]);

    // A app fecha e reabre com rede: o pacote segue, uma só vez.
    banco.rede = true;
    banco.chamadas = [];
    reabrir();
    expect(outbox.contarPendentes("A")).toBe(1);
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(JSON.stringify(banco.chamadas[0].patch)).toBe(JSON.stringify(CASO.pacote));
    expect(noServidor(`despesasCorrentes/${idN(1)}/valor`)).toBe(990);
    expect(noServidor(`receitas/${idN(2)}/valor`)).toBe(1500);
    expect(outbox.contarPendentes("A")).toBe(0);

    // Reabrir outra vez não reenvia o que o servidor já confirmou.
    const depois = JSON.stringify(banco.servidor);
    banco.chamadas = [];
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(0);
    expect(JSON.stringify(banco.servidor)).toBe(depois);
  }, 15000);

  it("sem rede o aviso é «Guardado no telemóvel. Será enviado quando houver rede.»", async () => {
    banco.rede = false;
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => false });
    const avisos: string[] = [];
    prepararRascunho();
    const r = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, [], (m) =>
      avisos.push(m),
    );
    expect(avisos).toEqual(["Guardado no telemóvel. Será enviado quando houver rede."]);
    expect(r).toEqual({ estado: "pedido", total: 2 });
    expect(rascunho().importadoEm).not.toBeNull();
    expect(filaDoDisco()).toHaveLength(1);
  }, 15000);

  it("com rede chega numa só chamada e avisa uma vez", async () => {
    const avisos: string[] = [];
    prepararRascunho();
    const r = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, [], (m) =>
      avisos.push(m),
    );
    expect(r).toEqual({ estado: "pedido", total: 2 });
    expect(avisos).toEqual(["2 lançamento(s) importado(s)"]);
    expect(banco.chamadas).toHaveLength(1);
    expect(outbox.contarPendentes("A")).toBe(0);
    // Um só ponto de desfazer para a importação inteira.
    expect(historico.useHistoricoStore.getState().pilha.pilha).toHaveLength(1);
  });
});

describe("fechar a app a meio", () => {
  it("depois de selar e antes do pedido: ao reabrir sai EXATAMENTE o mesmo pacote", async () => {
    banco.rede = false;
    prepararRascunho(CASO_APAGAR);
    const apagar = [CASO_APAGAR.linhas[0].duplicata.correspondencia!];
    mockMorrer = true;
    await expect(
      confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, apagar),
    ).rejects.toThrow("a app fechou");
    // Nada foi pedido: a caixa está vazia e o servidor intacto, mas o selo está no disco.
    expect(filaDoDisco()).toEqual([]);
    expect(banco.chamadas).toHaveLength(0);

    banco.rede = true;
    reabrir();
    expect(rascunho().idsDaConfirmacao).toEqual([idN(1)]);
    expect(rascunho().apagarDaConfirmacao).toEqual(apagar);
    banco.pedidos = 0;
    // «Importar» outra vez: o rascunho está selado, os existentes a apagar vêm do selo (não da
    // folha, que já não existe) e nenhum id novo é pedido.
    const r = await confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, []);
    expect(r).toEqual({ estado: "pedido", total: 1 });
    expect(banco.pedidos).toBe(0);
    expect(JSON.stringify(banco.chamadas[0].patch)).toBe(JSON.stringify(CASO_APAGAR.pacote));
  });

  it("depois do pedido: ao reabrir deteta que já saiu e não há uma 2.ª entrada", async () => {
    banco.rede = false;
    prepararRascunho();
    void confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    await assentar();
    expect(filaDoDisco()).toHaveLength(1);

    // A app fecha antes de marcar como importado: o rascunho volta selado e sem `importadoEm`.
    reabrir();
    impo.useImportacaoStore.setState({ importadoEm: null });
    const ids = rascunho().idsDaConfirmacao!;
    expect(ids).toEqual([idN(1), idN(2)]);
    // Na fila: «à espera» (segue quando houver rede).
    expect(confirmar.importacaoJaEnviada("A", ids)).toBe("espera");
    expect(outbox.contarPendentes("A")).toBe(1);
    // Os ids de outra importação não batem.
    expect(confirmar.importacaoJaEnviada("A", ["outro"])).toBeNull();
  }, 15000);

  it("já nas stores (o servidor confirmou e a conta sincronizou) também conta como enviada", () => {
    for (const id of ["dX1", "rX1", "tX1", "cX1"]) {
      expect(confirmar.importacaoJaEnviada("A", [id])).toBe("chegou");
    }
    expect(confirmar.importacaoJaEnviada("A", ["nenhum"])).toBeNull();
  });
});

describe("confirmar duas vezes nunca duplica", () => {
  it("o segundo pedido é o mesmo pacote e o estado final é igual", async () => {
    prepararRascunho(CASO_APAGAR);
    const apagar = [CASO_APAGAR.linhas[0].duplicata.correspondencia!];
    await confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, apagar);
    const primeiro = JSON.stringify(banco.servidor);
    expect(banco.chamadas).toHaveLength(1);

    // A pessoa volta a tocar (rascunho selado, mesmo que `importadoEm` ainda esteja posto).
    impo.useImportacaoStore.setState({ importadoEm: null });
    await confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, apagar);
    expect(banco.chamadas).toHaveLength(2);
    expect(JSON.stringify(banco.chamadas[1].patch)).toBe(JSON.stringify(banco.chamadas[0].patch));
    expect(JSON.stringify(banco.servidor)).toBe(primeiro);
    expect(Object.keys(banco.servidor.users as Arvore)).toEqual(["A"]);
    // Uma só despesa nova (o mesmo id), não duas.
    const despesas = noServidor("despesasCorrentes") as Record<string, unknown>;
    expect(Object.keys(despesas).filter((k) => k.startsWith("ID_"))).toEqual([idN(1)]);
  });

  it("o estado final no servidor é o do caso (conta de partida mais o efeito)", async () => {
    prepararRascunho(CASO_APAGAR);
    await confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, [
      CASO_APAGAR.linhas[0].duplicata.correspondencia!,
    ]);
    const escritas: Escrita[] = banco.chamadas.flatMap((c) => Object.entries(c.patch));
    const conta = aplicarEscritas(contaDeImportacao(), escritas);
    // A despesa nova entrou e a antiga (dX1) saiu; as outras ficam.
    expect(conta.despesas.map((d) => d.id).sort()).toEqual(["dF6", "dF7", "dP1", idN(1)].sort());
  });
});

describe("o servidor recusa", () => {
  it("o pacote INTEIRO vai para a quarentena, nada fica no servidor e o rascunho fica selado", async () => {
    banco.recusa = "toobig";
    const antes = JSON.stringify(banco.servidor);
    prepararRascunho();
    const r = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    expect(r.estado).toBe("recusado");
    if (r.estado === "recusado") expect(r.erro).toContain("Caixa de saída");
    expect(filaDoDisco()).toEqual([]);
    const q = quarentenaDoDisco();
    expect(q).toHaveLength(1);
    expect(JSON.stringify(q[0].patch)).toBe(JSON.stringify(CASO.pacote));
    expect(JSON.stringify(banco.servidor)).toBe(antes);
    expect(rascunho().idsDaConfirmacao).toEqual([idN(1), idN(2)]);
    expect(rascunho().importadoEm).toBeNull();
    // O estado do envio vê a quarentena primeiro: «recusada», nunca «importada».
    expect(confirmar.importacaoJaEnviada("A", rascunho().idsDaConfirmacao!)).toBe("recusada");
  });

  it("recusada DEPOIS dos 2 s (já aceite na fila): a quarentena passa a ver-se como «recusada» e o aviso muda", async () => {
    // Sem rede o pacote fica na fila e a importação conta como pedida («espera»).
    banco.rede = false;
    prepararRascunho();
    const r = await confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    expect(r.estado).toBe("pedido");
    const ids = rascunho().idsDaConfirmacao!;
    expect(confirmar.importacaoJaEnviada("A", ids)).toBe("espera");
    // Mais tarde (a app fechou e reabriu), com rede, o servidor recusa o pacote: vai para a
    // quarentena.
    banco.rede = true;
    banco.recusa = "toobig";
    reabrir();
    await outbox.reenviarPendentes("A").catch(() => {});
    await assentar();
    expect(quarentenaDoDisco()).toHaveLength(1);
    expect(confirmar.importacaoJaEnviada("A", ids)).toBe("recusada");
  }, 15000);
});

describe("as contas A e B não se misturam", () => {
  it("os ids e o rascunho da A não passam para a B, e a B não envia o pacote da A", async () => {
    banco.rede = false;
    contas.prepararConta("A");
    prepararRascunho();
    void confirmar.confirmarImportacaoNativa("A", CASO.linhas, []);
    await assentar();
    expect(filaDoDisco()).toHaveLength(1);
    expect(rascunho().idsDaConfirmacao).toHaveLength(2);

    // A sai e entra a B, com rede: o rascunho e os ids da A desaparecem e nada da A segue.
    contas.esquecerConta();
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(rascunho().apagarDaConfirmacao).toBeNull();
    expect(rascunho().linhas).toBeNull();
    banco.rede = true;
    banco.sessao = "B";
    banco.chamadas = [];
    reabrir();
    contas.prepararConta("B");
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(rascunho().linhas).toBeNull();
    await outbox.reenviarPendentes("A");
    await outbox.reenviarPendentes("B");
    expect(banco.chamadas).toHaveLength(0);
    expect(outbox.contarPendentes("B")).toBe(0);

    // A volta: o pacote da A (guardado por conta) segue, uma só vez.
    banco.sessao = "A";
    reabrir();
    await outbox.reenviarPendentes("A");
    expect(banco.chamadas).toHaveLength(1);
    expect(JSON.stringify(banco.chamadas[0].patch)).toBe(JSON.stringify(CASO.pacote));
    expect(outbox.contarPendentes("A")).toBe(0);
  }, 15000);
});

describe("o que se recusa antes de gravar", () => {
  it("um pagamento de fatura sem as faturas sincronizadas: nada se sela nem se grava", async () => {
    const linhas = [
      ...CASO.linhas,
      {
        ...CASO.linhas[0],
        id: 9,
        destino: "pagamento_fatura" as const,
        fatCartaoEscolhido: "Visa A",
        contaOrigem: "Conta D",
      },
    ];
    prepararRascunho({ ...CASO, linhas });
    // Há rede, mas as parcelas ainda não chegaram da conta (domínio por carregar).
    outbox.iniciarReenvio("A");
    banco.ligacao?.({ val: () => true });
    const r = await confirmar.confirmarImportacaoNativa("A", linhas, []);
    expect(r).toEqual({
      estado: "invalido",
      erro: "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
    });
    expect(rascunho().idsDaConfirmacao).toBeNull();
    expect(banco.chamadas).toHaveLength(0);
    expect(filaDoDisco()).toEqual([]);
    expect(banco.pedidos).toBe(0);
  });

  it("apagar sem as despesas e as fixas carregadas: recusa (faltariam os espelhos)", async () => {
    prepararRascunho(CASO_APAGAR);
    lancamentos.useDespesasFixasStore.setState({ carregado: false });
    const r = await confirmar.confirmarImportacaoNativa("A", CASO_APAGAR.linhas, [
      CASO_APAGAR.linhas[0].duplicata.correspondencia!,
    ]);
    expect(r).toEqual({
      estado: "invalido",
      erro: "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
    });
    expect(banco.chamadas).toHaveLength(0);
  });
});
