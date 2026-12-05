// Apagar a conta de ponta a ponta (P9i), SEM tocar em nenhuma conta real. Esta é a prova da fase: o
// `apagarConta` do serviço, a caixa de saída, o `esquecerConta` e o `useSessaoConta` são os
// verdadeiros; só o Firebase Auth e o banco são simulados, o banco como uma ÁRVORE em memória que
// regista cada chamada pela ordem, e o disco MMKV (que guarda a fila e os espelhos) como um mapa.
//
// O que se prova:
//  - a ordem é reautenticar, caixa, `remove users/{uid}`, `deleteUser`, e quando o `remove` chega a
//    caixa (fila e quarentena) já está vazia no disco;
//  - com a fila cheia o apagar segue (não há `exigirRede`);
//  - senha errada: nada se toca, nem a caixa;
//  - um reenvio entre a caixa e o `remove` não manda nenhum `update`;
//  - depois do sucesso a árvore da conta não existe (nem `fin_v5`, `erros_app` ou `_seguranca`) e a
//    de outra conta fica; o «deslogado» que o Firebase dá faz o `esquecerConta` limpar o aparelho,
//    menos o tema, e a fila de OUTRA conta no mesmo disco fica intacta;
//  - nada vai para `erros_app` e a senha não aparece em avisos, logs nem escritas.
//
// Limite conhecido do simulador: o SDK real aplica as escritas pela ordem em que lhas pedem; aqui os
// `update` que ficaram em curso (rede travada) aplicam-se mesmo antes do `remove`, que os apaga.
import { act, renderHook } from "@testing-library/react-native";
import { FirebaseError } from "firebase/app";
import { registrarErro } from "@partilhado/services/erroService";
import { MSG_CONTA_A_APAGAR } from "@partilhado/services/outbox";
import type * as Outbox from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { CHAVES_DA_CONTA } from "../sessao/espelhos";
import { contaGuardada, reiniciarMemoriaDeContas } from "../sessao/contaAtiva";
import { useSessaoConta } from "../sessao/useSessaoConta";
import { flushPersistencia, storageDosEspelhos } from "../substitutos/persistenciaAdiada.native";
import { apagarContaNativa, MSG_APAGAR_EM_CURSO, MSG_SEM_RESPOSTA_APAGAR } from "./apagarConta";
import { limiteDaResposta } from "./registarFaturas";

// --- O disco MMKV: um mapa por armazém. Não depende de módulos novos: é o mesmo disco o teste todo.
// O mapa nasce dentro da fábrica: os módulos importados criam os armazéns ao carregar, antes de
// qualquer `const` deste ficheiro existir.
jest.mock("react-native-mmkv", () => {
  const discos = new Map<string, Map<string, string>>();
  return {
    __discos: discos,
    createMMKV: ({ id }: { id: string }) => {
      if (!discos.has(id)) discos.set(id, new Map());
      const d = discos.get(id)!;
      return {
        set: (k: string, v: string) => void d.set(k, String(v)),
        getString: (k: string) => d.get(k),
        remove: (k: string) => d.delete(k),
        clearAll: () => d.clear(),
      };
    },
  };
});
const mockDiscos = (
  jest.requireMock("react-native-mmkv") as {
    __discos: Map<string, Map<string, string>>;
  }
).__discos;
const mockDisco = (id: string) => {
  if (!mockDiscos.has(id)) mockDiscos.set(id, new Map());
  return mockDiscos.get(id)!;
};

// --- O Firebase Auth: regista a ordem; `deleteUser` aceite avisa «deslogado», como o SDK. ---
type Ouvinte = (u: { uid: string; email: string | null } | null) => void;
const mockAuth = {
  user: null as { uid: string; email: string | null } | null,
  ouvintes: [] as Ouvinte[],
  /** Os erros que o `reauthenticateWithCredential` e o `deleteUser` lançam (uma vez). */
  erroReauth: null as unknown,
  erroDelete: null as unknown,
  senhasRecebidas: [] as string[],
};
const mockEventos: string[] = [];
jest.mock("firebase/auth", () => {
  // Os ouvintes nascem aqui: o `authStore` regista o seu ao carregar, antes dos `const` do ficheiro.
  const ouvintes: Ouvinte[] = [];
  return {
    __ouvintes: ouvintes,
    EmailAuthProvider: {
      credential: (email: string, senha: string) => {
        mockAuth.senhasRecebidas.push(senha);
        return { email, senha };
      },
    },
    reauthenticateWithCredential: jest.fn(async () => {
      mockEventos.push("reauth");
      if (mockAuth.erroReauth) {
        const e = mockAuth.erroReauth;
        mockAuth.erroReauth = null;
        throw e;
      }
    }),
    deleteUser: jest.fn(async () => {
      mockEventos.push("deleteUser");
      if (mockAuth.erroDelete) {
        const e = mockAuth.erroDelete;
        mockAuth.erroDelete = null;
        throw e;
      }
      // O Firebase termina a sessão sozinho e avisa quem a observa.
      mockAuth.user = null;
      for (const cb of mockAuth.ouvintes) cb(null);
    }),
    onAuthStateChanged: (_auth: unknown, cb: Ouvinte) => {
      ouvintes.push(cb);
      return () => {};
    },
    createUserWithEmailAndPassword: jest.fn(),
    sendPasswordResetEmail: jest.fn(),
    signInWithEmailAndPassword: jest.fn(),
    signOut: jest.fn(),
    updatePassword: jest.fn(),
  };
});
mockAuth.ouvintes = (jest.requireMock("firebase/auth") as { __ouvintes: Ouvinte[] }).__ouvintes;
// Os avisos do sistema não correm aqui (o módulo nativo só existe no telemóvel).
jest.mock("../agendadas/avisos", () => ({
  prepararAvisos: jest.fn(async () => {}),
  reconciliarAvisos: jest.fn(async () => {}),
  cancelarAvisos: jest.fn(async () => {}),
  pedirLicencaSePorDecidir: jest.fn(async () => {}),
  ouvirToques: jest.fn(() => () => {}),
}));
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: {
    get currentUser() {
      return mockAuth.user;
    },
  },
}));

// --- O banco: uma árvore em memória. ---
type Arvore = { [k: string]: unknown };
const mockBanco = {
  arvore: {} as Arvore,
  /** Cada chamada que chegou ao banco, pela ordem. */
  chamadas: [] as string[],
  rede: true,
  /** Os `update` não são confirmados: ficam em curso (a fila continua cheia no disco). */
  travado: false,
  /** Os `update` em curso, que o `remove` aplica primeiro (o SDK grava pela ordem do pedido). */
  emCurso: [] as { caminho: string; patch: Record<string, unknown> }[],
  /** O `remove` fica à espera de o teste o largar / é recusado. */
  removeModo: "ok" as "ok" | "pendente" | "recusa",
  largarRemove: [] as (() => void)[],
  rejeitarRemove: [] as ((e: unknown) => void)[],
  /** O que o `remove` viu NO DISCO quando chegou ao servidor. */
  vistoNoRemove: null as { fila: number; quarentena: number } | null,
};
const mockPartes = (caminho: string) => caminho.split("/");
const noBanco = (caminho: string): unknown =>
  mockPartes(caminho).reduce<unknown>((no, p) => (no as Arvore | undefined)?.[p], mockBanco.arvore);
function mockEscrever(caminho: string, valor: unknown) {
  const ps = mockPartes(caminho);
  const ultima = ps.pop()!;
  let no = mockBanco.arvore;
  for (const p of ps) {
    if (typeof no[p] !== "object" || no[p] === null) no[p] = {};
    no = no[p] as Arvore;
  }
  if (valor === null || valor === undefined) delete no[ultima];
  else no[ultima] = JSON.parse(JSON.stringify(valor));
}
const mockLerNoDisco = (chave: string): unknown[] =>
  JSON.parse(mockDisco("finapp-outbox").get(chave) ?? "[]") as unknown[];
function mockAplicarEmCurso() {
  for (const { caminho, patch } of mockBanco.emCurso) {
    for (const [k, v] of Object.entries(patch)) mockEscrever(`${caminho}/${k}`, v);
  }
  mockBanco.emCurso = [];
}
function mockRemoverDoBanco(caminho: string) {
  mockBanco.vistoNoRemove = {
    fila: mockLerNoDisco("finapp_outbox_A").length,
    quarentena: mockLerNoDisco("finapp_outbox_quarentena_A").length,
  };
  mockAplicarEmCurso();
  mockEscrever(caminho, null);
}
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: (r: { caminho: string }) => ({ key: "K", caminho: r.caminho }),
  get: (r: { caminho: string }) => {
    mockBanco.chamadas.push(`get ${r.caminho}`);
    return Promise.resolve({ val: () => null, forEach: () => false });
  },
  set: (r: { caminho: string }, valor: unknown) => {
    mockBanco.chamadas.push(`set ${r.caminho}`);
    mockEscrever(r.caminho, valor);
    return Promise.resolve();
  },
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    mockBanco.chamadas.push(`update ${r.caminho}`);
    mockEventos.push(`update ${r.caminho}`);
    if (!mockBanco.rede || mockBanco.travado) {
      mockBanco.emCurso.push({ caminho: r.caminho, patch });
      return new Promise<void>(() => {});
    }
    for (const [k, v] of Object.entries(patch)) mockEscrever(`${r.caminho}/${k}`, v);
    return Promise.resolve();
  },
  remove: (r: { caminho: string }) => {
    mockBanco.chamadas.push(`remove ${r.caminho}`);
    mockEventos.push(`remove ${r.caminho}`);
    if (mockBanco.removeModo === "recusa") {
      return Promise.reject(
        new (jest.requireActual("firebase/app").FirebaseError)("PERMISSION_DENIED", "recusado"),
      );
    }
    if (mockBanco.removeModo === "pendente") {
      return new Promise<void>((resolver, rejeitar) => {
        mockBanco.largarRemove.push(() => {
          mockRemoverDoBanco(r.caminho);
          resolver();
        });
        mockBanco.rejeitarRemove.push(rejeitar);
      });
    }
    mockRemoverDoBanco(r.caminho);
    return Promise.resolve();
  },
  onValue: (r: { caminho: string }, cb: (snap: { val: () => unknown }) => void) => {
    if (r.caminho === ".info/connected") cb({ val: () => mockBanco.rede });
    return () => {};
  },
  runTransaction: jest.fn(),
  goOffline: jest.fn(),
  goOnline: jest.fn(),
}));

// A caixa verdadeira; só se regista QUANDO `descartarCaixa` corre, para a ordem se ver na lista.
jest.mock("@partilhado/services/outbox", () => {
  const real = jest.requireActual<typeof Outbox>("@partilhado/services/outbox");
  return {
    ...real,
    descartarCaixa: (uid: string) => {
      mockEventos.push("caixa");
      real.descartarCaixa(uid);
    },
  };
});
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn(async () => true) }));

// Os módulos que guardam estado de uma execução (a fila em memória) vêm do registo normal do jest.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const outbox = require("@partilhado/services/outbox") as typeof Outbox;

const SENHA = "SenhaSecreta!42";
const A = { uid: "A", email: "ana@exemplo.pt" };
const COM_LIMITE_CURTO = 40;
const FRASE_DADOS = "Os seus dados foram apagados, mas o login ainda existe.";
const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const fila = (uid = "A") => mockLerNoDisco(`finapp_outbox_${uid}`);
const quarentena = (uid = "A") => mockLerNoDisco(`finapp_outbox_quarentena_${uid}`);
const entrada = (id: string) => ({
  id,
  criadoEm: 1,
  patch: { [`despesasCorrentes/${id}`]: { valor: 5 } },
});

const CONTA_A = {
  fin_v5: { cfg: { nome: "Ana" }, receitas: { r1: { valor: 1000 } } },
  erros_app: { e1: { mensagem: "x", url: "u", timestamp: 1 } },
  _seguranca: { snapshotAntesRestauracao: { dados: { cfg: { moeda: "EUR" } } } },
};
const CONTA_B = { fin_v5: { cfg: { nome: "Bia" } } };

/** A conta A com 3 registos por enviar e 1 recusado; a conta B com um por enviar, no mesmo disco. */
function encherCaixas() {
  mockBanco.travado = true;
  for (const id of ["p1", "p2", "p3"])
    void outbox.gravarPatch("A", { [`despesasCorrentes/${id}`]: { valor: 5 } });
  mockDisco("finapp-outbox").set("finapp_outbox_quarentena_A", JSON.stringify([entrada("q1")]));
  mockDisco("finapp-outbox").set("finapp_outbox_B", JSON.stringify([entrada("b1")]));
  mockBanco.chamadas = [];
  mockEventos.length = 0;
}

let avisos: jest.SpyInstance[] = [];

beforeEach(async () => {
  jest.clearAllMocks();
  // O bloqueio de escritas é memória do módulo e sobrevive entre testes: cada um recomeça livre.
  outbox.libertarEscritas("A");
  for (const d of mockDiscos.values()) d.clear();
  mockEventos.length = 0;
  mockAuth.user = { ...A };
  mockAuth.erroReauth = null;
  mockAuth.erroDelete = null;
  mockAuth.senhasRecebidas = [];
  mockBanco.arvore = {
    users: { A: JSON.parse(JSON.stringify(CONTA_A)), B: JSON.parse(JSON.stringify(CONTA_B)) },
  };
  mockBanco.chamadas = [];
  mockBanco.rede = true;
  mockBanco.travado = false;
  mockBanco.emCurso = [];
  mockBanco.removeModo = "ok";
  mockBanco.largarRemove = [];
  mockBanco.rejeitarRemove = [];
  mockBanco.vistoNoRemove = null;
  limiteDaResposta.ms = 15_000;
  jest.mocked(confirmarAcao).mockImplementation(async () => true);
  // O Firebase restaura a sessão de A.
  await act(async () => mockAuth.ouvintes.forEach((cb) => cb({ ...A })));
  avisos = [
    jest.spyOn(console, "log").mockImplementation(() => {}),
    jest.spyOn(console, "warn").mockImplementation(() => {}),
    jest.spyOn(console, "error").mockImplementation(() => {}),
    jest.spyOn(console, "info").mockImplementation(() => {}),
  ];
});

afterEach(() => {
  // Em NENHUM caso houve registo de erros em `erros_app`, nem a senha foi parar a um aviso, a um
  // log, a um registo ou a uma escrita no banco.
  expect(mockBanco.chamadas.filter((c) => c.includes("erros_app"))).toEqual([]);
  expect(registrarErro).toBeDefined();
  const escrito = JSON.stringify([
    jest.mocked(mostrarToast).mock.calls,
    jest.mocked(confirmarAcao).mock.calls,
    mockBanco.chamadas,
    mockBanco.arvore,
    avisos.map((a) => a.mock.calls),
  ]);
  expect(escrito).not.toContain(SENHA);
  jest.restoreAllMocks();
  flushPersistencia();
});

describe("a ordem e a caixa", () => {
  it("com a fila cheia o apagar segue e a ordem é reautenticar, caixa, dados, login", async () => {
    encherCaixas();
    expect(outbox.contarPendentes("A")).toBe(3);
    expect(
      await apagarContaNativa(
        SENHA,
        outbox.contarPendentes("A") + outbox.lerQuarentena("A").length,
      ),
    ).toBe("feito");
    expect(mockEventos).toEqual(["reauth", "caixa", "remove users/A", "deleteUser"]);
    // Quando o `remove` chegou ao servidor, a fila e a quarentena já estavam vazias no disco.
    expect(mockBanco.vistoNoRemove).toEqual({ fila: 0, quarentena: 0 });
    expect(fila()).toEqual([]);
    expect(quarentena()).toEqual([]);
    // Pediu-se a senha ao Firebase, e só a ele.
    expect(mockAuth.senhasRecebidas).toEqual([SENHA]);
    // O alerta disse quantos registos se perdem.
    expect(jest.mocked(confirmarAcao).mock.calls[0][0]).toContain(
      "Há 4 registos por enviar ou recusados neste telemóvel, que também se perdem.",
    );
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("depois do sucesso a árvore da conta não existe e a de outra conta fica", async () => {
    encherCaixas();
    await apagarContaNativa(SENHA, 3);
    expect(noBanco("users/A")).toBeUndefined();
    expect(noBanco("users/A/fin_v5")).toBeUndefined();
    expect(noBanco("users/A/erros_app")).toBeUndefined();
    expect(noBanco("users/A/_seguranca")).toBeUndefined();
    expect(noBanco("users/B")).toEqual(CONTA_B);
    // Um reenvio provocado DEPOIS (mesmo com a sessão de volta) não a recria: a caixa está vazia.
    mockAuth.user = { ...A };
    mockBanco.chamadas = [];
    await outbox.reenviarPendentes("A");
    expect(mockBanco.chamadas.filter((c) => c.startsWith("update"))).toEqual([]);
    expect(noBanco("users/A")).toBeUndefined();
  });

  it("um reenvio entre a caixa e o `remove` não manda nenhum `update`", async () => {
    encherCaixas();
    mockBanco.removeModo = "pendente";
    mockBanco.travado = false;
    const apagar = apagarContaNativa(SENHA, 3);
    await esperar();
    // A caixa já foi descartada e o `remove` ainda não respondeu: a ligação volta, a app volta ao
    // primeiro plano, alguém pede o reenvio.
    expect(mockEventos).toEqual(["reauth", "caixa", "remove users/A"]);
    await outbox.reenviarPendentes("A");
    outbox.iniciarReenvio("A");
    await esperar();
    expect(mockEventos.filter((e) => e.startsWith("update"))).toEqual([]);
    mockBanco.largarRemove.forEach((l) => l());
    expect(await apagar).toBe("feito");
    expect(mockEventos.filter((e) => e.startsWith("update"))).toEqual([]);
  });

  it("senha errada: a caixa continua cheia e nada se apaga", async () => {
    encherCaixas();
    mockAuth.erroReauth = new FirebaseError("auth/wrong-password", "errada");
    expect(await apagarContaNativa(SENHA, 3)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith("A senha atual está incorreta.");
    expect(mockEventos).toEqual(["reauth"]);
    expect(fila()).toHaveLength(3);
    expect(quarentena()).toHaveLength(1);
    expect(noBanco("users/A")).toEqual(CONTA_A);
    expect(mockAuth.user).not.toBeNull();
  });

  it.each([
    ["auth/invalid-credential", "A senha atual está incorreta."],
    ["auth/network-request-failed", "Sem ligação. Verifique a internet e tente de novo."],
    ["auth/too-many-requests", "Muitas tentativas. Aguarde um pouco e tente de novo."],
  ])("%s: a frase do serviço, a caixa cheia e nada apagado", async (codigo, frase) => {
    encherCaixas();
    mockAuth.erroReauth = new FirebaseError(codigo, "x");
    expect(await apagarContaNativa(SENHA, 3)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith(frase);
    expect(fila()).toHaveLength(3);
    expect(quarentena()).toHaveLength(1);
    expect(noBanco("users/A")).toEqual(CONTA_A);
  });

  it("cancelar o alerta não toca em nada", async () => {
    encherCaixas();
    jest.mocked(confirmarAcao).mockImplementationOnce(async () => false);
    expect(await apagarContaNativa(SENHA, 3)).toBe("nada");
    expect(mockEventos).toEqual([]);
    expect(fila()).toHaveLength(3);
    expect(noBanco("users/A")).toEqual(CONTA_A);
  });

  it("dois toques chamam o serviço uma vez", async () => {
    mockBanco.removeModo = "pendente";
    const primeiro = apagarContaNativa(SENHA, 0);
    const segundo = apagarContaNativa(SENHA, 0);
    expect(await segundo).toBe("nada");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_APAGAR_EM_CURSO);
    await esperar();
    mockBanco.largarRemove.forEach((l) => l());
    expect(await primeiro).toBe("feito");
    expect(mockEventos.filter((e) => e === "reauth")).toHaveLength(1);
  });
});

describe("quando falha a meio", () => {
  it("sem resposta do servidor: a frase, a trava só sai no fim, repetir é seguro", async () => {
    encherCaixas();
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.removeModo = "pendente";
    expect(await apagarContaNativa(SENHA, 3)).toBe("semResposta");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_APAGAR);
    // Os registos por enviar já se perderam (o alerta avisou); o login ainda não foi tocado.
    expect(fila()).toEqual([]);
    expect(mockEventos).toEqual(["reauth", "caixa", "remove users/A"]);
    // A trava continua: nem se pergunta outra vez.
    jest.mocked(confirmarAcao).mockClear();
    expect(await apagarContaNativa(SENHA, 0)).toBe("nada");
    expect(mostrarToast).toHaveBeenLastCalledWith(MSG_APAGAR_EM_CURSO);
    expect(confirmarAcao).not.toHaveBeenCalled();
    // A ligação volta: o `remove` responde, o login apaga-se, a trava sai.
    mockBanco.largarRemove.forEach((l) => l());
    await esperar();
    expect(mockEventos).toEqual(["reauth", "caixa", "remove users/A", "deleteUser"]);
    expect(noBanco("users/A")).toBeUndefined();
    mockBanco.removeModo = "ok";
    mockAuth.user = { ...A };
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
  });

  it("sem resposta, um registo NOVO é recusado e nada aparece na árvore depois do `remove`", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.removeModo = "pendente";
    expect(await apagarContaNativa(SENHA, 0)).toBe("semResposta");
    // A espera fechou e a pessoa pode ir registar: o registo não entra na caixa nem vai ao banco.
    await expect(
      outbox.gravarPatch("A", { "despesasCorrentes/novo": { valor: 9 } }),
    ).rejects.toThrow(MSG_CONTA_A_APAGAR);
    await expect(outbox.gravarValor("A", "cfg/nome", "x")).rejects.toThrow(MSG_CONTA_A_APAGAR);
    expect(fila()).toEqual([]);
    mockBanco.largarRemove.forEach((l) => l());
    await esperar();
    expect(mockEventos.filter((e) => e.startsWith("update"))).toEqual([]);
    expect(noBanco("users/A")).toBeUndefined();
  });

  it("uma falha tardia mostra a frase, não regista e solta a trava", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    mockBanco.removeModo = "pendente";
    expect(await apagarContaNativa(SENHA, 0)).toBe("semResposta");
    mockBanco.rejeitarRemove.forEach((r) => r(new FirebaseError("PERMISSION_DENIED", "x")));
    await esperar();
    expect(mostrarToast).toHaveBeenLastCalledWith("Não foi possível concluir. Tente de novo.");
    expect(mockEventos).not.toContain("deleteUser");
    mockBanco.removeModo = "ok";
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
  });

  it("o servidor a recusar o `remove` a tempo: a frase, o login por apagar", async () => {
    mockBanco.removeModo = "recusa";
    expect(await apagarContaNativa(SENHA, 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível concluir. Tente de novo.");
    expect(mockEventos).not.toContain("deleteUser");
    expect(mockAuth.user).not.toBeNull();
  });

  it("dados apagados e `deleteUser` a falhar: a frase de sempre, a sessão fica, repetir conclui", async () => {
    encherCaixas();
    mockAuth.erroDelete = new FirebaseError("auth/network-request-failed", "caiu");
    expect(await apagarContaNativa(SENHA, 3)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith(expect.stringContaining(FRASE_DADOS));
    expect(mostrarToast).toHaveBeenCalledWith(
      "Os seus dados foram apagados, mas o login ainda existe. Tente apagar a conta outra vez para concluir.",
    );
    // Os dados e a caixa já se foram; a sessão continua aberta.
    expect(noBanco("users/A")).toBeUndefined();
    expect(fila()).toEqual([]);
    expect(mockAuth.user).not.toBeNull();
    expect(useAuthStore.getState().status).toBe("autenticado");
    // Repetir é seguro: apagar uma árvore vazia não faz mal e o login apaga-se.
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
    expect(mockAuth.user).toBeNull();
    expect(useAuthStore.getState().status).toBe("deslogado");
  });
});

describe("depois do sucesso, com o «deslogado» do Firebase", () => {
  it("o `esquecerConta` limpa os espelhos, o rascunho e o MMKV da conta; o tema e a conta B ficam", async () => {
    reiniciarMemoriaDeContas();
    await renderHook(() => useSessaoConta());
    await act(async () => useAuthStore.setState({ status: "autenticado", sessao: { ...A } }));
    expect(contaGuardada()).toBe("A");

    // Dados da conta A no ecrã e no disco: espelhos, rascunho da importação e o tema (do aparelho).
    await act(async () => {
      useReceitasStore.setState({
        itens: [{ id: "r1", descricao: "Salário", valor: 1000, data: "2026-11-01", fonte: "S" }],
        carregado: true,
      });
      useDespesasStore.setState({ carregado: true });
      useImportacaoStore.getState().setTexto("extrato da conta A");
    });
    storageDosEspelhos.setItem("finapp-tema", '{"state":{"modo":"escuro"},"version":0}');
    flushPersistencia();
    expect(storageDosEspelhos.getItem("finapp-receitas")).toContain("Salário");
    expect(storageDosEspelhos.getItem("finapp-importacao-rascunho")).toContain(
      "extrato da conta A",
    );

    encherCaixas();
    await act(async () => {
      expect(await apagarContaNativa(SENHA, 3)).toBe("feito");
    });
    flushPersistencia();

    // O «deslogado» veio do `deleteUser`, não de uma limpeza à mão.
    expect(useAuthStore.getState().status).toBe("deslogado");
    expect(useReceitasStore.getState()).toMatchObject({ itens: [], carregado: false });
    expect(useImportacaoStore.getState().texto).toBe("");
    for (const chave of CHAVES_DA_CONTA) expect(storageDosEspelhos.getItem(chave)).toBeNull();
    expect(contaGuardada()).toBeNull();
    expect(mockDisco("finapp-auth").size).toBe(0);
    // O tema é do aparelho e fica.
    expect(storageDosEspelhos.getItem("finapp-tema")).toContain("escuro");
    // OUTRA conta no mesmo disco fica intacta: a fila da conta B continua à espera.
    expect(fila("B")).toEqual([entrada("b1")]);
    expect(noBanco("users/B")).toEqual(CONTA_B);
    expect(noBanco("users/A")).toBeUndefined();
  });
});
