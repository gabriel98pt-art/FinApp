// @vitest-environment jsdom

// Paridade da ESCRITA dos Fundos (fase P7d), lado da web: a página `Planejamento` de verdade (aba
// Metas), os serviços a sério e só o ponto de escrita (`gravarValor`) e o servidor da soma
// (`runTransaction`) simulados. O resultado tem de ser, byte a byte, o de
// `testes/casosFundosEscrita.ts`, escrito à mão e igual ao que a app nativa dá com os mesmos casos
// (`movel/ecras/EcraFundosEscrita.test.tsx`) e ao que os serviços dão sozinhos
// (`services/fundosEscrita.test.ts`). Diferença marcada: a web grava o nome com os espaços das pontas.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import {
  CASOS_FUNDOS_ESCRITA,
  contaDoCasoFundos,
  servidorDaConta,
  type CasoFundo,
} from "../testes/casosFundosEscrita";
import { canonico } from "../testes/casosParcelasEscrita";
import { lista } from "../testes/dobras";

let servidor = servidorDaConta();
let chaves = 0;
vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  update: vi.fn(),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: `ID_${++chaves}` }),
  runTransaction: (r: { caminho: string }, f: (v: number | null) => number) =>
    servidor.runTransaction(r.caminho, f),
}));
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

vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista()),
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
  useFundosStore: (s: (e: unknown) => unknown) => s(lista(contaDoCasoFundos().fundos)),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: "2026-07" }),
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
  chaves = 0;
  servidor = servidorDaConta();
  mostrarToast.mockClear();
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => {
  servidor.libertar();
  vi.useRealTimers();
});

const indiceDoFundo = (id: string) => contaDoCasoFundos().fundos.findIndex((f) => f.id === id);

/** Faz na página o que a pessoa faz, na aba Metas. */
async function fazer(c: CasoFundo) {
  render(
    <MemoryRouter>
      <Planejamento />
    </MemoryRouter>,
  );
  await userEvent.click(screen.getByRole("tab", { name: "Metas" }));
  const op = c.operacao;

  if (op.tipo === "criar") {
    await userEvent.click(screen.getByRole("button", { name: "Registar fundo" }));
    const f = within(await screen.findByRole("dialog", { name: "Novo fundo" }));
    if (op.digitos !== undefined) {
      await userEvent.type(f.getByLabelText("Quanto quer juntar?"), op.digitos);
    }
    if (op.nome !== "") await userEvent.type(f.getByLabelText("Nome"), op.nome);
    if (op.prazo)
      fireEvent.change(f.getByLabelText("Prazo (opcional)"), { target: { value: op.prazo } });
    await userEvent.click(f.getByRole("button", { name: "Criar fundo" }));
    return;
  }

  if (op.tipo === "apagar") {
    await userEvent.click(
      screen.getAllByRole("button", { name: "Apagar fundo" })[indiceDoFundo(op.id)],
    );
    return;
  }

  const nome = contaDoCasoFundos().fundos[indiceDoFundo(op.id)].nome;
  for (const [i, digitos] of op.valores.entries()) {
    // Só os «Contribuir» dos cartões: com a folha fechada não há outro.
    await userEvent.click(
      screen.getAllByRole("button", { name: "Contribuir" })[indiceDoFundo(op.id)],
    );
    const f = within(await screen.findByRole("dialog", { name: `Contribuir — ${nome}` }));
    if (digitos !== "") await userEvent.type(f.getByLabelText(/Quanto/i), digitos);
    if (op.duploToque) servidor.travar();
    const submeter = f.getByRole("button", { name: /Contribuir|Aguarde/ });
    await userEvent.click(submeter);
    if (op.duploToque) {
      await userEvent.click(submeter);
      servidor.libertar();
    }
    if (i < op.valores.length - 1) {
      // O aviso sai logo antes de a página fechar a folha (que continua montada, mas inerte).
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledTimes(i + 1));
    }
  }
}

describe("paridade da escrita dos Fundos com a app nativa", () => {
  test.each(CASOS_FUNDOS_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      if (c.semMensagemNaWeb) {
        // O HTML trava antes (o campo é obrigatório): nada se grava.
        await new Promise((r) => setTimeout(r, 50));
        expect(mostrarToast).not.toHaveBeenCalled();
      } else {
        const frase = c.esperado.recusado;
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(frase));
      }
      expect(pacotes).toEqual([]);
      expect(servidor.transacoes).toEqual([]);
      return;
    }
    if ("pacote" in c.esperado) {
      await waitFor(() => expect(pacotes.length).toBe(1));
      expect(pacotes.map(canonico)).toEqual([canonico((c.diferencaWeb ?? c.esperado).pacote)]);
      return;
    }
    const { caminho, valorFinal, transacoes } = c.esperado.contribuicao;
    await waitFor(() => expect(servidor.transacoes.length).toBe(transacoes));
    // Dá tempo a uma segunda transação indevida (o duplo toque) de aparecer.
    await new Promise((r) => setTimeout(r, 30));
    expect(servidor.transacoes).toHaveLength(transacoes);
    expect(canonico({ caminho, valorFinal: servidor.valores[caminho] })).toBe(
      canonico({ caminho, valorFinal }),
    );
    expect(pacotes).toEqual([]);
  });
});
