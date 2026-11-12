// Caixa de saída: na nativa a gravação escreve-se no aparelho ANTES de ir ao servidor, só sai
// quando o servidor confirma (ou recusa em definitivo), reenvia-se por ordem e nunca duplica.
// Na web (sem caixa) tudo fica como era: um `update`/`set`/`remove` direto.

import { beforeEach, describe, expect, test, vi } from "vitest";
import {
  MSG_FILA_PENDENTE,
  MSG_CONTA_A_APAGAR,
  LIMITE_FILA_MS,
  LIMITE_LIGACAO_MS,
  LIMITE_RECONEXAO_MS,
} from "./outbox";
import { MSG_SEM_REDE } from "../utils/dados/erroDados";

type Chamada = { caminho: string; patch: Record<string, unknown>; fila: string | null };
/** O que está guardado no aparelho (sobrevive a «fechar a app»: não é reposto entre reimportações). */
let disco = new Map<string, string>();
/** Chaves que o aparelho recusa gravar (cheio). */
const chavesCheias = new Set<string>();
/** true = app nativa (com caixa); false = web/Capacitor. */
let comCaixa = true;
/** Cada `update`, com o conteúdo da fila de u1 NO MOMENTO da chamada. */
let chamadas: Chamada[] = [];
/** Estado do servidor simulado: caminho completo para valor. Reenviar não duplica porque escreve a mesma chave. */
let servidor: Record<string, unknown> = {};
let sdk: string[] = [];
let resposta: (patch: Record<string, unknown>) => Promise<void> = async () => {};
let sessao: string | null = "u1";
let aoRetomarCb: (() => void) | null = null;
let aoMudarLigacao: ((v: boolean) => void) | null = null;
let chave = 0;
const transacoes: string[] = [];

vi.mock("./plataformaOutbox", () => ({
  armazem: () =>
    comCaixa
      ? {
          getItem: (k: string) => disco.get(k) ?? null,
          setItem: (k: string, v: string) => {
            if (chavesCheias.has(k)) throw new Error("aparelho cheio");
            disco.set(k, v);
          },
          removeItem: (k: string) => void disco.delete(k),
        }
      : null,
  aoRetomar: (cb: () => void) => {
    aoRetomarCb = cb;
    return () => {
      aoRetomarCb = null;
    };
  },
}));
vi.mock("./firebase", () => ({
  db: {},
  auth: {
    get currentUser() {
      return sessao ? { uid: sessao } : null;
    },
  },
}));
vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: (r: { caminho: string }) => {
    const key = `k${++chave}`;
    return { caminho: `${r.caminho}/${key}`, key };
  },
  update: (r: { caminho: string }, patch: Record<string, unknown>) => {
    sdk.push("update");
    chamadas.push({ caminho: r.caminho, patch, fila: disco.get("finapp_outbox_u1") ?? null });
    return resposta(patch).then(() => {
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) delete servidor[`${r.caminho}/${k}`];
        else servidor[`${r.caminho}/${k}`] = v;
      }
    });
  },
  set: async (r: { caminho: string }, valor: unknown) => {
    sdk.push("set");
    servidor[r.caminho] = valor;
  },
  remove: async (r: { caminho: string }) => {
    sdk.push("remove");
    delete servidor[r.caminho];
  },
  runTransaction: async (r: { caminho: string }) => {
    transacoes.push(r.caminho);
  },
  onValue: (r: { caminho: string }, cb: (snap: { val: () => unknown }) => void) => {
    if (r.caminho === ".info/connected") aoMudarLigacao = (v) => cb({ val: () => v });
    return () => {
      aoMudarLigacao = null;
    };
  },
  goOffline: () => sdk.push("goOffline"),
  goOnline: () => sdk.push("goOnline"),
}));
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: vi.fn() }));
const registrarErro = vi.fn(async () => {});
vi.mock("./erroService", () => ({
  registrarErro: (...a: unknown[]) => registrarErro(...(a as [])),
}));
const mostrarToast = vi.fn();
vi.mock("../stores/toastStore", () => ({ mostrarToast: (...a: unknown[]) => mostrarToast(...a) }));

type Outbox = typeof import("./outbox");
let o: Outbox;

/** «Fecha e reabre a app»: módulos novos (memória vazia), o mesmo disco. */
async function reabrirApp(): Promise<Outbox> {
  vi.resetModules();
  aoRetomarCb = null;
  aoMudarLigacao = null;
  o = await import("./outbox");
  return o;
}

const recusa = () => Object.assign(new Error("PERMISSION_DENIED"), { code: "PERMISSION_DENIED" });
const semRede = () => Object.assign(new Error("UNAVAILABLE"), { code: "UNAVAILABLE" });
/** Um `update` que nunca responde (sem rede o RTDB deixa a promessa pendente). */
const pendente = () => new Promise<void>(() => {});
const caminhosDaFila = (uid = "u1") => o.lerFila(uid).map((e) => Object.keys(e.patch)[0]);
const enviados = () => chamadas.map((c) => Object.keys(c.patch)[0]);
const assentar = () => new Promise((r) => setTimeout(r, 0));
const RAIZ = "users/u1/fin_v5";

beforeEach(async () => {
  disco = new Map();
  chavesCheias.clear();
  comCaixa = true;
  chamadas = [];
  servidor = {};
  sdk = [];
  resposta = async () => {};
  sessao = "u1";
  chave = 0;
  transacoes.length = 0;
  registrarErro.mockClear();
  mostrarToast.mockClear();
  await reabrirApp();
});

describe("web e Capacitor (sem caixa): comportamento de sempre", () => {
  beforeEach(() => {
    comCaixa = false;
  });

  test("gravarPatch é um update direto na raiz, com o pacote tal e qual e nada no aparelho", async () => {
    const patch = { "receitas/r1": { valor: 1 }, "parcelas/p1/pagoPorMes/2026-08": true };
    await o.gravarPatch("u1", patch);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].caminho).toBe(RAIZ);
    expect(chamadas[0].patch).toBe(patch);
    expect(disco.size).toBe(0);
    expect(o.lerFila("u1")).toEqual([]);
  });

  test("com `sub`, o update vai ao ramo (como cfg e tvde/cfg sempre fizeram)", async () => {
    await o.gravarPatch("u1", { modoDiscreto: true }, "cfg");
    expect(chamadas[0].caminho).toBe(`${RAIZ}/cfg`);
    expect(chamadas[0].patch).toEqual({ modoDiscreto: true });
  });

  test("gravarValor é set; com null é remove", async () => {
    await o.gravarValor("u1", "receitas/r1", { valor: 1 });
    await o.gravarValor("u1", "receitas/r1", null);
    expect(sdk).toEqual(["set", "remove"]);
  });

  test("não valida nem copia: o SDK é que decide, como antes", async () => {
    await expect(o.gravarPatch("u1", { a: Number.NaN })).resolves.toBeUndefined();
    expect(Number.isNaN(chamadas[0].patch.a)).toBe(true);
  });

  test("exigirRede não faz nada, mesmo sem ligação", async () => {
    await expect(o.exigirRede("u1")).resolves.toBeUndefined();
  });

  test("apagar a caixa não faz nada", () => {
    expect(() => o.descartarCaixa("u1")).not.toThrow();
  });
});

describe("gravarPatch na nativa", () => {
  test("a entrada fica no aparelho ANTES de o update ser chamado", async () => {
    await o.gravarPatch("u1", { "receitas/r1": { valor: 100 } });
    const guardada = JSON.parse(chamadas[0].fila as string);
    expect(guardada).toHaveLength(1);
    expect(guardada[0].patch).toEqual({ "receitas/r1": { valor: 100 } });
    expect(chamadas[0].caminho).toBe(RAIZ);
  });

  test("com `sub`, as chaves guardadas e enviadas já são completas", async () => {
    await o.gravarPatch("u1", { modoDiscreto: true }, "cfg");
    expect(chamadas[0].patch).toEqual({ "cfg/modoDiscreto": true });
  });

  test("tira as chaves undefined do pacote", async () => {
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 }, "receitas/r2": undefined });
    expect(chamadas[0].patch).not.toHaveProperty("receitas/r2");
  });

  test("recusa o que o JSON deformaria (NaN viraria null, que APAGA no RTDB), sem guardar nada", () => {
    expect(() => o.gravarPatch("u1", { "receitas/r1": { valor: Number.NaN } })).toThrow(
      /inválidos/,
    );
    expect(() => o.gravarPatch("u1", { "receitas/r1": { nota: undefined } })).toThrow(/inválidos/);
    expect(() => o.gravarPatch("u1", { "receitas/r1": new Date() })).toThrow(/inválidos/);
    expect(disco.size).toBe(0);
    expect(chamadas).toHaveLength(0);
  });

  test("guarda uma cópia: mexer no objeto depois não altera o que ficou na caixa", async () => {
    resposta = pendente;
    const registo = { valor: 100 };
    void o.gravarPatch("u1", { "receitas/r1": registo });
    registo.valor = 999;
    expect(o.lerFila("u1")[0].patch).toEqual({ "receitas/r1": { valor: 100 } });
  });

  test("pacote vazio não cria entrada", async () => {
    await o.gravarPatch("u1", {});
    expect(o.lerFila("u1")).toEqual([]);
    expect(chamadas).toHaveLength(0);
  });

  test("confirmado pelo servidor: a entrada sai da caixa e o disco fica limpo", async () => {
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    expect(o.lerFila("u1")).toEqual([]);
    expect(disco.has("finapp_outbox_u1")).toBe(false);
  });

  test("sem resposta (sem rede): a entrada fica na caixa", async () => {
    resposta = pendente;
    void o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    await assentar();
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
  });

  test("falha de rede: a entrada fica e o erro volta a quem chamou", async () => {
    resposta = async () => {
      throw semRede();
    };
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow(
      "UNAVAILABLE",
    );
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
    expect(o.lerQuarentena("u1")).toEqual([]);
  });

  test("o aparelho recusa guardar: avisa e o envio segue em memória", async () => {
    comCaixa = true;
    const setItem = vi.spyOn(Map.prototype, "set").mockImplementationOnce(() => {
      throw new Error("cheio");
    });
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    setItem.mockRestore();
    expect(chamadas).toHaveLength(1);
    expect(mostrarToast).toHaveBeenCalledWith(expect.stringContaining("telemóvel"));
    expect(registrarErro).toHaveBeenCalled();
  });
});

describe("quarentena", () => {
  test("recusa definitiva com a sessão do dono: sai da fila para a quarentena (nada se apaga)", async () => {
    resposta = async () => {
      throw recusa();
    };
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow(
      "PERMISSION_DENIED",
    );
    expect(o.lerFila("u1")).toEqual([]);
    expect(o.lerQuarentena("u1").map((e) => e.patch)).toEqual([{ "receitas/r1": { valor: 1 } }]);
    // E sobrevive a fechar a app.
    await reabrirApp();
    expect(o.lerQuarentena("u1")).toHaveLength(1);
  });

  test("a quarentena não tem limite: nada se perde em silêncio", async () => {
    resposta = async () => {
      throw recusa();
    };
    for (let i = 0; i < 60; i++) {
      await o.gravarPatch("u1", { [`receitas/r${i}`]: { valor: i } }).catch(() => {});
    }
    expect(o.lerQuarentena("u1")).toHaveLength(60);
    expect(o.lerFila("u1")).toEqual([]);
  });

  test("permission_denied SEM a sessão do dono (saiu da conta): fica na fila, não vai para a quarentena", async () => {
    resposta = async () => {
      throw recusa();
    };
    sessao = null;
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow();
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
    expect(o.lerQuarentena("u1")).toEqual([]);
  });

  test("recusa tardia (sem ninguém à espera): regista o erro e avisa, e a entrada vai para a quarentena", async () => {
    resposta = async () => {
      throw recusa();
    };
    sessao = "u1";
    // Entrada deixada por uma sessão anterior.
    disco.set(
      "finapp_outbox_u1",
      JSON.stringify([{ id: "a", criadoEm: 1, patch: { "receitas/r1": { valor: 1 } } }]),
    );
    await reabrirApp();
    await o.reenviarPendentes("u1");
    expect(o.lerFila("u1")).toEqual([]);
    expect(o.lerQuarentena("u1")).toHaveLength(1);
    expect(registrarErro).toHaveBeenCalledTimes(1);
    expect(mostrarToast).toHaveBeenCalledTimes(1);
  });

  test("tentar de novo: a entrada recusada volta ao fim da fila, segue e sai da quarentena", async () => {
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    const [entrada] = o.lerQuarentena("u1");
    const avisos: number[] = [];
    const parar = o.aoMudarFila("u1", () => avisos.push(o.lerQuarentena("u1").length));
    resposta = async () => {};
    await o.recolocarDaQuarentena("u1", entrada.id);
    parar();
    expect(o.lerQuarentena("u1")).toEqual([]);
    expect(o.lerFila("u1")).toEqual([]);
    expect(servidor[`${RAIZ}/receitas/r1`]).toEqual({ valor: 1 });
    // A interface é avisada de cada mudança, também da quarentena.
    expect(avisos).toContain(0);
  });

  test("tentar de novo e ser recusada outra vez: volta à quarentena e avisa", async () => {
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    const [entrada] = o.lerQuarentena("u1");
    mostrarToast.mockClear();
    await o.recolocarDaQuarentena("u1", entrada.id);
    expect(o.lerQuarentena("u1").map((e) => e.id)).toEqual([entrada.id]);
    expect(o.lerFila("u1")).toEqual([]);
    expect(mostrarToast).toHaveBeenCalledTimes(1);
  });

  test("tentar de novo com o aparelho cheio: a entrada não sai da quarentena", async () => {
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    const [entrada] = o.lerQuarentena("u1");
    chavesCheias.add("finapp_outbox_u1");
    resposta = async () => {};
    await o.recolocarDaQuarentena("u1", entrada.id);
    expect(o.lerQuarentena("u1")).toHaveLength(1);
    expect(servidor[`${RAIZ}/receitas/r1`]).toBeUndefined();
  });

  test("descartar com o aparelho cheio: a entrada fica, devolve false e avisa", async () => {
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    await o.gravarPatch("u1", { "receitas/r2": { valor: 2 } }).catch(() => {});
    const [entrada] = o.lerQuarentena("u1");
    mostrarToast.mockClear();
    // O aparelho recusa escrever a lista que sobraria (guardar uma lista vazia é só apagar a chave).
    chavesCheias.add("finapp_outbox_quarentena_u1");
    expect(o.descartarDaQuarentena("u1", entrada.id)).toBe(false);
    expect(o.lerQuarentena("u1")).toHaveLength(2);
    expect(mostrarToast).toHaveBeenCalledWith(
      expect.stringContaining("continua na caixa de saída"),
    );
    chavesCheias.delete("finapp_outbox_quarentena_u1");
    expect(o.descartarDaQuarentena("u1", entrada.id)).toBe(true);
    expect(o.lerQuarentena("u1")).toHaveLength(1);
  });

  test("tentar de novo sem conseguir tirar da quarentena: não fica na fila E na quarentena", async () => {
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    await o.gravarPatch("u1", { "receitas/r2": { valor: 2 } }).catch(() => {});
    const [entrada, outra] = o.lerQuarentena("u1");
    mostrarToast.mockClear();
    resposta = async () => {};
    chavesCheias.add("finapp_outbox_quarentena_u1");
    expect(await o.recolocarDaQuarentena("u1", entrada.id)).toBe(false);
    // Fica só na quarentena: a fila foi desfeita e nada foi enviado.
    expect(o.lerFila("u1")).toEqual([]);
    expect(o.lerQuarentena("u1").map((e) => e.id)).toEqual([entrada.id, outra.id]);
    expect(servidor[`${RAIZ}/receitas/r1`]).toBeUndefined();
    expect(mostrarToast).toHaveBeenCalledTimes(1);
  });

  test("descartar tira só a entrada escolhida", async () => {
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    await o.gravarPatch("u1", { "receitas/r2": { valor: 2 } }).catch(() => {});
    const [primeira, segunda] = o.lerQuarentena("u1");
    let avisos = 0;
    const parar = o.aoMudarFila("u1", () => avisos++);
    o.descartarDaQuarentena("u1", primeira.id);
    parar();
    expect(o.lerQuarentena("u1").map((e) => e.id)).toEqual([segunda.id]);
    expect(avisos).toBe(1);
  });

  test("erro nosso, sem código do SDK (validação): é definitivo", async () => {
    resposta = async () => {
      throw new Error("chave inválida");
    };
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow();
    expect(o.lerQuarentena("u1")).toHaveLength(1);
  });
});

describe("fechar a app e reabrir", () => {
  test("um registo feito sem rede sobrevive ao fecho e chega UMA vez quando a rede volta", async () => {
    resposta = pendente;
    void o.gravarPatch("u1", { "despesasCorrentes/k1": { valor: 250, descricao: "Café" } });
    await assentar();
    expect(Object.keys(servidor)).toEqual([]);

    // A app fecha (a memória some; o disco fica) e reabre com rede.
    resposta = async () => {};
    chamadas = [];
    await reabrirApp();
    expect(o.lerFila("u1")).toHaveLength(1);
    const parar = o.iniciarReenvio("u1");
    await assentar();
    parar();

    expect(chamadas).toHaveLength(1);
    expect(servidor[`${RAIZ}/despesasCorrentes/k1`]).toEqual({ valor: 250, descricao: "Café" });
    expect(o.lerFila("u1")).toEqual([]);
    // Reabrir outra vez não reenvia o que já foi confirmado.
    chamadas = [];
    await reabrirApp();
    o.iniciarReenvio("u1")();
    await assentar();
    expect(chamadas).toHaveLength(0);
  });

  test("a ordem das gravações é a de entrada, também depois de reabrir", async () => {
    resposta = pendente;
    void o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    void o.gravarPatch("u1", { "receitas/r1": null });
    void o.gravarPatch("u1", { "receitas/r2": { valor: 2 } });
    await assentar();
    resposta = async () => {};
    chamadas = [];
    await reabrirApp();
    await o.reenviarPendentes("u1");
    expect(enviados()).toEqual(["receitas/r1", "receitas/r1", "receitas/r2"]);
    expect(chamadas.map((c) => c.patch["receitas/r1"])).toEqual([{ valor: 1 }, null, undefined]);
    // Criar e depois apagar: o registo NÃO ressuscita no reenvio.
    expect(servidor[`${RAIZ}/receitas/r1`]).toBeUndefined();
    expect(servidor[`${RAIZ}/receitas/r2`]).toEqual({ valor: 2 });
  });

  test("reenviar o mesmo pacote várias vezes dá o mesmo estado (idempotente)", async () => {
    resposta = pendente;
    void o.gravarPatch("u1", {
      "despesasCorrentes/k9": { valor: 10 },
      "parcelas/p1/pagoPorMes/2026-08": true,
    });
    await assentar();
    resposta = async () => {};
    await reabrirApp();
    await o.reenviarPendentes("u1");
    const depoisDoPrimeiro = JSON.stringify(servidor);
    // Simula um reenvio da mesma entrada (a confirmação perdeu-se).
    disco.set(
      "finapp_outbox_u1",
      JSON.stringify([
        {
          id: "x",
          criadoEm: 1,
          patch: { "despesasCorrentes/k9": { valor: 10 }, "parcelas/p1/pagoPorMes/2026-08": true },
        },
      ]),
    );
    await reabrirApp();
    await o.reenviarPendentes("u1");
    expect(JSON.stringify(servidor)).toBe(depoisDoPrimeiro);
    expect(Object.keys(servidor)).toHaveLength(2);
  });

  test("falha de rede intermitente: falha, fica, e o reenvio seguinte entrega", async () => {
    let tentativas = 0;
    resposta = async () => {
      if (++tentativas < 3) throw semRede();
    };
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow();
    await o.reenviarPendentes("u1");
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
    await o.reenviarPendentes("u1");
    expect(o.lerFila("u1")).toEqual([]);
    expect(servidor[`${RAIZ}/receitas/r1`]).toEqual({ valor: 1 });
    expect(o.lerQuarentena("u1")).toEqual([]);
  });

  test("um pendente velho vai antes de uma gravação nova (nunca a pisa)", async () => {
    disco.set(
      "finapp_outbox_u1",
      JSON.stringify([{ id: "velha", criadoEm: 1, patch: { "receitas/r1": { valor: 1 } } }]),
    );
    await reabrirApp();
    await o.gravarPatch("u1", { "receitas/r1": { valor: 2 } });
    expect(chamadas.map((c) => c.patch["receitas/r1"])).toEqual([{ valor: 1 }, { valor: 2 }]);
    expect(servidor[`${RAIZ}/receitas/r1`]).toEqual({ valor: 2 });
  });

  test("conteúdo estragado no disco não rebenta: lê-se como fila vazia", async () => {
    disco.set("finapp_outbox_u1", "{isto não é json");
    expect(o.lerFila("u1")).toEqual([]);
    expect(registrarErro).toHaveBeenCalled();
    disco.set("finapp_outbox_u1", JSON.stringify([{ id: 1 }, "x", null]));
    expect(o.lerFila("u1")).toEqual([]);
  });
});

describe("troca de conta", () => {
  const entrada = (id: string, caminho: string) => ({
    id,
    criadoEm: 1,
    patch: { [caminho]: { valor: 1 } },
  });

  test("a fila da conta A fica guardada quando entra a conta B, e B nunca a envia", async () => {
    disco.set("finapp_outbox_A", JSON.stringify([entrada("a1", "receitas/rA")]));
    sessao = "B";
    await reabrirApp();
    const parar = o.iniciarReenvio("B");
    await o.reenviarPendentes("A");
    await assentar();
    parar();
    expect(chamadas).toHaveLength(0);
    expect(o.lerFila("A")).toHaveLength(1);
    expect(o.lerFila("B")).toEqual([]);
  });

  test("a gravação da conta B não toca na fila da A", async () => {
    disco.set("finapp_outbox_A", JSON.stringify([entrada("a1", "receitas/rA")]));
    sessao = "B";
    await reabrirApp();
    await o.gravarPatch("B", { "receitas/rB": { valor: 2 } });
    expect(chamadas.map((c) => c.caminho)).toEqual(["users/B/fin_v5"]);
    expect(o.lerFila("A").map((e) => e.id)).toEqual(["a1"]);
  });

  test("ao voltar a entrar na conta A, os pacotes da A seguem para a A", async () => {
    disco.set("finapp_outbox_A", JSON.stringify([entrada("a1", "receitas/rA")]));
    sessao = "A";
    await reabrirApp();
    o.iniciarReenvio("A")();
    await assentar();
    expect(chamadas.map((c) => c.caminho)).toEqual(["users/A/fin_v5"]);
    expect(o.lerFila("A")).toEqual([]);
  });

  test("sem sessão nenhuma, nada se envia e nada se perde", async () => {
    disco.set("finapp_outbox_A", JSON.stringify([entrada("a1", "receitas/rA")]));
    sessao = null;
    await reabrirApp();
    await o.reenviarPendentes("A");
    expect(chamadas).toHaveLength(0);
    expect(o.lerFila("A")).toHaveLength(1);
  });

  test("apagar a conta limpa a fila e a quarentena dessa conta, e só dessa", async () => {
    disco.set("finapp_outbox_A", JSON.stringify([entrada("a1", "receitas/rA")]));
    disco.set("finapp_outbox_quarentena_A", JSON.stringify([entrada("a2", "receitas/rQ")]));
    disco.set("finapp_outbox_B", JSON.stringify([entrada("b1", "receitas/rB")]));
    o.descartarCaixa("A");
    expect(o.lerFila("A")).toEqual([]);
    expect(o.lerQuarentena("A")).toEqual([]);
    expect(o.lerFila("B")).toHaveLength(1);
  });
});

describe("apagar a conta: depois de descartarCaixa nada mais é gravado", () => {
  test("gravarPatch, gravarValor e exigirRede recusam com a frase e a fila não cresce", async () => {
    o.descartarCaixa("u1");
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow(
      MSG_CONTA_A_APAGAR,
    );
    await expect(o.gravarValor("u1", "receitas/r2", { valor: 1 })).rejects.toThrow(
      MSG_CONTA_A_APAGAR,
    );
    await expect(o.exigirRede("u1")).rejects.toThrow(MSG_CONTA_A_APAGAR);
    expect(o.lerFila("u1")).toEqual([]);
    expect(chamadas).toHaveLength(0);
  });

  test("reenviarPendentes não faz nada", async () => {
    o.descartarCaixa("u1");
    disco.set("finapp_outbox_u1", JSON.stringify([{ id: "x", criadoEm: 1, patch: { "a/b": 1 } }]));
    await o.reenviarPendentes("u1");
    expect(chamadas).toHaveLength(0);
  });

  test("também recusa na web (sem caixa)", async () => {
    comCaixa = false;
    o.descartarCaixa("u1");
    await expect(o.gravarPatch("u1", { a: 1 })).rejects.toThrow(MSG_CONTA_A_APAGAR);
    await expect(o.gravarValor("u1", "a", 1)).rejects.toThrow(MSG_CONTA_A_APAGAR);
    await expect(o.exigirRede("u1")).rejects.toThrow(MSG_CONTA_A_APAGAR);
    expect(sdk).toEqual([]);
  });

  test("libertarEscritas volta a deixar gravar", async () => {
    o.descartarCaixa("u1");
    o.libertarEscritas("u1");
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    expect(chamadas).toHaveLength(1);
  });

  test("outra conta não é afetada", async () => {
    o.descartarCaixa("u1");
    sessao = "u2";
    await o.gravarPatch("u2", { "receitas/r1": { valor: 1 } });
    expect(chamadas.map((c) => c.caminho)).toEqual(["users/u2/fin_v5"]);
  });

  test("reabrir a app limpa o bloqueio (memória só)", async () => {
    o.descartarCaixa("u1");
    await reabrirApp();
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    expect(chamadas).toHaveLength(1);
  });
});

describe("avisos da fila e reenvio", () => {
  test("aoMudarFila avisa quando grava e quando confirma, e um ouvinte que lança não estraga nada", async () => {
    const contagens: number[] = [];
    const parar = o.aoMudarFila("u1", () => contagens.push(o.contarPendentes("u1")));
    o.aoMudarFila("u1", () => {
      throw new Error("ouvinte com erro");
    });
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    parar();
    expect(contagens).toEqual([1, 0]);
    expect(servidor[`${RAIZ}/receitas/r1`]).toEqual({ valor: 1 });
  });

  test("voltar ao primeiro plano com pendentes reinicia a ligação e reenvia", async () => {
    resposta = pendente;
    void o.gravarPatch("u1", { "receitas/r1": { valor: 1 } });
    await assentar();
    resposta = async () => {};
    await reabrirApp();
    const parar = o.iniciarReenvio("u1");
    await assentar();
    sdk = [];
    // Reabrir já reenviou e confirmou; guarda outra entrada para o regresso ao primeiro plano.
    disco.set(
      "finapp_outbox_u1",
      JSON.stringify([{ id: "z", criadoEm: 1, patch: { "receitas/r2": { valor: 2 } } }]),
    );
    aoRetomarCb?.();
    await assentar();
    parar();
    expect(sdk.slice(0, 2)).toEqual(["goOffline", "goOnline"]);
    expect(servidor[`${RAIZ}/receitas/r2`]).toEqual({ valor: 2 });
  });

  test("quando a ligação ao banco volta, o que ficou para trás por uma falha passageira segue", async () => {
    let tentativas = 0;
    resposta = async () => {
      if (++tentativas === 1) throw semRede();
    };
    const parar = o.iniciarReenvio("u1");
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow();
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
    aoMudarLigacao?.(false);
    await assentar();
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
    aoMudarLigacao?.(true);
    await assentar();
    parar();
    expect(o.lerFila("u1")).toEqual([]);
    expect(servidor[`${RAIZ}/receitas/r1`]).toEqual({ valor: 1 });
  });

  test("regresso ao primeiro plano sem pendentes não mexe na ligação", async () => {
    const parar = o.iniciarReenvio("u1");
    sdk = [];
    aoRetomarCb?.();
    await assentar();
    parar();
    expect(sdk).toEqual([]);
  });

  test("reconectarAgora não fica preso numa entrada que o servidor não confirma", async () => {
    vi.useFakeTimers();
    try {
      disco.set(
        "finapp_outbox_u1",
        JSON.stringify([{ id: "z", criadoEm: 1, patch: { "receitas/r2": { valor: 2 } } }]),
      );
      resposta = pendente;
      const espera = o.reconectarAgora("u1");
      await vi.advanceTimersByTimeAsync(LIMITE_RECONEXAO_MS);
      await expect(espera).resolves.toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("operações fora da fila: exigirRede", () => {
  test("sem ligação: recusa com a mensagem clara, passado o tempo de espera", async () => {
    vi.useFakeTimers();
    try {
      const parar = o.iniciarReenvio("u1");
      aoMudarLigacao?.(false);
      const espera = o.exigirRede("u1");
      const resultado = expect(espera).rejects.toThrow(MSG_SEM_REDE);
      await vi.advanceTimersByTimeAsync(LIMITE_LIGACAO_MS);
      await resultado;
      parar();
    } finally {
      vi.useRealTimers();
    }
  });

  test("ligação que chega durante a espera deixa passar", async () => {
    const parar = o.iniciarReenvio("u1");
    const espera = o.exigirRede("u1");
    aoMudarLigacao?.(true);
    await expect(espera).resolves.toBeUndefined();
    parar();
  });

  test("com ligação mas pacotes por enviar: espera que esvaziem, e recusa se não esvaziarem", async () => {
    vi.useFakeTimers();
    try {
      resposta = pendente;
      const parar = o.iniciarReenvio("u1");
      aoMudarLigacao?.(true);
      void o.gravarPatch("u1", { "fundos/f1": { nome: "Férias" } });
      const espera = o.exigirRede("u1");
      const resultado = expect(espera).rejects.toThrow(MSG_FILA_PENDENTE);
      await vi.advanceTimersByTimeAsync(LIMITE_FILA_MS);
      await resultado;
      parar();
    } finally {
      vi.useRealTimers();
    }
  });

  test("com ligação e fila vazia passa", async () => {
    const parar = o.iniciarReenvio("u1");
    aoMudarLigacao?.(true);
    await expect(o.exigirRede("u1")).resolves.toBeUndefined();
    parar();
  });

  test("a fila de OUTRA conta não bloqueia", async () => {
    disco.set(
      "finapp_outbox_A",
      JSON.stringify([{ id: "a", criadoEm: 1, patch: { "receitas/r": { valor: 1 } } }]),
    );
    const parar = o.iniciarReenvio("u1");
    aoMudarLigacao?.(true);
    await expect(o.exigirRede("u1")).resolves.toBeUndefined();
    parar();
  });

  test("contribuirFundo sem rede recusa e não chega a somar", async () => {
    vi.useFakeTimers();
    try {
      const { contribuirFundo } = await import("./fundosService");
      const parar = o.iniciarReenvio("u1");
      aoMudarLigacao?.(false);
      const feito = expect(
        contribuirFundo("u1", { id: "f1", nome: "Férias", alvo: 1000, atual: 0 }, 500),
      ).rejects.toThrow(MSG_SEM_REDE);
      await vi.advanceTimersByTimeAsync(LIMITE_LIGACAO_MS);
      await feito;
      expect(transacoes).toEqual([]);
      parar();
    } finally {
      vi.useRealTimers();
    }
  });

  test("contribuirFundo com rede soma uma vez", async () => {
    const { contribuirFundo } = await import("./fundosService");
    const parar = o.iniciarReenvio("u1");
    aoMudarLigacao?.(true);
    await contribuirFundo("u1", { id: "f1", nome: "Férias", alvo: 1000, atual: 0 }, 500);
    expect(transacoes).toEqual([`${RAIZ}/fundos/f1/atual`]);
    parar();
  });
});

describe("serviços através da caixa", () => {
  test("criar uma despesa sem rede: o id nasce no telemóvel e o reenvio usa o MESMO id", async () => {
    resposta = pendente;
    const { criarDespesa } = await import("./lancamentosService");
    const promessa = criarDespesa("u1", {
      descricao: "Café",
      valor: 250,
      data: "2026-08-02",
      categoria: "Alimentação",
      nota: undefined,
    });
    void promessa.catch(() => {});
    await assentar();
    const [pendenteNaFila] = o.lerFila("u1");
    expect(Object.keys(pendenteNaFila.patch)).toEqual(["despesasCorrentes/k1"]);
    // O registo guardado não leva a chave `nota` (sem undefined).
    expect(pendenteNaFila.patch["despesasCorrentes/k1"]).toEqual({
      descricao: "Café",
      valor: 250,
      data: "2026-08-02",
      categoria: "Alimentação",
    });

    // Fecha e reabre com rede, DUAS vezes: o registo existe uma só vez no servidor.
    resposta = async () => {};
    await reabrirApp();
    await o.reenviarPendentes("u1");
    await reabrirApp();
    await o.reenviarPendentes("u1");
    const registos = Object.keys(servidor).filter((k) => k.includes("/despesasCorrentes/"));
    expect(registos).toEqual([`${RAIZ}/despesasCorrentes/k1`]);
  });

  const pagamento = {
    cartao: "Gold",
    mes: "2026-08",
    valor: 10000,
    de: "Conta",
    pagamentosAtuais: [],
    devido: 10000,
    parcelas: [],
  };

  test("pagar uma fatura sem rede é recusado com aviso e NÃO entra na fila", async () => {
    vi.useFakeTimers();
    try {
      const { pagarFatura } = await import("./faturaService");
      const parar = o.iniciarReenvio("u1");
      aoMudarLigacao?.(false);
      const feito = expect(pagarFatura("u1", pagamento)).rejects.toThrow(MSG_SEM_REDE);
      await vi.advanceTimersByTimeAsync(LIMITE_LIGACAO_MS);
      await feito;
      expect(o.lerFila("u1")).toEqual([]);
      expect(chamadas).toHaveLength(0);
      parar();
    } finally {
      vi.useRealTimers();
    }
  });

  test("com rede, pagar a fatura escreve direto num só update, sem passar pela fila", async () => {
    const { pagarFatura, removerPagamentoFatura, reabrirFatura } = await import("./faturaService");
    const parar = o.iniciarReenvio("u1");
    aoMudarLigacao?.(true);
    await pagarFatura("u1", pagamento);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].fila).toBeNull();
    const chaves = Object.keys(chamadas[0].patch);
    expect(chaves).toContain("cfg/faturasPagas/Gold/2026-08");
    expect(chaves.some((c) => c.startsWith("despesasCorrentes/"))).toBe(true);
    // Remover e reabrir seguem a mesma regra (a lista de pagamentos grava-se inteira).
    await removerPagamentoFatura(
      "u1",
      "Gold",
      "2026-08",
      { id: "p", data: "2026-08-01", valor: 1 },
      [],
      1,
      [],
      [],
    );
    await reabrirFatura("u1", "Gold", "2026-08", [], [], []);
    expect(chamadas.every((c) => c.fila === null)).toBe(true);
    expect(o.lerFila("u1")).toEqual([]);
    parar();
  });

  test("na web pagar a fatura é o update de sempre, sem exigir nada", async () => {
    comCaixa = false;
    const { pagarFatura } = await import("./faturaService");
    await pagarFatura("u1", pagamento);
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].caminho).toBe(RAIZ);
  });

  test("desfazer um registo ainda por enviar: o registo não volta quando for reenviado", async () => {
    resposta = pendente;
    const { criarReceita } = await import("./lancamentosService");
    const { restaurarEstado } = await import("./historicoService");
    void criarReceita("u1", {
      descricao: "Prémio",
      valor: 5000,
      data: "2026-08-01",
      fonte: "X",
    }).catch(() => {});
    await assentar();
    // O estado antes do registo: receitas vazias. O estado «atual» (stores) já tem o registo.
    const { useReceitasStore } = await import("../stores/lancamentosStore");
    useReceitasStore.setState({
      itens: [{ id: "k1", descricao: "Prémio", valor: 5000, data: "2026-08-01", fonte: "X" }],
    });
    void restaurarEstado("u1", JSON.stringify({ receitas: {} })).catch(() => {});
    await assentar();
    expect(caminhosDaFila()).toEqual(["receitas/k1", "receitas/k1"]);
    expect(o.lerFila("u1")[1].patch).toEqual({ "receitas/k1": null });

    resposta = async () => {};
    await reabrirApp();
    await o.reenviarPendentes("u1");
    expect(servidor[`${RAIZ}/receitas/k1`]).toBeUndefined();
  });

  test("desfazer envia só o que mudou, nunca domínios inteiros", async () => {
    resposta = async () => {};
    const { restaurarEstado, capturarEstadoAtual } = await import("./historicoService");
    const { useReceitasStore } = await import("../stores/lancamentosStore");
    useReceitasStore.setState({
      itens: [
        { id: "r1", descricao: "A", valor: 100, data: "2026-08-01", fonte: "X" },
        { id: "r2", descricao: "B", valor: 200, data: "2026-08-01", fonte: "X" },
      ],
    });
    const antes = JSON.parse(capturarEstadoAtual());
    antes.receitas.r2.valor = 999;
    await restaurarEstado("u1", JSON.stringify(antes));
    expect(chamadas).toHaveLength(1);
    expect(chamadas[0].patch).toEqual({ "receitas/r2/valor": 999 });
  });
});

describe("quarentena que não se consegue guardar", () => {
  test("a entrada recusada NÃO sai da fila se a quarentena não ficou guardada", async () => {
    chavesCheias.add("finapp_outbox_quarentena_u1");
    resposta = async () => {
      throw recusa();
    };
    await expect(o.gravarPatch("u1", { "receitas/r1": { valor: 1 } })).rejects.toThrow(
      "PERMISSION_DENIED",
    );
    expect(caminhosDaFila()).toEqual(["receitas/r1"]);
    expect(o.lerQuarentena("u1")).toEqual([]);
    expect(registrarErro).toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledWith(expect.stringContaining("recusado"));
  });

  test("libertado o espaço, o reenvio põe-na em quarentena e só então sai da fila", async () => {
    chavesCheias.add("finapp_outbox_quarentena_u1");
    resposta = async () => {
      throw recusa();
    };
    await o.gravarPatch("u1", { "receitas/r1": { valor: 1 } }).catch(() => {});
    chavesCheias.clear();
    await o.reenviarPendentes("u1");
    expect(o.lerFila("u1")).toEqual([]);
    expect(o.lerQuarentena("u1")).toHaveLength(1);
  });
});

describe("caixa ilegível: nada se perde em silêncio", () => {
  test("JSON estragado: o texto original fica numa cópia antes de a gravação seguinte o sobrescrever", async () => {
    disco.set("finapp_outbox_u1", '[{"id":"a","criadoEm":1,"patch":{"x":1}}, estragado');
    await o.gravarPatch("u1", { "receitas/r2": { valor: 2 } });
    const copias = o.lerCopiasBrutas("u1");
    expect(copias).toHaveLength(1);
    expect(copias[0].bruto).toContain("estragado");
    expect(copias[0].chave).toBe("finapp_outbox_u1");
    // Várias leituras seguidas não repetem a cópia nem o relatório de erro.
    o.lerFila("u1");
    o.lerFila("u1");
    expect(o.lerCopiasBrutas("u1")).toHaveLength(1);
  });

  test("entradas inválidas no meio de válidas: as válidas ficam, o original guarda-se", () => {
    const original = JSON.stringify([
      { id: "a", criadoEm: 1, patch: { "receitas/r1": { valor: 1 } } },
      { id: 7 },
    ]);
    disco.set("finapp_outbox_u1", original);
    expect(o.lerFila("u1").map((e) => e.id)).toEqual(["a"]);
    expect(o.lerCopiasBrutas("u1").map((c) => c.bruto)).toEqual([original]);
  });

  test("apagar a conta apaga também as cópias", () => {
    disco.set("finapp_outbox_u1", "lixo");
    o.lerFila("u1");
    expect(o.lerCopiasBrutas("u1")).toHaveLength(1);
    o.descartarCaixa("u1");
    expect(o.lerCopiasBrutas("u1")).toEqual([]);
  });
});

describe("troca de conta no mesmo processo (sem reabrir a app)", () => {
  test("o envio de A ainda pendente não passa para B, e confirma em A quando o servidor responder", async () => {
    let confirmarA: () => void = () => {};
    resposta = (patch) =>
      "receitas/rA" in patch ? new Promise<void>((r) => (confirmarA = r)) : Promise.resolve();
    void o.gravarPatch("u1", { "receitas/rA": { valor: 1 } });
    await assentar();
    expect(chamadas).toHaveLength(1);

    // Sai a conta A e entra a B, sem fechar a app.
    sessao = "u2";
    await o.gravarPatch("u2", { "receitas/rB": { valor: 2 } });
    expect(chamadas.map((c) => c.caminho)).toEqual(["users/u1/fin_v5", "users/u2/fin_v5"]);
    expect(caminhosDaFila("u2")).toEqual([]);
    expect(caminhosDaFila("u1")).toEqual(["receitas/rA"]);

    // Reenviar a A com a sessão da B não envia nada.
    await o.reenviarPendentes("u1");
    expect(chamadas).toHaveLength(2);

    // O servidor acaba por confirmar o envio original de A: sai da fila de A, e só dela.
    confirmarA();
    await assentar();
    expect(o.lerFila("u1")).toEqual([]);
    expect(servidor[`${RAIZ}/receitas/rA`]).toEqual({ valor: 1 });
    expect(servidor["users/u2/fin_v5/receitas/rB"]).toEqual({ valor: 2 });
  });

  test("se o envio de A for recusado já com a sessão da B, a entrada de A fica na fila (não é da B)", async () => {
    let falharA: (e: Error) => void = () => {};
    resposta = (patch) =>
      "receitas/rA" in patch ? new Promise<void>((_, rej) => (falharA = rej)) : Promise.resolve();
    const envioA = o.gravarPatch("u1", { "receitas/rA": { valor: 1 } }).catch(() => {});
    await assentar();
    sessao = "u2";
    falharA(recusa());
    await envioA;
    expect(caminhosDaFila("u1")).toEqual(["receitas/rA"]);
    expect(o.lerQuarentena("u1")).toEqual([]);
  });
});
