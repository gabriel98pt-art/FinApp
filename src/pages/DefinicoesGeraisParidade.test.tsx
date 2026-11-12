// @vitest-environment jsdom

// Paridade da ESCRITA das Definições gerais (fase P9a), lado da web: a página `Definicoes` de
// verdade, o `atualizarConfig` a sério e só o ponto de escrita simulado (`gravarPatch`). O pacote
// que chega e o aviso que a pessoa vê têm de ser, byte a byte, os de
// `testes/casosDefinicoesGerais.ts`, escritos à mão e iguais aos que a app nativa grava com os
// mesmos casos (`movel/ecras/EcraDefinicoesGerais.test.tsx`) e aos que os serviços dão sozinhos
// (`services/definicoesGerais.test.ts`). Os casos `forcado` pedem um valor que o `Seletor` nunca
// oferece: a web não os consegue pedir, e confere-se só que nada se grava.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CASOS_DEFINICOES_GERAIS,
  contaDoCasoDefinicoes,
  TEMA_INICIAL,
  type CasoDefinicoes,
} from "../testes/casosDefinicoesGerais";
import { canonico } from "../testes/casosParcelasEscrita";
import { DIAS_SEMANA_NOMES, MOEDAS } from "../utils/dados/montarDefinicoes";
import { TIPOS_VEICULO } from "../constants/veiculoPadrao";
import type { ConfigConta } from "../types";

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
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub = "") => {
    pacotes.push(
      Object.fromEntries(Object.entries(patch).map(([k, v]) => [sub ? `${sub}/${k}` : k, v])),
    );
  },
}));
vi.mock("../services/authService", () => ({
  sair: vi.fn(async () => {}),
  alterarSenha: vi.fn(async () => {}),
  apagarConta: vi.fn(async () => {}),
  mensagemDeErroSenhaAtual: (err: unknown) => String(err),
  SENHA_MINIMA: 8,
}));
vi.mock("../services/backupService", () => ({
  exportarBackup: vi.fn(async () => {}),
  importarBackup: vi.fn(async () => {}),
}));
vi.mock("../services/erroService", () => ({
  limparErros: vi.fn(async () => {}),
  observarErros: () => () => {},
}));

let cfg: ConfigConta = contaDoCasoDefinicoes();
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) =>
    s({ sessao: { uid: "u1", email: "eu@exemplo.pt" } }),
}));
const mostrarToast = vi.hoisted(() => vi.fn());
vi.mock("../stores/toastStore", async (original) => ({
  ...(await original<typeof import("../stores/toastStore")>()),
  mostrarToast,
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Definicoes = (await import("./Definicoes")).default;
const { useThemeStore } = await import("../stores/themeStore");

beforeEach(() => {
  pacotes.length = 0;
  mostrarToast.mockClear();
  useThemeStore.setState({ theme: TEMA_INICIAL });
});
afterEach(() => vi.restoreAllMocks());

const rotuloMoeda = (v: string) => MOEDAS.find((m) => m.valor === v)?.rotulo ?? v;
const rotuloTipo = (v: string) => TIPOS_VEICULO.find((t) => t.valor === v)?.rotulo ?? v;
const rotuloTema = { light: "Claro", dark: "Escuro", system: "Sistema" } as const;

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoDefinicoes) {
  cfg = contaDoCasoDefinicoes(c.ajuste);
  render(<Definicoes />);
  const op = c.operacao;
  // A web não consegue pedir um valor que o Seletor nunca oferece.
  if (c.forcado) return;

  switch (op.tipo) {
    case "tvde":
      await userEvent.click(screen.getByRole("switch", { name: "Módulo TVDE" }));
      return;
    case "discreto":
      await userEvent.click(screen.getByRole("switch", { name: "Modo discreto" }));
      return;
    case "moduloVeiculo": {
      await userEvent.click(screen.getByRole("button", { name: /^Veículo/ }));
      const f = within(await screen.findByRole("dialog", { name: "Veículo" }));
      await userEvent.click(f.getByRole("switch", { name: "Módulo Veículo" }));
      return;
    }
    case "tipoVeiculo": {
      await userEvent.click(screen.getByRole("button", { name: /^Veículo/ }));
      const f = within(await screen.findByRole("dialog", { name: "Veículo" }));
      await userEvent.click(f.getByRole("button", { name: "Tipo de veículo" }));
      await userEvent.click(screen.getByRole("button", { name: rotuloTipo(op.valor) }));
      return;
    }
    case "moeda":
      await userEvent.click(screen.getByRole("button", { name: "Moeda da conta" }));
      await userEvent.click(screen.getByRole("button", { name: rotuloMoeda(op.valor) }));
      return;
    case "inicioSemana":
      await userEvent.click(screen.getByRole("button", { name: "Início da semana" }));
      await userEvent.click(
        screen.getByRole("button", { name: DIAS_SEMANA_NOMES[Number(op.valor)] }),
      );
      return;
    case "tema":
      await userEvent.click(screen.getByRole("button", { name: "Tema" }));
      await userEvent.click(screen.getByRole("button", { name: rotuloTema[op.valor] }));
      return;
  }
}

describe("paridade da escrita das Definições gerais com a app nativa", () => {
  test.each(CASOS_DEFINICOES_GERAIS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // O Seletor nunca oferece o valor: nada se pede, nada se grava, nada se diz.
      await new Promise((r) => setTimeout(r, 30));
      expect(pacotes).toEqual([]);
      expect(mostrarToast).not.toHaveBeenCalled();
      return;
    }
    if ("semPacote" in c.esperado) {
      await new Promise((r) => setTimeout(r, 30));
      expect(pacotes).toEqual([]);
      expect(mostrarToast).not.toHaveBeenCalled();
      if (c.esperado.tema) expect(useThemeStore.getState().theme).toBe(c.esperado.tema);
      return;
    }
    const { pacote, aviso } = c.esperado;
    await waitFor(() => expect(pacotes.length).toBe(1));
    expect(pacotes.map(canonico)).toEqual([canonico(pacote)]);
    if (aviso === null) {
      await new Promise((r) => setTimeout(r, 30));
      expect(mostrarToast).not.toHaveBeenCalled();
    } else {
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(aviso));
    }
  });
});
