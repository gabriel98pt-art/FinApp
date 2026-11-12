// A escrita do Orçamento (P7c) pelos serviços verdadeiros, com só o ponto de escrita simulado: a
// terceira perna da prova de paridade (as outras duas são a web e a app nativa, que leem os MESMOS
// casos de `testes/casosOrcamentoEscrita.ts`). A pessoa escreve dígitos («12000» é 120,00): aqui
// convertem-se em cêntimos, passam por `montarTeto`/`montarTotal` (a lógica pura) e só então vão ao
// serviço da web. Cada caso dá o pacote esperado, escrito à mão. Um recusado não grava nada e não
// deixa ponto de desfazer.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { canonico } from "../testes/casosParcelasEscrita";
import {
  CASOS_ORCAMENTO_ESCRITA,
  CATEGORIAS_PROIBIDAS,
  contaDoCasoOrcamento,
  ENTRADAS_DIRETAS_RECUSADAS,
  type CasoOrcamento,
} from "../testes/casosOrcamentoEscrita";
import { montarApagarTeto, montarTeto, montarTotal } from "../utils/planeamento/montarOrcamento";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
const snapshot = vi.fn();
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: () => snapshot() }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>) => {
    pacotes.push(patch);
  },
}));

const { definirOrcamento, definirOrcamentoTotal } = await import("./cfgService");

const UID = "u1";

beforeEach(() => {
  pacotes.length = 0;
  snapshot.mockClear();
});

const emCentimos = (digitos: string | undefined): number | null =>
  digitos === undefined || digitos === "" ? null : Number(digitos);

/** O que a nativa faz depois de a pessoa carregar no botão: valida e, se passar, grava. */
async function aplicar(c: CasoOrcamento): Promise<string | null> {
  const { cfg } = contaDoCasoOrcamento(c.ajuste);
  const op = c.operacao;
  if (op.tipo === "criarTeto" || op.tipo === "editarTeto") {
    const r = montarTeto(
      op.categoria,
      // Editar sem mexer guarda o valor que lá estava.
      op.tipo === "editarTeto" && op.digitos === undefined
        ? (cfg.orcamentos[op.categoria] ?? null)
        : emCentimos(op.digitos),
      cfg,
      op.tipo === "criarTeto" ? "criar" : "editar",
    );
    if (!r.ok) return r.erro;
    await definirOrcamento(UID, r.categoria, r.valor);
    return null;
  }
  if (op.tipo === "apagarTeto") {
    const r = montarApagarTeto(op.categoria, cfg);
    if (!r.ok) return r.erro;
    await definirOrcamento(UID, op.categoria, null);
    return null;
  }
  const r = montarTotal(emCentimos(op.digitos));
  if (!r.ok) return r.erro;
  await definirOrcamentoTotal(UID, r.valor);
  return null;
}

describe("a escrita do Orçamento dá o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_ORCAMENTO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      expect(snapshot).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(snapshot).toHaveBeenCalledTimes(1);
  });
});

describe("valores que a interface nunca deixa escrever", () => {
  test.each(ENTRADAS_DIRETAS_RECUSADAS.map((e) => [e.nome, e] as const))("%s", (_nome, e) => {
    const { cfg } = contaDoCasoOrcamento();
    const r =
      e.alvo === "teto" ? montarTeto("Transporte", e.valor, cfg, "criar") : montarTotal(e.valor);
    expect(r).toEqual({ ok: false, erro: e.recusado });
  });
});

describe("o guarda do serviço: o nome da categoria vira parte do caminho", () => {
  const frase = "O nome da categoria tem . # $ [ ] ou barra; mude-o em Definições, Categorias.";

  test.each(CATEGORIAS_PROIBIDAS.map((n) => [n] as const))(
    "%s: recusa mesmo sem passar pela lógica, e nada grava",
    async (nome) => {
      await expect(definirOrcamento(UID, nome, 5000)).rejects.toThrow(frase);
      await expect(definirOrcamento(UID, nome, null)).rejects.toThrow(frase);
      expect(pacotes).toEqual([]);
      expect(snapshot).not.toHaveBeenCalled();
    },
  );

  test("uma categoria normal continua a gravar", async () => {
    await definirOrcamento(UID, "Casa e Jardim", 5000);
    expect(pacotes).toEqual([{ "cfg/orcamentos/Casa e Jardim": 5000 }]);
  });
});
