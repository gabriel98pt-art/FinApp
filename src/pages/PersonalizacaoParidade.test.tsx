// @vitest-environment jsdom

// Paridade da ESCRITA da Personalização (fase P9b), lado da web: a página `Definicoes` de verdade,
// os serviços a sério e só o ponto de escrita simulado. O pacote que chega e o aviso (nenhum) têm
// de ser, byte a byte, os de `testes/casosPersonalizacao.ts`, escritos à mão e iguais aos que a app
// nativa grava com os mesmos casos (`movel/ecras/EcraPersonalizacao.test.tsx`) e aos que os
// serviços dão sozinhos (`services/personalizacao.test.ts`). Os casos `forcado` pedem um valor que
// os seletores nunca oferecem: a web não os consegue pedir, e confere-se só que nada se grava.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CORES_CATEGORIA } from "../constants/aparenciaCategoria";
import { KPIS_POR_PAGINA } from "../constants/kpis";
import {
  CASOS_PERSONALIZACAO,
  contaDoCasoPersonalizacao,
  TITULO_DA_NOTIFICACAO,
  type CasoPersonalizacao,
} from "../testes/casosPersonalizacao";
import { canonico } from "../testes/casosParcelasEscrita";
import type { ConfigConta, TipoNotificacao } from "../types";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({ onValue: vi.fn(), ref: () => ({}), update: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
const snapshotHistorico = vi.hoisted(() => vi.fn());
vi.mock("../stores/historicoStore", async (original) => ({
  ...(await original<typeof import("../stores/historicoStore")>()),
  snapshotHistorico,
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

let cfg: ConfigConta = contaDoCasoPersonalizacao();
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

beforeEach(() => {
  pacotes.length = 0;
  mostrarToast.mockClear();
  snapshotHistorico.mockClear();
});
afterEach(() => vi.restoreAllMocks());

/** O texto da pílula de uma chave, como a pessoa o lê. */
const textoDaPilula = (pagina: string, chave: string) =>
  KPIS_POR_PAGINA.find((p) => p.id === pagina)?.textos?.[chave] ?? chave;
const tituloDaPagina = (pagina: string) => KPIS_POR_PAGINA.find((p) => p.id === pagina)?.titulo;

async function abrirVeiculo() {
  await userEvent.click(screen.getByRole("button", { name: /^Veículo/ }));
  return within(await screen.findByRole("dialog", { name: "Veículo" }));
}

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoPersonalizacao) {
  cfg = contaDoCasoPersonalizacao(c.ajuste);
  render(<Definicoes />);
  const op = c.operacao;
  // A web não consegue pedir um valor que os seletores nunca oferecem.
  if (c.forcado) return;

  switch (op.tipo) {
    case "corVeiculo": {
      const f = await abrirVeiculo();
      await userEvent.click(f.getByRole("button", { name: /^Cor do Veículo/ }));
      await userEvent.click(
        screen.getByRole("button", { name: op.valor ? `Cor ${op.valor}` : "Cor automática" }),
      );
      return;
    }
    case "corBotao":
      await userEvent.click(screen.getByRole("button", { name: "Cor do botão flutuante" }));
      await userEvent.click(
        await screen.findByRole("button", { name: `Cor do botão em ${op.nome}` }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: op.valor ? `Cor ${op.valor}` : "Cor automática" }),
      );
      return;
    case "iconeVeiculo": {
      const f = await abrirVeiculo();
      await userEvent.click(f.getByRole("button", { name: /^Ícone das despesas/ }));
      await userEvent.click(screen.getByRole("button", { name: op.valor ?? "Sem ícone" }));
      return;
    }
    case "notificacao": {
      await userEvent.click(screen.getByRole("button", { name: "Notificações" }));
      const f = within(await screen.findByRole("dialog", { name: "Notificações" }));
      await userEvent.click(
        f.getByRole("switch", { name: TITULO_DA_NOTIFICACAO[op.alvo as TipoNotificacao] }),
      );
      return;
    }
    case "destaque": {
      await userEvent.click(screen.getByRole("button", { name: "Número em destaque" }));
      const f = within(await screen.findByRole("dialog", { name: "Número em destaque" }));
      const grupo = within(f.getByRole("radiogroup", { name: tituloDaPagina(op.pagina) }));
      await userEvent.click(grupo.getByRole("radio", { name: textoDaPilula(op.pagina, op.chave) }));
      return;
    }
  }
}

describe("paridade da escrita da Personalização com a app nativa", () => {
  test.each(CASOS_PERSONALIZACAO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // Os seletores nunca oferecem o valor: nada se pede, nada se grava, nada se diz.
      await new Promise((r) => setTimeout(r, 30));
      expect(pacotes).toEqual([]);
      expect(mostrarToast).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(pacotes.length).toBe(1));
    expect(pacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    expect(snapshotHistorico).toHaveBeenCalledTimes(c.esperado.desfazer ? 1 : 0);
    // A web não avisa o sucesso de nenhuma destas.
    await new Promise((r) => setTimeout(r, 30));
    expect(mostrarToast).not.toHaveBeenCalled();
  });
});

describe("o que a web oferece, para a nativa oferecer o mesmo", () => {
  test("o seletor de cor da Receita tem as 27 cores da grelha e nenhum verde", async () => {
    cfg = contaDoCasoPersonalizacao();
    render(<Definicoes />);
    await userEvent.click(screen.getByRole("button", { name: "Cor do botão flutuante" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cor do botão em Receita" }));
    const dialogo = within(await screen.findByRole("dialog", { name: "Cor do botão em Receita" }));
    const nomes = dialogo
      .getAllByRole("button", { name: /^Cor #/ })
      .map((b) => b.getAttribute("aria-label"));
    expect(nomes).toEqual(CORES_CATEGORIA.map((c) => `Cor ${c}`));
    expect(nomes).not.toContain("Cor #22c55e");
  });

  test("com o módulo Veículo desligado a web esconde a cor e o ícone (a nativa mostra-os desligados)", async () => {
    cfg = { ...contaDoCasoPersonalizacao(), showVeiculo: false };
    render(<Definicoes />);
    const f = await abrirVeiculo();
    expect(f.queryByRole("button", { name: /^Cor do Veículo/ })).toBeNull();
    expect(f.queryByRole("button", { name: /^Ícone das despesas/ })).toBeNull();
  });

  test("as linhas dizem Padrão e depois Personalizada ou Escolhido", async () => {
    cfg = contaDoCasoPersonalizacao();
    const { unmount } = render(<Definicoes />);
    let f = await abrirVeiculo();
    expect(f.getByRole("button", { name: "Cor do VeículoPadrão" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Ícone das despesasPadrão" })).toBeTruthy();
    unmount();
    cfg = contaDoCasoPersonalizacao({
      categoriaCor: { Veículo: "#ef4444" },
      categoriaIcone: { Veículo: "car" },
    });
    render(<Definicoes />);
    f = await abrirVeiculo();
    expect(f.getByRole("button", { name: "Cor do VeículoPersonalizada" })).toBeTruthy();
    expect(f.getByRole("button", { name: "Ícone das despesasEscolhido" })).toBeTruthy();
  });
});
