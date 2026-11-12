// A escrita dos Fundos (P7d) pelos serviços verdadeiros, com só o ponto de escrita e o servidor da
// soma simulados: a terceira perna da prova de paridade (as outras duas são a web e a app nativa, que
// leem os MESMOS casos de `testes/casosFundosEscrita.ts`). A pessoa escreve dígitos («300000» é
// 3000,00): aqui convertem-se em cêntimos, passam por `montarFundo`/`montarContribuicao` (a lógica
// pura) e só então vão ao serviço da web. Cada caso dá o pacote ou o valor final esperado, escrito à
// mão. Um recusado não grava nada e não deixa ponto de desfazer.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { canonico } from "../testes/casosParcelasEscrita";
import {
  CASOS_FUNDOS_ESCRITA,
  contaDoCasoFundos,
  ENTRADAS_DIRETAS_RECUSADAS,
  servidorDaConta,
  type CasoFundo,
} from "../testes/casosFundosEscrita";
import { montarContribuicao, montarFundo } from "../utils/planeamento/montarFundo";

let servidor = servidorDaConta();
let chaves = 0;
/** As funções de transação que o serviço entregou ao SDK (para as reexecutar, como ele faz). */
const atualizadores: ((atual: number | null) => number)[] = [];
vi.mock("./firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: `ID_${++chaves}` }),
  runTransaction: (r: { caminho: string }, f: (v: number | null) => number) => {
    atualizadores.push(f);
    return servidor.runTransaction(r.caminho, f);
  },
}));
const pacotes: Record<string, unknown>[] = [];
const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
}));

const { criarFundo, contribuirFundo, removerFundo } = await import("./fundosService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
  atualizadores.length = 0;
  chaves = 0;
  servidor = servidorDaConta();
  snapshot.mockClear();
});

const emCentimos = (digitos: string | undefined): number | null =>
  digitos === undefined || digitos === "" ? null : Number(digitos);

/** O que a nativa faz depois de a pessoa carregar no botão: valida e, se passar, grava. */
async function aplicar(c: CasoFundo): Promise<string | null> {
  const op = c.operacao;
  if (op.tipo === "criar") {
    const r = montarFundo({ nome: op.nome, alvo: emCentimos(op.digitos), prazo: op.prazo ?? "" });
    if (!r.ok) return r.erro;
    await criarFundo(UID, r.dados);
    return null;
  }
  if (op.tipo === "apagar") {
    await removerFundo(UID, op.id);
    return null;
  }
  const fundo = contaDoCasoFundos().fundos.find((f) => f.id === op.id)!;
  for (const digitos of op.valores) {
    const r = montarContribuicao(emCentimos(digitos));
    if (!r.ok) return r.erro;
    await contribuirFundo(UID, fundo, r.valor);
  }
  return null;
}

describe("a escrita dos Fundos dá o resultado esperado, escrito à mão, em cada caso", () => {
  // O duplo toque é do ecrã (o botão desliga-se): os serviços não o veem.
  test.each(
    CASOS_FUNDOS_ESCRITA.filter((c) => !c.soNasInterfaces).map((c) => [c.nome, c] as const),
  )("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      expect(servidor.transacoes).toEqual([]);
      expect(snapshot).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    if ("pacote" in c.esperado) {
      expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
      // UM ponto de desfazer por operação.
      expect(snapshot).toHaveBeenCalledTimes(1);
      return;
    }
    const { caminho, valorFinal, transacoes } = c.esperado.contribuicao;
    expect(canonico({ caminho, valorFinal: servidor.valores[caminho] })).toBe(
      canonico({ caminho, valorFinal }),
    );
    expect(servidor.transacoes).toHaveLength(transacoes);
    // Um ponto de desfazer por contribuição, e nada vai à caixa.
    expect(snapshot).toHaveBeenCalledTimes(transacoes);
    expect(pacotes).toEqual([]);
  });
});

describe("entradas que a interface nunca deixa escrever", () => {
  test.each(ENTRADAS_DIRETAS_RECUSADAS.map((e) => [e.nome, e] as const))("%s", (_nome, e) => {
    const r = "fundo" in e ? montarFundo(e.fundo) : montarContribuicao(e.contribuicao);
    expect(r).toEqual({ ok: false, erro: e.recusado });
  });
});

describe("a soma é do servidor: duas contribuições seguidas não se pisam", () => {
  test("a segunda parte do valor que a primeira deixou, e não do que o ecrã via", async () => {
    // Os dois pedidos partem do MESMO fundo velho (atual 100,00), como no duplo toque ou em dois
    // aparelhos: a transação soma sobre o servidor, por isso nada se perde.
    const velho = contaDoCasoFundos().fundos[0];
    await Promise.all([contribuirFundo(UID, velho, 2500), contribuirFundo(UID, velho, 1)]);
    expect(servidor.valores["fundos/F1/atual"]).toBe(12501);
  });

  test("um fundo ainda sem valor no servidor soma a partir de zero", async () => {
    await contribuirFundo(UID, { id: "F9", nome: "Novo", alvo: 100, atual: 0 }, 700);
    expect(servidor.valores["fundos/F9/atual"]).toBe(700);
  });

  test("o SDK pode reexecutar a função da transação: a mesma entrada dá sempre o mesmo resultado", async () => {
    // Num conflito de escrita o SDK volta a chamar a função com o valor mais recente. Se ela guardasse
    // estado (por exemplo um total que cresce a cada chamada), a segunda chamada somaria a mais.
    await contribuirFundo(UID, contaDoCasoFundos().fundos[0], 2500);
    expect(atualizadores).toHaveLength(1);
    const [soma] = atualizadores;
    expect([soma(10000), soma(10000)]).toEqual([12500, 12500]);
    expect([soma(null), soma(null)]).toEqual([2500, 2500]);
    // Intercalar entradas diferentes também não deixa rasto.
    expect([soma(7), soma(10000), soma(7)]).toEqual([2507, 12500, 2507]);
  });
});
