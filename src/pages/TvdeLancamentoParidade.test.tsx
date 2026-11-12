// @vitest-environment jsdom

// Paridade de registar a receita da semana TVDE nas finanças e de desfazer o lançamento (fase P8f,
// dinheiro), lado da web: a página `Tvde` de verdade, com os serviços a sério e só o ponto de
// escrita simulado (o `update` da raiz da conta e o `push` do Firebase com ids que se contam desde
// 1). O pacote que chega tem de ser, byte a byte, o de `testes/casosTvdeLancamento.ts`, escrito à
// mão e igual ao que a app nativa grava (`movel/ecras/EcraTvdeLancamento.test.tsx`) e ao que a
// lógica e os serviços dão sozinhos (`services/tvdeLancamento.test.ts`). Onde a web difere de
// propósito, o caso diz-o (`naWeb`: pergunta 41, a web lança receita 0 ou negativa e uma conta
// fora da lista). Os casos `soNativa` não se alcançam pela página e ficam de fora.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, DadosTvde, DadosVeiculo } from "../types";
import {
  CASOS_TVDE_LANCAMENTO,
  cfgContaTvdeLancamento,
  contaTvdeLancamento,
  type CasoTvdeLancamento,
} from "../testes/casosTvdeLancamento";
import { veiculoTvdeEscrita } from "../testes/casosTvdeEscrita";
import { canonico } from "../testes/casosParcelasEscrita";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const escritas: { caminho: string; patch: Record<string, unknown> }[] = [];
const viaCaixa: unknown[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  update: async (r: { caminho: string }, patch: Record<string, unknown>) => {
    escritas.push({ caminho: r.caminho, patch });
  },
}));
const exigirRede = vi.hoisted(() => vi.fn(async () => {}));
vi.mock("../services/outbox", () => ({
  exigirRede,
  // Nada disto pode ir pela caixa: se for, o teste vê-o.
  gravarPatch: async (...args: unknown[]) => {
    viaCaixa.push(args);
  },
  gravarValor: async (...args: unknown[]) => {
    viaCaixa.push(args);
  },
}));
vi.mock("../stores/historicoStore", async (original) => ({
  ...(await original<typeof import("../stores/historicoStore")>()),
  snapshotHistorico: vi.fn(),
}));
vi.mock("../hooks/useMediaQuery", () => ({ useMediaQuery: () => false }));

let cfg: ConfigConta = cfgContaTvdeLancamento();
let dados: DadosTvde = contaTvdeLancamento({});
const veiculo: DadosVeiculo = veiculoTvdeEscrita();
vi.mock("../stores/tvdeStore", () => ({
  useTvdeStore: (s: (e: unknown) => unknown) => s({ dados, carregado: true, erro: false }),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: veiculo, carregado: true, erro: false }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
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
// A pergunta responde sim e guarda-se para conferir o texto e o verbo.
const confirmar = vi.hoisted(() =>
  vi.fn<(mensagem: string, acao?: { verbo: string }) => Promise<boolean>>(async () => true),
);
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => confirmar }));

const Tvde = (await import("./Tvde")).default;

beforeEach(() => {
  escritas.length = 0;
  viaCaixa.length = 0;
  contador = 0;
  mostrarToast.mockClear();
  confirmar.mockClear();
  exigirRede.mockClear();
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** A linha da lista que abre o menu. */
function linhaDaSemana(n: number) {
  const linha = screen
    .getAllByRole("button")
    .find(
      (b) =>
        b.getAttribute("aria-haspopup") === "dialog" && b.textContent?.startsWith(`Semana ${n} ·`),
    );
  if (!linha) throw new Error(`Sem linha para a semana ${n}`);
  return linha;
}

/** Faz na página o que a pessoa faz: abre o menu da semana e escolhe a ação. */
async function fazer(c: CasoTvdeLancamento) {
  dados = contaTvdeLancamento(c);
  cfg = cfgContaTvdeLancamento(c.cfgConta);
  render(
    <MemoryRouter>
      <Tvde />
    </MemoryRouter>,
  );
  const op = c.operacao;
  await userEvent.click(linhaDaSemana(op.n));
  const acao = op.tipo === "registar" ? "Registar receita" : "Desfazer lançamento";
  await userEvent.click(await screen.findByRole("button", { name: acao }));
}

describe("paridade de registar e desfazer a receita com a app nativa", () => {
  test.each(CASOS_TVDE_LANCAMENTO.filter((c) => !c.soNativa).map((c) => [c.nome, c] as const))(
    "%s",
    async (_nome, c) => {
      await fazer(c);
      const esperado = c.naWeb ?? c.esperado;
      // A web pergunta mesmo do que a nativa recusa antes de perguntar (e só depois grava ou recusa).
      const pergunta = c.perguntaNaWeb ?? c.pergunta;
      if ("recusado" in esperado) {
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(esperado.recusado));
        expect(escritas).toEqual([]);
        expect(viaCaixa).toEqual([]);
        if (pergunta) expect(confirmar).toHaveBeenCalledWith(pergunta, { verbo: "Registar" });
        return;
      }
      await waitFor(() => expect(escritas.length).toBe(1));
      expect(escritas[0].caminho).toBe("users/u1/fin_v5");
      expect(escritas.map((e) => canonico(e.patch))).toEqual([canonico(esperado.pacote)]);
      // Nada pela caixa e a rede pedida (na web não faz nada, mas o serviço pede-a).
      expect(viaCaixa).toEqual([]);
      expect(exigirRede).toHaveBeenCalledTimes(1);
      if (pergunta) expect(confirmar).toHaveBeenCalledWith(pergunta, { verbo: "Registar" });
      else expect(confirmar).not.toHaveBeenCalled();
      if (c.aviso && !c.naWeb)
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(c.aviso));
    },
  );
});
