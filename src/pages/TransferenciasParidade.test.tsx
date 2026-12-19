// @vitest-environment jsdom

// Paridade das TRANSFERÊNCIAS e do MOVER UMA CARGA (fase P5e), lado da web: as páginas `Cartoes` e
// `Transacoes` de verdade, com os serviços a sério e só o ponto de escrita simulado (`update` do
// Firebase, com os ids que se contam desde 1, `gravarValor` e `gravarPatch`). O pacote que chega tem
// de ser, byte a byte, o de `testes/casosTransferencias.ts`, escrito à mão e igual ao que a app
// nativa grava com os mesmos casos (`movel/ecras/EcraCartoesTransferencias.test.tsx`) e ao que os
// serviços dão sozinhos (`services/transferenciasEscrita.test.ts`). Os casos `soNativa` não existem
// na web. No mover, a web faz DUAS escritas (cria a despesa e depois apaga a carga): juntam-se e
// comparam-se com o pacote único da nativa.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ContaFaturas } from "../testes/casosFaturas";
import { canonico } from "../testes/casosParcelasEscrita";
import {
  CASOS_MOVER_CARGA,
  CASOS_TRANSFERENCIAS,
  contaDoCasoTransferencias,
  type CasoMoverCarga,
  type CasoTransferencia,
} from "../testes/casosTransferencias";
import { lista } from "../testes/dobras";
import { nomeAtualDoMetodo } from "../utils/cartoes-e-parcelas/instituicoes";
import { descricaoParaEditar } from "../utils/lancamentos/montarTransferencia";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const pacotes: Record<string, unknown>[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que o serviço os pede.
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  update: async (_r: unknown, mudancas: Record<string, unknown>) => {
    pacotes.push(mudancas);
  },
}));
// O ponto de desfazer não interessa aqui; o resto do store (que a importação lê) fica verdadeiro.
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

// A conta do caso e o mês do cabeçalho mudam de caso para caso.
let conta: ContaFaturas = contaDoCasoTransferencias();
let mesVisivel = "2026-07";
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(conta.despesas)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(conta.despesasFixas)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(conta.transferencias)),
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(conta.receitas)),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(conta.parcelas)),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: conta.veiculo, carregado: true, erro: false }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: Object.assign(
    (s: (e: unknown) => unknown) => s({ cfg: conta.cfg, carregado: true, erro: false }),
    { getState: () => ({ cfg: conta.cfg }) },
  ),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: mesVisivel }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
const mostrarToast = vi.hoisted(() => vi.fn());
vi.mock("../stores/toastStore", async (original) => ({
  ...(await original<typeof import("../stores/toastStore")>()),
  mostrarToast,
}));
// As perguntas («Apagar esta transferência?», «Mover...») respondem sim.
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Cartoes = (await import("./Cartoes")).default;
const Transacoes = (await import("./Transacoes")).default;

beforeEach(() => {
  mesVisivel = "2026-07";
  pacotes.length = 0;
  contador = 0;
  mostrarToast.mockClear();
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

const apagarCampo = (campo: HTMLElement) => userEvent.type(campo, "{Backspace}".repeat(14));
const nomeDe = (id: string) => nomeAtualDoMetodo(conta.cfg, id);

/** A linha da lista «Transferências entre contas»: abre o menu Editar e Apagar. */
function linhaDaTransferencia(id: string) {
  const t = conta.transferencias.find((x) => x.id === id)!;
  const dia = `${t.data.slice(8, 10)}/${t.data.slice(5, 7)}`;
  const linha = screen
    .getAllByRole("button")
    .find(
      (b) =>
        b.getAttribute("aria-haspopup") === "dialog" &&
        b.textContent?.startsWith(nomeDe(t.de)) &&
        b.textContent.includes(nomeDe(t.para)) &&
        b.textContent.includes(dia),
    );
  if (!linha) throw new Error(`Sem linha para a transferência ${id}`);
  return linha;
}

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoTransferencia) {
  conta = contaDoCasoTransferencias(c.ajuste);
  render(
    <MemoryRouter>
      <Cartoes />
    </MemoryRouter>,
  );
  const op = c.operacao;
  if (op.tipo === "criar") {
    await userEvent.click(screen.getByRole("button", { name: "Registar transferência" }));
  } else {
    await userEvent.click(linhaDaTransferencia(op.id));
    const t = conta.transferencias.find((x) => x.id === op.id)!;
    const menu = within(
      await screen.findByRole("dialog", { name: `${nomeDe(t.de)} → ${nomeDe(t.para)}` }),
    );
    if (op.tipo === "apagar" && op.por === "lista") {
      await userEvent.click(menu.getByRole("button", { name: "Apagar" }));
      return;
    }
    await userEvent.click(menu.getByRole("button", { name: "Editar" }));
  }
  const titulo = op.tipo === "criar" ? "Nova transferência" : "Editar transferência";
  const f = within(await screen.findByRole("dialog", { name: titulo }));
  if (op.tipo === "apagar") {
    await userEvent.click(f.getByRole("button", { name: "Apagar transferência" }));
    return;
  }
  if (op.tipo === "editar" && op.descricaoAoAbrir !== undefined) {
    expect((f.getByLabelText("Descrição (opcional)") as HTMLInputElement).value).toBe(
      op.descricaoAoAbrir,
    );
  }
  if (op.digitos !== undefined) {
    const campo = f.getByLabelText("Quanto?");
    if (op.tipo === "editar") await apagarCampo(campo);
    await userEvent.type(campo, op.digitos);
  }
  if (op.data) {
    await userEvent.click(f.getByRole("button", { name: op.data === "hoje" ? "Hoje" : "Ontem" }));
  }
  for (const [rotulo, id] of [
    ["De", op.de],
    ["Para", op.para],
  ] as const) {
    if (id === undefined) continue;
    await userEvent.click(f.getByRole("button", { name: new RegExp(`^${rotulo}\\b`) }));
    await userEvent.click(screen.getByRole("button", { name: nomeDe(id) }));
  }
  if (op.descricao !== undefined) {
    const campo = f.getByLabelText("Descrição (opcional)");
    await userEvent.clear(campo);
    if (op.descricao !== "") await userEvent.type(campo, op.descricao);
  }
  await userEvent.click(
    f.getByRole("button", {
      name: op.tipo === "criar" ? "Registar transferência" : "Guardar alterações",
    }),
  );
}

const casosDaWeb = CASOS_TRANSFERENCIAS.filter((c) => !c.soNativa);

describe("paridade da escrita das transferências com a app nativa", () => {
  test.each(casosDaWeb.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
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

  test("a folha de uma antiga abre com a descrição e a nota juntas (a regra da lógica pura)", () => {
    const antiga = CASOS_TRANSFERENCIAS.find((c) => c.nome.startsWith("editar: antiga com"))!;
    const t = contaDoCasoTransferencias(antiga.ajuste).transferencias.find((x) => x.id === "tD2")!;
    expect(descricaoParaEditar(t)).toBe("Renda — Julho");
  });
});

/** Faz no extrato o que a pessoa faz: abre o carregamento e move-o para as despesas. */
async function moverNaWeb(c: CasoMoverCarga) {
  conta = contaDoCasoTransferencias({ cargas: [c.carga] });
  // No crédito a recarga não tem linha própria: abre-se de dentro da fatura, no mês em que vence.
  if (c.fatura) mesVisivel = c.fatura.mes;
  render(
    <MemoryRouter>
      <Transacoes />
    </MemoryRouter>,
  );
  const linha = screen
    .getAllByRole("button")
    .find(
      (b) =>
        b.textContent?.includes(c.carga.local) &&
        (c.fatura !== undefined || b.textContent.includes("Carga")),
    );
  if (!linha) throw new Error(`Sem linha para ${c.carga.local}`);
  await userEvent.click(linha);
  const folha = within(await screen.findByRole("dialog", { name: c.carga.local }));
  await userEvent.click(
    folha.getByRole("button", { name: "Não foi uma recarga — mover para despesas" }),
  );
  if (c.categoria !== undefined) {
    await userEvent.click(folha.getByRole("button", { name: /^Categoria\b/ }));
    await userEvent.click(screen.getByRole("button", { name: c.categoria }));
  }
  await userEvent.click(folha.getByRole("button", { name: "Mover para despesas" }));
}

describe("paridade do mover uma carga com a app nativa", () => {
  test.each(CASOS_MOVER_CARGA.filter((c) => c.via === "ecra").map((c) => [c.nome, c] as const))(
    "%s: as duas escritas da web, juntas, são o pacote único da nativa",
    async (_nome, c) => {
      await moverNaWeb(c);
      await waitFor(() => expect(pacotes.length).toBe(2));
      expect(mostrarToast).toHaveBeenCalledWith("Movida para despesas");
      // A web cria a despesa primeiro e só depois apaga a carga.
      expect(Object.keys(pacotes[0])).toEqual(["despesasCorrentes/ID_1"]);
      expect(Object.keys(pacotes[1])).toEqual([`veiculo/cargas/${c.carga.id}`]);
      expect(canonico(Object.assign({}, ...pacotes))).toBe(canonico(c.esperado.pacote));
    },
  );
});
