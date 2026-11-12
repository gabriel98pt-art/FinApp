// A escrita das Cores do aplicativo (P9c) pelos serviços verdadeiros (`definirCorApp`), com só o
// ponto de escrita simulado: a terceira perna da prova de paridade (as outras duas são a web e a app
// nativa, que leem os MESMOS casos de `testes/casosCoresApp.ts`). O pacote esperado está escrito à
// mão em cada caso.
//
// Limite desta perna, a «lógica»: a função `aplicar` repete aqui dentro o que o código nativo faz
// (validar com os fundos do tema e chamar o serviço), por isso só prova `cfgService` e
// `montarDefinicoes`. NÃO prova o painel nem a nativa: essa prova é a das outras duas pernas.

import { beforeEach, describe, expect, test, vi } from "vitest";
import type { TokenCorApp } from "../types";
import { canonico } from "../testes/casosParcelasEscrita";
import { CASOS_ESCRITA_CORES_APP, type CasoEscritaCoresApp } from "../testes/casosCoresApp";
import { montarCorApp } from "../utils/dados/montarDefinicoes";

vi.mock("./firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
const snapshotHistorico = vi.hoisted(() => vi.fn());
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico }));
vi.mock("./outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub = "") => {
    pacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
  },
}));

const { definirCorApp } = await import("./cfgService");

const UID = "u1";
// Os dois fundos de cartão de cada tema (`--s1` e `--s2` de `tokens.css`).
const FUNDOS = { dark: ["#2a201a", "#332820"], light: ["#fffaf5", "#f4eadf"] } as const;

beforeEach(() => {
  pacotes.length = 0;
  snapshotHistorico.mockClear();
});

/** O que a nativa faz depois de a pessoa tocar: valida e, se passar, grava. */
async function aplicar(c: CasoEscritaCoresApp): Promise<string | null> {
  const fundos = c.modo === "dark" ? FUNDOS.dark : FUNDOS.light;
  const r = montarCorApp(c.modo, c.token, c.cor, fundos);
  if (!r.ok) return r.erro;
  await definirCorApp(UID, c.modo as "dark" | "light", c.token as TokenCorApp, r.valor);
  return null;
}

describe("a escrita das Cores do aplicativo dá o pacote esperado, escrito à mão, em cada caso", () => {
  test.each(CASOS_ESCRITA_CORES_APP.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const recusa = await aplicar(c);
    if ("recusado" in c.esperado) {
      expect(recusa).toBe(c.esperado.recusado);
      expect(pacotes).toEqual([]);
      expect(snapshotHistorico).not.toHaveBeenCalled();
      return;
    }
    expect(recusa).toBeNull();
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM valor absoluto de uma folha: nunca a `coresApp` inteira nem a `cfg`.
    expect(Object.keys(pacotes[0])).toHaveLength(1);
    // Deixa UM ponto de desfazer (o serviço, como na web).
    expect(snapshotHistorico).toHaveBeenCalledTimes(1);
  });
});
