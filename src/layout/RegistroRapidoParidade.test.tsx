// @vitest-environment jsdom

// Prova de paridade da P4a (e da edição e do apagar, P4b), lado da web: os casos de `testes/casosRegisto.ts` preenchem o formulário
// de verdade e o que chega ao ponto de escrita (`gravarValor` e `gravarPatch`, com o id fixo) tem de
// ser, byte a byte, o que a folha da app nativa grava com os mesmos casos
// (`movel/componentes/RegistoRapido.test.tsx`). Fica à parte de `RegistroRapido.test.tsx` porque
// aquele isola o serviço de lançamentos, e aqui o serviço corre a sério para se ver o pacote final.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { DespesaCorrente, Receita } from "../types";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import {
  canonico,
  CASOS_APAGAR,
  CASOS_EDICAO,
  CASOS_REGISTO,
  CASOS_TROCA,
  ID_EDITADO,
  ID_FIXO,
  type CasoEdicao,
  type CasoRegisto,
  type CasoTroca,
} from "../testes/casosRegisto";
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
// O que já existe na conta: vazio nos registos novos, o registo `antes` numa edição.
let despesas = lista<DespesaCorrente>();
let receitas = lista<Receita>();
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(despesas),
  useReceitasStore: (s: (e: unknown) => unknown) => s(receitas),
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
  despesas = lista<DespesaCorrente>();
  receitas = lista<Receita>();
  estadoUi = { ...estadoUi, editandoId: null };
});
afterEach(() => vi.useRealTimers());

/** Escolhe a data pelos atalhos ou pelo calendário (sempre julho de 2026). */
async function escolherData(data: CasoRegisto["data"]) {
  if (data === "hoje") await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
  else if (data === "ontem") await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
  else {
    // Sem atalho escolhido o botão mostra a data (10/07/2026), não «Escolher data».
    await userEvent.click(
      screen.getByRole("button", { name: /Escolher data|^\d\d\/\d\d\/\d{4}$/ }),
    );
    const dia = Number(data.slice(8, 10));
    await userEvent.click(screen.getByRole("button", { name: `${dia} de julho de 2026` }));
  }
}

/** Escolhe a despesa a que o reembolso se refere (`""` = «Sem despesa de origem»). */
async function escolherOrigem(id: string, existentes: Record<string, unknown>[] = []) {
  await userEvent.click(screen.getByRole("button", { name: /Reembolso de qual despesa/ }));
  const nome =
    id === "" ? "Sem despesa de origem" : String(existentes.find((d) => d.id === id)?.descricao);
  await userEvent.click(screen.getByRole("button", { name: new RegExp(nome) }));
}

/** Faz na folha o que a pessoa faz, pela ordem em que o formulário o pede. */
async function preencher(c: CasoRegisto) {
  cfg = {
    ...CONFIG_PADRAO,
    categoriasDespesa: c.categorias,
    fontesReceita: c.fontes,
    contasCartoes: c.contas,
  };
  estadoUi = { ...estadoUi, registroTipo: c.tipo };
  despesas = lista((c.existentes ?? []) as unknown as DespesaCorrente[]);
  render(<RegistroRapido />);

  await userEvent.type(screen.getByLabelText(/Descrição/), c.descricao);
  await userEvent.type(screen.getByLabelText(/Quanto|Valor/i), c.digitos);
  // Marcar Reembolso limpa a conta: vem antes de a escolher.
  if (c.reembolso) await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));

  if (c.data === "hoje") await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
  else if (c.data === "ontem") await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
  else {
    // Sem atalho escolhido o botão mostra a data (10/07/2026), não «Escolher data».
    await userEvent.click(
      screen.getByRole("button", { name: /Escolher data|^\d\d\/\d\d\/\d{4}$/ }),
    );
    const dia = Number(c.data.slice(8, 10));
    await userEvent.click(screen.getByRole("button", { name: `${dia} de julho de 2026` }));
  }

  if (c.etiqueta) {
    await userEvent.click(
      screen.getByRole("button", { name: c.tipo === "receita" ? /^Fonte/ : /^Categoria/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: c.etiqueta }));
  }
  if (c.reembolsoDe !== undefined) await escolherOrigem(c.reembolsoDe, c.existentes);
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

/** Abre o registo `antes` em edição e faz o que a pessoa muda. */
async function editar(c: CasoEdicao) {
  cfg = {
    ...CONFIG_PADRAO,
    categoriasDespesa: c.categorias,
    fontesReceita: c.fontes,
    contasCartoes: c.contas,
  };
  const registo = { id: ID_EDITADO, ...c.antes };
  if (c.tipo === "receita") receitas = lista([registo as unknown as Receita]);
  else
    despesas = lista([
      registo as unknown as DespesaCorrente,
      ...((c.existentes ?? []) as unknown as DespesaCorrente[]),
    ]);
  estadoUi = { ...estadoUi, registroTipo: c.tipo, editandoId: ID_EDITADO };
  render(<RegistroRapido />);

  if (c.muda.descricao !== undefined) {
    await userEvent.clear(screen.getByLabelText(/Descrição/));
    await userEvent.type(screen.getByLabelText(/Descrição/), c.muda.descricao);
  }
  if (c.muda.digitos !== undefined) {
    // O campo de dinheiro só muda por tecla: apaga-se dígito a dígito e escreve-se de novo.
    await userEvent.type(screen.getByLabelText(/Quanto|Valor/i), "{Backspace}".repeat(14));
    if (c.muda.digitos)
      await userEvent.type(screen.getByLabelText(/Quanto|Valor/i), c.muda.digitos);
  }
  // Marcar Reembolso limpa a conta: vem antes de a escolher.
  if (c.muda.reembolso !== undefined) {
    await userEvent.click(
      screen.getByRole("radio", { name: c.muda.reembolso ? "Reembolso" : "Gasto" }),
    );
  }
  if (c.muda.data !== undefined) await escolherData(c.muda.data);
  if (c.muda.etiqueta) {
    await userEvent.click(
      screen.getByRole("button", { name: c.tipo === "receita" ? /^Fonte/ : /^Categoria/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: c.muda.etiqueta }));
  }
  if (c.muda.reembolsoDe !== undefined) await escolherOrigem(c.muda.reembolsoDe, c.existentes);
  if (c.muda.conta) await userEvent.click(screen.getByRole("radio", { name: c.muda.conta }));

  await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
}

/** Abre o registo `antes` em edição e troca-lhe o lado, como a pessoa o faz na folha. */
async function trocar(c: CasoTroca) {
  cfg = {
    ...CONFIG_PADRAO,
    categoriasDespesa: c.categorias,
    fontesReceita: c.fontes,
    contasCartoes: c.contas,
  };
  const registo = { id: ID_EDITADO, ...c.antes };
  const existentes = (c.existentes ?? []) as unknown as DespesaCorrente[];
  if (c.tipo === "receita") {
    receitas = lista([registo as unknown as Receita]);
    despesas = lista(existentes);
  } else {
    despesas = lista([registo as unknown as DespesaCorrente, ...existentes]);
  }
  estadoUi = { ...estadoUi, registroTipo: c.tipo, editandoId: ID_EDITADO };
  render(<RegistroRapido />);

  const novoLado = c.tipo === "despesa" ? "Receita" : "Despesa";
  await userEvent.click(screen.getByRole("radio", { name: novoLado }));
  if (c.muda.reembolso) await userEvent.click(screen.getByRole("radio", { name: "Reembolso" }));
  if (c.muda.etiqueta) {
    await userEvent.click(
      screen.getByRole("button", { name: c.tipo === "despesa" ? /^Fonte/ : /^Categoria/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: c.muda.etiqueta }));
  }
  if (c.muda.reembolsoDe !== undefined) await escolherOrigem(c.muda.reembolsoDe, c.existentes);
  if (c.muda.conta) await userEvent.click(screen.getByRole("radio", { name: c.muda.conta }));

  await userEvent.click(screen.getByRole("button", { name: "Guardar alterações" }));
}

describe("paridade da edição com a app nativa", () => {
  test.each(CASOS_EDICAO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await editar(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeInTheDocument();
      expect(gravado).toEqual({});
      return;
    }
    await vi.waitFor(() => expect(Object.keys(gravado).length).toBeGreaterThan(0));
    expect(Object.keys(gravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(gravado)).toBe(canonico(c.esperado.pacote));
  });
});

describe("paridade do apagar com a app nativa", () => {
  // Os casos bloqueados só existem na nativa (a web tem a sua trava na página, ver
  // `pages/Despesas.tsx`); os que apagam têm de gravar o mesmo `null` no mesmo caminho.
  const quePagam = CASOS_APAGAR.filter((c) => "pacote" in c.esperado);

  test.each(quePagam.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const registo = { id: ID_EDITADO, ...c.antes };
    if (c.tipo === "receita") receitas = lista([registo as unknown as Receita]);
    else despesas = lista([registo as unknown as DespesaCorrente]);
    estadoUi = { ...estadoUi, registroTipo: c.tipo, editandoId: ID_EDITADO };
    render(<RegistroRapido />);

    await userEvent.click(screen.getByRole("button", { name: "Apagar lançamento" }));
    await vi.waitFor(() => expect(Object.keys(gravado).length).toBeGreaterThan(0));
    if (!("pacote" in c.esperado)) throw new Error("caso sem pacote");
    expect(canonico(gravado)).toBe(canonico(c.esperado.pacote));
  });
});

describe("paridade da troca de lado com a app nativa", () => {
  // A web grava em dois passos (cria do lado novo, depois apaga do antigo); a nativa num só
  // pacote. Compara-se o ESTADO FINAL: a união dos dois passos da web == o pacote da nativa.
  // Os casos `soNativa` vão além da web de propósito e não correm aqui.
  const casos = CASOS_TROCA.filter((c) => c.soNativa === undefined);

  test.each(casos.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await trocar(c);
    if ("erro" in c.esperado) {
      expect(await screen.findByText(c.esperado.erro)).toBeInTheDocument();
      expect(gravado).toEqual({});
      return;
    }
    await vi.waitFor(() => expect(Object.keys(gravado).length).toBe(2));
    expect(canonico(gravado)).toBe(canonico(c.esperado.pacote));
  });
});
