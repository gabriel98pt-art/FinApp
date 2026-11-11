// @vitest-environment jsdom

// Paridade da ESCRITA das faturas (fase P5d), lado da web: a página `Cartoes` de verdade, com os
// serviços a sério e só o ponto de escrita simulado (`update` do Firebase, com os ids que se contam
// desde 1, `gravarValor` e `gravarPatch`). O pacote que chega tem de ser, byte a byte, o de
// `testes/casosFaturas.ts`, escrito à mão e igual ao que a app nativa grava com os mesmos casos
// (`movel/ecras/EcraCartoesEscrita.test.tsx`) e ao que os serviços dão sozinhos
// (`services/faturasEscrita.test.ts`). Os casos `soNativa` (a conferência da lista antes de gravar)
// não existem na web.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {
  CASOS_FATURAS,
  contaDoCaso,
  type CasoFatura,
  type ContaFaturas,
} from "../testes/casosFaturas";
import { canonico } from "../testes/casosParcelasEscrita";
import { lista } from "../testes/dobras";
import { pagamentosDaFatura } from "../utils/cartoes-e-parcelas/fatura";
import { nomeAtualDoMetodo } from "../utils/cartoes-e-parcelas/instituicoes";
import { rotuloMes } from "../utils/lancamentos/calculos";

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
let conta: ContaFaturas = contaDoCaso();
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
// As perguntas («Apagar este pagamento?», «Reabrir...») respondem sim.
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Cartoes = (await import("./Cartoes")).default;

beforeEach(() => {
  pacotes.length = 0;
  contador = 0;
  mostrarToast.mockClear();
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

const apagarCampo = (campo: HTMLElement) => userEvent.type(campo, "{Backspace}".repeat(14));

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoFatura) {
  conta = contaDoCaso(c.ajuste);
  mesVisivel = c.mes;
  const nome = nomeAtualDoMetodo(conta.cfg, c.conta);
  render(
    <MemoryRouter>
      <Cartoes />
    </MemoryRouter>,
  );
  const linha = screen.getAllByRole("button").find((b) => b.textContent?.startsWith(nome));
  if (!linha) throw new Error(`Sem linha para ${nome}`);
  await userEvent.click(linha);
  const folha = await screen.findByRole("dialog", { name: nome });
  const op = c.operacao;
  switch (op.tipo) {
    case "pagar": {
      await userEvent.click(within(folha).getByRole("button", { name: "Pagar" }));
      const f = within(
        await screen.findByRole("dialog", { name: `Pagar fatura — ${nome} · ${rotuloMes(c.mes)}` }),
      );
      if (op.digitos !== undefined) {
        const campo = f.getByLabelText(/^Valor \(€\)/);
        await apagarCampo(campo);
        await userEvent.type(campo, op.digitos);
      }
      if (op.data === "ontem") await userEvent.click(f.getByRole("button", { name: "Ontem" }));
      if (op.de !== undefined) {
        await userEvent.click(f.getByRole("button", { name: /^Sai de/ }));
        await userEvent.click(
          screen.getByRole("button", { name: nomeAtualDoMetodo(conta.cfg, op.de) }),
        );
      }
      await userEvent.click(f.getByRole("button", { name: "Registar pagamento" }));
      return;
    }
    case "apagarPagamento": {
      const ids = pagamentosDaFatura(conta.cfg.faturasPagas?.[c.conta]?.[c.mes]).map((p) => p.id);
      const item = within(folha).getAllByRole("listitem")[ids.indexOf(op.id)];
      await userEvent.click(within(item).getByRole("button", { name: "Apagar pagamento" }));
      return;
    }
    case "reabrir":
      await userEvent.click(within(folha).getByRole("button", { name: "Reabrir" }));
      return;
    case "valorManual": {
      await userEvent.click(within(folha).getByRole("button", { name: "Ajustar valor" }));
      const f = within(
        await screen.findByRole("dialog", { name: `Fatura — ${nome} · ${rotuloMes(c.mes)}` }),
      );
      const campo = f.getByLabelText(/^Valor manual/);
      await apagarCampo(campo);
      // Vazio repõe o cálculo automático: não há nada para escrever.
      if (op.digitos !== "") await userEvent.type(campo, op.digitos);
      await userEvent.click(f.getByRole("button", { name: "Guardar" }));
      return;
    }
    case "saldo": {
      await userEvent.click(within(folha).getByRole("button", { name: "Ajustar saldo" }));
      const f = within(await screen.findByRole("dialog", { name: `Saldo — ${nome}` }));
      const campo = f.getByLabelText(/^Saldo que a conta tem hoje/);
      await apagarCampo(campo);
      await userEvent.type(campo, op.digitos);
      await userEvent.click(f.getByRole("button", { name: "Guardar" }));
      return;
    }
  }
}

const casosDaWeb = CASOS_FATURAS.filter((c) => !c.soNativa);

describe("paridade da escrita das faturas com a app nativa", () => {
  test.each(casosDaWeb.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // Nada se grava e a pessoa vê a frase.
      const frase = c.esperado.recusado;
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(frase));
      expect(pacotes).toEqual([]);
      return;
    }
    await waitFor(() => expect(pacotes.length).toBe(1));
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
  });
});
