// @vitest-environment jsdom

// Prova de paridade da P4a (e da edição e do apagar, P4b; da troca de lado, P4d; da compra parcelada,
// P4e; do abastecimento e da despesa do veículo, P4f), lado da web: os casos de `testes/casosRegisto.ts` preenchem o formulário
// de verdade e o que chega ao ponto de escrita (`gravarValor` e `gravarPatch`, com o id fixo) tem de
// ser, byte a byte, o que a folha da app nativa grava com os mesmos casos
// (`movel/componentes/RegistoRapido.test.tsx`). Fica à parte de `RegistroRapido.test.tsx` porque
// aquele isola o serviço de lançamentos, e aqui o serviço corre a sério para se ver o pacote final.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Abastecimento, DadosVeiculo, DespesaCorrente, Receita } from "../types";
import { CONFIG_PADRAO } from "../constants/configPadrao";
import {
  canonico,
  CASOS_APAGAR,
  CASOS_EDICAO,
  CASOS_PARCELADA,
  CASOS_REGISTO,
  CASOS_TROCA,
  CASOS_VEICULO,
  caminhoNoCalendario,
  ID_EDITADO,
  ID_FIXO,
  type CasoEdicao,
  type CasoParcelada,
  type CasoRegisto,
  type CasoTroca,
  type CasoVeiculo,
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

let estadoUi = {
  registroAberto: true,
  registroTipo: "despesa" as "despesa" | "receita" | "carga" | "despesaVeiculo",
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
  useDespesasFixasStore: (s: (e: unknown) => unknown) =>
    s({ itens: [], carregado: true, erro: false }),
  useTransferenciasStore: (s: (e: unknown) => unknown) =>
    s({ itens: [], carregado: true, erro: false }),
  useDespesasStore: (s: (e: unknown) => unknown) => s(despesas),
  useReceitasStore: (s: (e: unknown) => unknown) => s(receitas),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
// As cargas que já existem na conta: de onde sai o palpite de kWh e litros.
let cargasExistentes: Abastecimento[] = [];
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({
      ...veiculoVazio(),
      dados: { ...veiculoVazio().dados, cargas: cargasExistentes } as DadosVeiculo,
    }),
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
  cargasExistentes = [];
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

/** Escolhe uma data pelo calendário, a partir de julho de 2026 (que é o mês em que abre). */
async function escolherDataNoCalendario(data: string) {
  const { meses, rotuloDia } = caminhoNoCalendario(data);
  await userEvent.click(screen.getByRole("button", { name: /Escolher data|^\d\d\/\d\d\/\d{4}$/ }));
  for (let i = 0; i < meses; i++) {
    await userEvent.click(screen.getByRole("button", { name: "Próximo mês" }));
  }
  await userEvent.click(screen.getByRole("button", { name: rotuloDia }));
}

/** Preenche a compra parcelada como a pessoa a faz: o formulário primeiro, depois marca Parcelada e
 *  completa a folha das prestações. */
async function parcelar(c: CasoParcelada) {
  cfg = {
    ...CONFIG_PADRAO,
    categoriasDespesa: c.categorias,
    contasCartoes: c.contas,
    tipoCartao: c.tipoCartao,
    intermediadoresParcelamento: c.intermediadores,
  };
  estadoUi = { ...estadoUi, registroTipo: "despesa" };
  render(<RegistroRapido />);

  if (c.descricao) await userEvent.type(screen.getByLabelText(/Descrição/), c.descricao);
  if (c.data === "hoje") await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
  else await escolherDataNoCalendario(c.data);
  if (c.etiqueta) {
    await userEvent.click(screen.getByRole("button", { name: /^Categoria/ }));
    await userEvent.click(screen.getByRole("button", { name: c.etiqueta }));
  }
  if (c.conta) await userEvent.click(screen.getByRole("radio", { name: c.conta }));

  await userEvent.click(screen.getByRole("checkbox", { name: /Parcelada/ }));
  const folha = screen.getByRole("dialog", { name: "Prestações" });
  if (c.modo === "parcela") {
    await userEvent.click(within(folha).getByRole("radio", { name: "Sei o valor da parcela" }));
  }
  await userEvent.type(within(folha).getByLabelText(/^Valor (total|parcela)/), c.digitos);
  if ([3, 6, 9, 12].includes(c.numParcelas)) {
    await userEvent.click(within(folha).getByRole("button", { name: `${c.numParcelas}x` }));
  } else {
    await userEvent.click(within(folha).getByRole("button", { name: /^Outro número de parcelas/ }));
    await userEvent.click(screen.getByRole("button", { name: `${c.numParcelas}x` }));
  }
  if (c.dia) await userEvent.type(within(folha).getByPlaceholderText("1-31"), c.dia);
  if (c.debitoDireto !== undefined) {
    const debito = within(folha).getByRole("checkbox", { name: /Débito direto/ });
    if ((debito.getAttribute("aria-checked") === "true") !== c.debitoDireto) {
      await userEvent.click(debito);
    }
  }
  if (c.intermediador) {
    await userEvent.click(within(folha).getByRole("button", { name: /^Intermediador/ }));
    await userEvent.click(screen.getByRole("button", { name: c.intermediador }));
  }
  await userEvent.click(within(folha).getByRole("button", { name: /Confirmar/ }));
  await userEvent.click(await screen.findByRole("button", { name: "Registar" }));
}

describe("paridade da compra parcelada com a app nativa", () => {
  test.each(CASOS_PARCELADA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await parcelar(c);
    if ("erro" in c.esperado) {
      // A web barra a descrição vazia no próprio campo (`required`), sem texto.
      if (c.webSemTexto) await new Promise((r) => setTimeout(r, 50));
      else expect(await screen.findByText(c.esperado.erro)).toBeInTheDocument();
      expect(gravado).toEqual({});
      return;
    }
    await vi.waitFor(() => expect(Object.keys(gravado).length).toBeGreaterThan(0));
    expect(Object.keys(gravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(gravado)).toBe(canonico(c.esperado.pacote));
    expect(Object.keys(gravado)[0]).toContain(ID_FIXO);
  });
});

/** Preenche o abastecimento ou a despesa do veículo como a pessoa o faz, pela ordem do formulário. */
async function registarVeiculo(c: CasoVeiculo) {
  cfg = {
    ...CONFIG_PADRAO,
    showVeiculo: true,
    tipoVeiculo: c.tipoVeiculo,
    locaisCarregamento: c.locais,
    contasCartoes: c.contas,
    categoriasDespesa: c.categorias,
  };
  cargasExistentes = (c.cargasExistentes ?? []) as unknown as Abastecimento[];
  estadoUi = { ...estadoUi, registroTipo: c.tipo };
  render(<RegistroRapido />);

  if (c.tipo === "carga") {
    if (c.local) await userEvent.click(screen.getByRole("radio", { name: c.local }));
    if (c.dimensao === "combustao") {
      await userEvent.click(screen.getByRole("radio", { name: "Combustível" }));
    }
    const eletrico = c.tipoVeiculo === "eletrico" || (c.tipoVeiculo === "hibrido" && !c.dimensao);
    if (c.modo === "unidade") {
      await userEvent.click(screen.getByRole("radio", { name: eletrico ? "€/kWh" : "€/litro" }));
    }
    await userEvent.type(screen.getByLabelText(/Quanto|Preço por/), c.digitos);
    if (c.frota) await userEvent.click(screen.getByRole("checkbox", { name: /Recarga da frota/ }));
    if (c.quantidade) {
      await userEvent.type(screen.getByLabelText(eletrico ? "kWh" : "Litros"), c.quantidade);
    }
  } else {
    if (c.descricao) await userEvent.type(screen.getByLabelText(/Descrição/), c.descricao);
    await userEvent.type(screen.getByLabelText(/Quanto/), c.digitos);
  }
  if (c.data === "hoje") await userEvent.click(screen.getByRole("button", { name: "Hoje" }));
  else if (c.data === "ontem") await userEvent.click(screen.getByRole("button", { name: "Ontem" }));
  else await escolherDataNoCalendario(c.data);
  if (c.conta) await userEvent.click(screen.getByRole("radio", { name: c.conta }));

  await userEvent.click(screen.getByRole("button", { name: "Registar" }));
}

describe("paridade do veículo com a app nativa", () => {
  test.each(CASOS_VEICULO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await registarVeiculo(c);
    if ("erro" in c.esperado) {
      // A web barra a descrição vazia no próprio campo (`required`), sem texto.
      if (c.webSemTexto) await new Promise((r) => setTimeout(r, 50));
      else expect(await screen.findByText(c.esperado.erro)).toBeInTheDocument();
      expect(gravado).toEqual({});
      return;
    }
    await vi.waitFor(() => expect(Object.keys(gravado).length).toBeGreaterThan(0));
    expect(Object.keys(gravado)).toEqual(Object.keys(c.esperado.pacote));
    expect(canonico(gravado)).toBe(canonico(c.esperado.pacote));
    expect(Object.keys(gravado)[0]).toContain(ID_FIXO);
  });
});
