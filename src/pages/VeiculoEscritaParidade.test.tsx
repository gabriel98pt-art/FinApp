// @vitest-environment jsdom

// Paridade da ESCRITA do Veículo (fase P8c), lado da web: a página `Veiculo` de verdade, com os
// serviços a sério e só o ponto de escrita simulado (`gravarValor`, `gravarPatch`, e o `push` do
// Firebase com ids que se contam desde 1). O pacote que chega tem de ser, byte a byte, o de
// `testes/casosVeiculoEscrita.ts`, escrito à mão e igual ao que a app nativa grava com os mesmos
// casos (`movel/ecras/EcraVeiculoEscrita.test.tsx`) e ao que as funções puras e os serviços dão
// sozinhos (`services/veiculoEscrita.test.ts`). Onde a web difere de propósito, o caso diz-o
// (`naWeb`, `semMensagemNaWeb`).

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, DadosVeiculo } from "../types";
import {
  CASOS_VEICULO_ESCRITA,
  FIXA_AUTOMATICA,
  cfgVeiculoEscrita,
  contaVeiculoEscrita,
  type CasoVeiculoEscrita,
} from "../testes/casosVeiculoEscrita";
import { canonico } from "../testes/casosParcelasEscrita";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  update: vi.fn(),
}));
const pacotes: Record<string, unknown>[] = [];
vi.mock("../services/outbox", () => ({
  exigirRede: async () => {},
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub?: string) => {
    pacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
  },
}));
vi.mock("../stores/historicoStore", async (original) => ({
  ...(await original<typeof import("../stores/historicoStore")>()),
  snapshotHistorico: vi.fn(),
}));
vi.mock("../services/cfgService", () => ({}));
vi.mock("../hooks/useMediaQuery", () => ({ useMediaQuery: () => false }));

let cfg: ConfigConta = cfgVeiculoEscrita("eletrico");
let mesVisivel = "2026-07";
let dados: DadosVeiculo = contaVeiculoEscrita();
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) => s({ dados, carregado: true, erro: false }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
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
// As perguntas («Apagar este abastecimento?») respondem sim e guardam-se para conferir o texto.
const confirmar = vi.hoisted(() => vi.fn<(mensagem: string) => Promise<boolean>>(async () => true));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => confirmar }));

const Veiculo = (await import("./Veiculo")).default;

beforeEach(() => {
  pacotes.length = 0;
  contador = 0;
  mostrarToast.mockClear();
  confirmar.mockClear();
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const apagarCampo = (campo: HTMLElement) => userEvent.type(campo, "{Backspace}".repeat(14));
const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** A linha da lista que abre o menu Editar e Apagar. */
function linhaDe(nome: string, data?: string) {
  const linha = screen
    .getAllByRole("button")
    .find(
      (b) =>
        b.getAttribute("aria-haspopup") === "dialog" &&
        b.textContent?.startsWith(nome) &&
        (data === undefined || b.textContent.includes(ddmm(data))),
    );
  if (!linha) throw new Error(`Sem linha para ${nome} ${data ?? ""}`);
  return linha;
}

/** Abre a aba, a linha e o menu e escolhe a ação. */
async function noMenu(aba: string, nome: string, data: string | undefined, acao: string) {
  await userEvent.click(screen.getByRole("tab", { name: aba }));
  await userEvent.click(linhaDe(nome, data));
  await userEvent.click(await screen.findByRole("button", { name: acao }));
}

/** Escolhe uma opção de um seletor (um botão cujo nome começa pelo rótulo). */
async function escolher(folha: ReturnType<typeof within>, rotulo: RegExp, opcao: string) {
  await userEvent.click(folha.getByRole("button", { name: rotulo }));
  await userEvent.click(screen.getByRole("button", { name: opcao }));
}

async function campoDigitos(folha: ReturnType<typeof within>, rotulo: string, digitos: string) {
  const campo = folha.getByLabelText(rotulo);
  await apagarCampo(campo);
  if (digitos !== "") await userEvent.type(campo, digitos);
}

async function escrever(campo: HTMLElement, texto: string) {
  await userEvent.clear(campo);
  if (texto !== "") await userEvent.type(campo, texto);
}

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoVeiculoEscrita) {
  dados = contaVeiculoEscrita();
  cfg = cfgVeiculoEscrita(c.tipoVeiculo ?? "eletrico");
  mesVisivel = c.mes ?? "2026-07";
  render(
    <MemoryRouter>
      <Veiculo />
    </MemoryRouter>,
  );
  const op = c.operacao;

  if (op.tipo === "alternarPaga") {
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));
    const f = dados.despesasFixas.find((x) => x.id === op.fixaId)!;
    const botao = screen
      .getAllByRole("button")
      .find((b) => b.getAttribute("aria-label")?.startsWith(`${f.descricao} — `));
    await userEvent.click(botao!);
    return;
  }

  if (op.tipo === "apagarCarga" || op.tipo === "apagarDespesa" || op.tipo === "apagarKm") {
    if (op.tipo === "apagarCarga") {
      const x = dados.cargas.find((i) => i.id === op.id)!;
      await noMenu("Abastecimentos", x.local, x.data, "Apagar");
    } else if (op.tipo === "apagarDespesa") {
      const x = dados.despesas.find((i) => i.id === op.id)!;
      await noMenu("Despesas", x.descricao ?? x.categoria, x.data, "Apagar");
    } else {
      const x = dados.quilometragem.find((i) => i.id === op.id)!;
      await noMenu("Km", `${x.km.toLocaleString("pt-PT")} km`, x.data, "Apagar");
    }
    return;
  }

  if (op.tipo === "criarKm") {
    await userEvent.click(screen.getByRole("tab", { name: "Km" }));
    await userEvent.click(screen.getByRole("button", { name: "Registar quilometragem" }));
  } else if (op.tipo === "editarKm") {
    const x = dados.quilometragem.find((i) => i.id === op.id)!;
    await noMenu("Km", `${x.km.toLocaleString("pt-PT")} km`, x.data, "Editar");
  } else if (op.tipo === "editarCarga") {
    const x = dados.cargas.find((i) => i.id === op.id)!;
    await noMenu("Abastecimentos", x.local, x.data, "Editar");
  } else {
    const x = dados.despesas.find((i) => i.id === op.id)!;
    await noMenu("Despesas", x.descricao ?? x.categoria, x.data, "Editar");
  }

  if (op.tipo === "criarKm" || op.tipo === "editarKm") {
    const f = within(
      await screen.findByRole("dialog", {
        name: op.tipo === "criarKm" ? "Registar quilometragem" : "Editar quilometragem",
      }),
    );
    if (op.tipo === "editarKm" && op.kmAoAbrir !== undefined) {
      expect((f.getByLabelText("Km") as HTMLInputElement).value).toBe(op.kmAoAbrir);
    }
    if (op.km !== undefined) await escrever(f.getByLabelText("Km"), op.km);
    if (op.data) {
      await userEvent.click(f.getByRole("button", { name: op.data === "hoje" ? "Hoje" : "Ontem" }));
    }
    if (op.nota !== undefined) await escrever(f.getByLabelText("Descrição (opcional)"), op.nota);
    await userEvent.click(
      f.getByRole("button", { name: op.tipo === "criarKm" ? "Registar" : "Guardar alterações" }),
    );
    return;
  }

  if (op.tipo === "editarDespesa") {
    const f = within(await screen.findByRole("dialog", { name: "Editar despesa" }));
    const p = op.passos;
    if (op.descricaoAoAbrir !== undefined) {
      expect((f.getByLabelText("Descrição") as HTMLInputElement).value).toBe(op.descricaoAoAbrir);
    }
    if (p.digitos !== undefined) await campoDigitos(f, "Quanto?", p.digitos);
    if (p.data) {
      await userEvent.click(f.getByRole("button", { name: p.data === "hoje" ? "Hoje" : "Ontem" }));
    }
    if (p.conta !== undefined) {
      await escolher(f, /^Conta\/cartão/, p.conta === "" ? "Sem conta" : p.conta);
    }
    if (p.descricao !== undefined) await escrever(f.getByLabelText("Descrição"), p.descricao);
    await userEvent.click(f.getByRole("button", { name: "Guardar alterações" }));
    return;
  }

  if (op.tipo === "editarCarga") {
    const f = within(await screen.findByRole("dialog", { name: "Editar abastecimento" }));
    const p = op.passos;
    const eletrico = (dados.cargas.find((i) => i.id === op.id)!.kwh ?? 0) > 0;
    const unidade = (c.tipoVeiculo ?? "eletrico") === "combustao" || !eletrico ? "litro" : "kWh";
    if (p.modo === "unidade") {
      await userEvent.click(f.getByRole("button", { name: `€/${unidade}` }));
    }
    if (p.digitos !== undefined) {
      await campoDigitos(f, p.modo === "unidade" ? `Preço por ${unidade}` : "Quanto?", p.digitos);
    }
    if (p.quantidade !== undefined) {
      await escrever(f.getByLabelText(unidade === "kWh" ? "kWh" : "Litros"), p.quantidade);
    }
    if (p.data) {
      await userEvent.click(f.getByRole("button", { name: p.data === "hoje" ? "Hoje" : "Ontem" }));
    }
    if (p.local !== undefined) await userEvent.click(f.getByRole("radio", { name: p.local }));
    if (p.conta !== undefined) {
      await escolher(f, /^Conta\/cartão/, p.conta === "" ? "Sem conta" : p.conta);
    }
    if (p.sessao !== undefined) await escrever(f.getByLabelText("Sessão (opcional)"), p.sessao);
    if (p.nota !== undefined) await escrever(f.getByLabelText("Descrição (opcional)"), p.nota);
    if (p.frota !== undefined) {
      const caixa = f.getByLabelText("Recarga da frota") as HTMLInputElement;
      if (caixa.checked !== p.frota) await userEvent.click(caixa);
    }
    await userEvent.click(f.getByRole("button", { name: "Guardar alterações" }));
  }
}

describe("paridade da escrita do Veículo com a app nativa", () => {
  test.each(CASOS_VEICULO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    const esperado = c.naWeb ?? c.esperado;
    if ("recusado" in esperado) {
      if (c.semMensagemNaWeb) {
        // O HTML trava antes (o campo é obrigatório): nada se grava nem se diz.
        await new Promise((r) => setTimeout(r, 50));
        expect(mostrarToast).not.toHaveBeenCalled();
      } else {
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(esperado.recusado));
      }
      expect(pacotes).toEqual([]);
      return;
    }
    await waitFor(() => expect(pacotes.length).toBe(1));
    expect(pacotes.map(canonico)).toEqual([canonico(esperado.pacote)]);
    if (c.aviso && !c.naWeb)
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(c.aviso));
    if (c.pergunta) expect(confirmar).toHaveBeenCalledWith(c.pergunta);
  });

  test("a fixa em débito automático não oferece botão: o selo só mostra o estado", async () => {
    dados = contaVeiculoEscrita();
    cfg = cfgVeiculoEscrita("eletrico");
    mesVisivel = "2026-07";
    render(
      <MemoryRouter>
        <Veiculo />
      </MemoryRouter>,
    );
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));
    const automatica = dados.despesasFixas.find((f) => f.id === FIXA_AUTOMATICA)!;
    expect(
      screen
        .queryAllByRole("button")
        .some((b) => b.getAttribute("aria-label")?.startsWith(`${automatica.descricao} — `)),
    ).toBe(false);
    // O selo de uma fixa em débito automático é um texto e não um botão.
    expect(screen.getAllByText("Pago").length).toBeGreaterThan(0);
  });
});
