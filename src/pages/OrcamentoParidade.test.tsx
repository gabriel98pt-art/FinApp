// @vitest-environment jsdom

// Paridade da ESCRITA do Orçamento (fase P7c), lado da web: a página `Planejamento` de verdade
// (com o `OrcamentoCard` e a `FolhaOrcamentoTotal`), os serviços a sério e só o ponto de escrita
// simulado (`gravarValor` e `gravarPatch`). O pacote que chega tem de ser, byte a byte, o de
// `testes/casosOrcamentoEscrita.ts`, escrito à mão e igual ao que a app nativa grava com os mesmos
// casos (`movel/ecras/EcraOrcamentoEscrita.test.tsx`) e ao que os serviços dão sozinhos
// (`services/orcamentoEscrita.test.ts`). As recusas de nomes com `. # $ [ ] /` são do guarda do
// serviço (`definirOrcamento`): a web passou a recusá-los com a mesma frase.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {
  CASOS_ORCAMENTO_ESCRITA,
  contaDoCasoOrcamento,
  GASTOS_QUE_CONTAM_ALIMENTACAO,
  MES_ORCAMENTO,
  type CasoOrcamento,
  type ContaOrcamento,
} from "../testes/casosOrcamentoEscrita";
import { canonico } from "../testes/casosParcelasEscrita";
import { lista } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
vi.mock("../stores/historicoStore", async (original) => ({
  ...(await original<typeof import("../stores/historicoStore")>()),
  snapshotHistorico: vi.fn(),
}));
vi.mock("../services/outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>) => {
    pacotes.push(patch);
  },
}));
vi.mock("../services/fundosService", () => ({
  criarFundo: vi.fn(async () => {}),
  contribuirFundo: vi.fn(async () => {}),
  atualizarFundo: vi.fn(async () => {}),
  removerFundo: vi.fn(async () => {}),
}));

let conta: ContaOrcamento = contaDoCasoOrcamento();
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(conta.despesas)),
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista()),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista()),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({
      dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
      carregado: true,
      erro: false,
    }),
}));
vi.mock("../stores/fundosStore", () => ({
  useFundosStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg: conta.cfg, carregado: true, erro: false }),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: MES_ORCAMENTO }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
const mostrarToast = vi.hoisted(() => vi.fn());
vi.mock("../stores/toastStore", async (original) => ({
  ...(await original<typeof import("../stores/toastStore")>()),
  mostrarToast,
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Planejamento = (await import("./Planejamento")).default;

beforeEach(() => {
  pacotes.length = 0;
  mostrarToast.mockClear();
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

const apagarCampo = (campo: HTMLElement) => userEvent.type(campo, "{Backspace}".repeat(14));

function montar() {
  return render(
    <MemoryRouter>
      <Planejamento />
    </MemoryRouter>,
  );
}

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoOrcamento) {
  conta = contaDoCasoOrcamento(c.ajuste);
  montar();
  const op = c.operacao;

  if (op.tipo === "definirTotal") {
    await userEvent.click(screen.getByRole("button", { name: /Total/ }));
    const f = within(await screen.findByRole("dialog", { name: "Total planeado por mês" }));
    const campo = f.getByLabelText("Quanto pretende gastar por mês");
    await apagarCampo(campo);
    if (op.digitos) await userEvent.type(campo, op.digitos);
    await userEvent.click(f.getByRole("button", { name: "Guardar" }));
    return;
  }

  if (op.tipo === "criarTeto") {
    await userEvent.click(screen.getByRole("button", { name: "Definir teto" }));
  } else {
    await userEvent.click(screen.getByRole("button", { name: new RegExp(`^${op.categoria}\\b`) }));
  }
  const titulo = op.tipo === "criarTeto" ? "Definir teto" : `Teto — ${op.categoria}`;
  const f = within(await screen.findByRole("dialog", { name: titulo }));
  if (op.tipo === "apagarTeto") {
    await userEvent.click(f.getByRole("button", { name: "Apagar teto" }));
    return;
  }
  if (op.tipo === "criarTeto" && op.categoria !== "") {
    await userEvent.click(f.getByRole("button", { name: /^Categoria\b/ }));
    await userEvent.click(screen.getByRole("button", { name: op.categoria }));
  }
  if (op.digitos !== undefined) {
    const campo = f.getByLabelText("Quanto por mês?");
    if (op.tipo === "editarTeto") await apagarCampo(campo);
    await userEvent.type(campo, op.digitos);
  }
  await userEvent.click(
    f.getByRole("button", {
      name: op.tipo === "criarTeto" ? "Definir teto" : "Guardar alterações",
    }),
  );
}

describe("paridade da escrita do Orçamento com a app nativa", () => {
  test.each(CASOS_ORCAMENTO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      if (c.semMensagemNaWeb) {
        // O HTML trava antes (o campo do valor é obrigatório): nada se grava.
        await new Promise((r) => setTimeout(r, 50));
        expect(mostrarToast).not.toHaveBeenCalled();
      } else {
        const frase = c.esperado.recusado;
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(frase));
      }
      expect(pacotes).toEqual([]);
      return;
    }
    await waitFor(() => expect(pacotes.length).toBe(1));
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
  });
});

describe("a folha de editar mostra os gastos que contam para o teto (a conta à mão)", () => {
  test("Alimentação em julho: Padaria e Continente, 204,50", async () => {
    conta = contaDoCasoOrcamento();
    montar();
    await userEvent.click(screen.getByRole("button", { name: /^Alimentação\b/ }));
    const f = within(await screen.findByRole("dialog", { name: "Teto — Alimentação" }));
    const itens = f.getAllByRole("listitem").map((li) => li.textContent);
    expect(itens).toEqual(
      GASTOS_QUE_CONTAM_ALIMENTACAO.linhas.map(
        // Web v1.2.0: a lista junta pagos e a pagar, e cada linha diz qual é.
        (l) => `${l.dia}${l.titulo} · Pago€ ${(l.valor / 100).toFixed(2).replace(".", ",")}`,
      ),
    );
    expect(f.getByText("€ 204,50")).toBeInTheDocument();
  });
});
