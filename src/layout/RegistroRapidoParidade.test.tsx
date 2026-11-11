// @vitest-environment jsdom

// Prova de paridade da P4a, lado da web: os casos de `testes/casosRegisto.ts` preenchem o formulário
// de verdade e o que chega ao ponto de escrita (`gravarValor` e `gravarPatch`, com o id fixo) tem de
// ser, byte a byte, o que a folha da app nativa grava com os mesmos casos
// (`movel/componentes/RegistoRapido.test.tsx`). Fica à parte de `RegistroRapido.test.tsx` porque
// aquele isola o serviço de lançamentos, e aqui o serviço corre a sério para se ver o pacote final.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DespesaCorrente, Receita } from "../types";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import { canonico, CASOS_REGISTO, ID_FIXO, type CasoRegisto } from "../testes/casosRegisto";
import { lista, veiculoVazio } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
/** Tudo o que chega ao ponto de escrita, como `{caminho: valor}`. */
const gravado: Record<string, unknown> = {};
vi.mock("../services/outbox", () => ({
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    gravado[caminho] = valor;
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>) => {
    Object.assign(gravado, patch);
  },
}));
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: vi.fn() }));
vi.mock("../services/veiculoService", () => ({
  criarCarga: vi.fn(),
  criarDespesaVeiculo: vi.fn(),
}));
vi.mock("../services/parcelasService", () => ({ criarParcela: vi.fn() }));

let estadoUi = {
  registroAberto: true,
  registroTipo: "despesa" as "despesa" | "receita",
  editandoId: null as string | null,
  abrirRegistro: vi.fn(),
  fecharRegistro: vi.fn(),
  abrirMenuRegistro: vi.fn(),
};
vi.mock("../stores/uiStore", () => ({
  useUiStore: Object.assign((s?: (e: unknown) => unknown) => (s ? s(estadoUi) : estadoUi), {
    getState: () => estadoUi,
  }),
}));
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista<DespesaCorrente>()),
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista<Receita>()),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) => s(veiculoVazio()),
}));
let cfg = CONFIG_PADRAO;
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
}));
vi.mock("../stores/toastStore", () => ({ mostrarToast: vi.fn() }));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const RegistroRapido = (await import("./RegistroRapido")).default;

beforeEach(() => {
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
  for (const k of Object.keys(gravado)) delete gravado[k];
});
afterEach(() => vi.useRealTimers());

/** Faz na folha o que a pessoa faz, pela ordem em que o formulário o pede. */
async function preencher(c: CasoRegisto) {
  cfg = {
    ...CONFIG_PADRAO,
    categoriasDespesa: c.categorias,
    fontesReceita: c.fontes,
    contasCartoes: c.contas,
  };
  estadoUi = { ...estadoUi, registroTipo: c.tipo };
  render(<RegistroRapido />);

  await userEvent.type(screen.getByLabelText(/Descrição/), c.descricao);
  await userEvent.type(screen.getByLabelText(/Quanto|Valor/i), c.digitos);

  if (c.data === "hoje") await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
  else if (c.data === "ontem") await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
  else {
    await userEvent.click(screen.getByRole("button", { name: /Escolher data/ }));
    const dia = Number(c.data.slice(8, 10));
    await userEvent.click(screen.getByRole("button", { name: `${dia} de julho de 2026` }));
  }

  if (c.etiqueta) {
    await userEvent.click(
      screen.getByRole("button", { name: c.tipo === "receita" ? /^Fonte/ : /^Categoria/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: c.etiqueta }));
  }
  if (c.conta) await userEvent.click(screen.getByRole("radio", { name: c.conta }));

  await userEvent.click(screen.getByRole("button", { name: "Registar" }));
}

describe("paridade do registo simples com a app nativa", () => {
  test.each(CASOS_REGISTO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await preencher(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeInTheDocument();
      expect(gravado).toEqual({});
      return;
    }
    await vi.waitFor(() => expect(Object.keys(gravado).length).toBeGreaterThan(0));
    expect(Object.keys(gravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(gravado)).toBe(canonico(c.esperado.pacote));
    expect(Object.keys(gravado)[0]).toContain(ID_FIXO);
  });
});
