// @vitest-environment jsdom

// Paridade da ESCRITA do TVDE (fase P8e), lado da web: a página `Tvde` de verdade, com os serviços
// a sério e só o ponto de escrita simulado (`gravarValor`, `gravarPatch` e o `push` do Firebase com
// ids que se contam desde 1). O pacote que chega tem de ser, byte a byte, o de
// `testes/casosTvdeEscrita.ts`, escrito à mão e igual ao que a app nativa grava
// (`movel/ecras/EcraTvdeEscrita.test.tsx`) e ao que as funções puras e os serviços dão sozinhos
// (`services/tvdeEscrita.test.ts`). Onde a web difere de propósito, o caso diz-o (`naWeb`,
// `semMensagemNaWeb`): a nativa é mais estrita (pergunta 39). Nada aqui toca em
// `lancarReceitaSemana` nem em `desfazerLancamentoSemana` (P8f).

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, DadosTvde, DadosVeiculo } from "../types";
import {
  CASOS_TVDE_ESCRITA,
  cfgContaTvdeEscrita,
  contaTvdeEscrita,
  dadosDepois,
  veiculoTvdeEscrita,
  type CasoTvdeEscrita,
  type PassosSemana,
} from "../testes/casosTvdeEscrita";
import { canonico } from "../testes/casosParcelasEscrita";
import { CAMPOS_DINHEIRO_SEMANA } from "../utils/tvde-e-veiculo/montarSemanaTvde";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const pacotes: Record<string, unknown>[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
}));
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
vi.mock("../hooks/useMediaQuery", () => ({ useMediaQuery: () => false }));

let cfg: ConfigConta = cfgContaTvdeEscrita();
let dados: DadosTvde = contaTvdeEscrita();
let veiculo: DadosVeiculo = veiculoTvdeEscrita();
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
// As perguntas («Apagar a semana 16?») respondem sim e guardam-se para conferir o texto.
const confirmar = vi.hoisted(() => vi.fn<(mensagem: string) => Promise<boolean>>(async () => true));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => confirmar }));

const Tvde = (await import("./Tvde")).default;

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

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const apagarCampo = (campo: HTMLElement) => userEvent.type(campo, "{Backspace}".repeat(14));

async function escrever(campo: HTMLElement, texto: string) {
  await userEvent.clear(campo);
  if (texto !== "") await userEvent.type(campo, texto);
}

/** Escreve dígitos num campo de dinheiro, a partir do zero («» deixa-o vazio). */
async function digitar(campo: HTMLElement, digitos: string) {
  await apagarCampo(campo);
  if (digitos !== "") await userEvent.type(campo, digitos);
}

/** A linha da lista que abre o menu Editar e Apagar. */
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

/** O formulário de um bloco dos Extras, pelo título. */
function formulario(titulo: string) {
  const form = screen.getByText(titulo).closest("form");
  if (!form) throw new Error(`Sem formulário ${titulo}`);
  return within(form);
}

async function preencherSemana(folha: ReturnType<typeof within>, passos: PassosSemana) {
  for (const [k, nome] of CAMPOS_DINHEIRO_SEMANA) {
    const d = passos.digitos?.[k];
    if (d !== undefined) await digitar(folha.getByLabelText(new RegExp(`^${escapar(nome)}`)), d);
  }
  if (passos.horas !== undefined) await escrever(folha.getByLabelText("Horas"), passos.horas);
  if (passos.viag !== undefined) await escrever(folha.getByLabelText("Viagens"), passos.viag);
  if (passos.pct !== undefined) await escrever(folha.getByLabelText("% frota"), passos.pct);
}

let ultimo: ReturnType<typeof render>;
const ecra = () => (
  <MemoryRouter>
    <Tvde />
  </MemoryRouter>
);

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoTvdeEscrita) {
  dados = contaTvdeEscrita(c.cfgTvde);
  cfg = cfgContaTvdeEscrita();
  veiculo = veiculoTvdeEscrita();
  ultimo = render(ecra());
  const op = c.operacao;

  if (op.tipo === "criarSemana" || op.tipo === "editarSemana") {
    if (op.tipo === "criarSemana") {
      await userEvent.click(screen.getByRole("button", { name: "Registar semana" }));
    } else {
      await userEvent.click(linhaDaSemana(op.n));
      await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
    }
    const folha = within(
      await screen.findByRole("dialog", { name: new RegExp(`^Semana ${op.n} ·`) }),
    );
    // O que a folha mostra ao abrir.
    for (const [k, nome] of CAMPOS_DINHEIRO_SEMANA) {
      const esperado = op.aoAbrir?.dinheiro?.[k];
      if (esperado === undefined) continue;
      const campo = folha.getByLabelText(new RegExp(`^${escapar(nome)}`)) as HTMLInputElement;
      expect(campo.value).toBe(esperado);
    }
    if (op.aoAbrir?.horas) {
      expect((folha.getByLabelText("Horas") as HTMLInputElement).value).toBe(op.aoAbrir.horas.web);
    }
    if (op.aoAbrir?.pct) {
      expect((folha.getByLabelText("% frota") as HTMLInputElement).value).toBe(op.aoAbrir.pct.web);
    }
    await preencherSemana(folha, op.passos);
    await userEvent.click(folha.getByRole("button", { name: "Guardar semana" }));
    return;
  }

  if (op.tipo === "apagarSemana") {
    await userEvent.click(linhaDaSemana(op.n));
    await userEvent.click(await screen.findByRole("button", { name: "Apagar" }));
    return;
  }

  await userEvent.click(screen.getByRole("tab", { name: "Extras" }));
  if (op.tipo === "escolherConta") {
    const seletor = screen.getByRole("combobox", { name: "Conta destino da receita" });
    await userEvent.selectOptions(seletor, op.conta);
    return;
  }
  if (op.tipo === "escolherFonte") {
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Fonte da receita" }),
      op.fonte,
    );
    return;
  }
  if (op.tipo === "apagarDespesa") {
    const d = dados.despesas.find((x) => x.id === op.id)!;
    await userEvent.click(screen.getByRole("button", { name: `Apagar ${d.descricao}` }));
    return;
  }
  if (op.tipo === "segSocial") {
    const form = formulario("Segurança Social (por mês de pagamento)");
    if (op.mes !== undefined)
      fireEvent.change(screen.getByLabelText("Mês de pagamento"), { target: { value: op.mes } });
    const valor = screen
      .getByText("Segurança Social (por mês de pagamento)")
      .closest("form")!
      .querySelector("input:not([type=month])") as HTMLElement;
    await digitar(valor, op.digitos);
    await userEvent.click(form.getByRole("button", { name: "Guardar" }));
    return;
  }
  // criarDespesa
  const form = formulario("Despesas do TVDE");
  await digitar(form.getByLabelText("Quanto?"), op.digitos);
  await escrever(form.getByLabelText("Descrição"), op.descricao);
  await userEvent.click(form.getByRole("button", { name: "Registar" }));
}

/** O lucro que a lista de semanas mostra para a semana `n`. */
function lucroMostrado(container: HTMLElement, n: number): string | undefined {
  const linha = Array.from(container.querySelectorAll("[class*=_semana_]")).find((l) =>
    (l.querySelector("[class*=semanaNome]")?.textContent ?? "").startsWith(`Semana ${n} ·`),
  );
  return linha?.querySelector("[class*=semanaLucro]")?.textContent?.trim();
}

describe("paridade da escrita do TVDE com a app nativa", () => {
  test.each(CASOS_TVDE_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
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
      if (c.semPergunta) expect(confirmar).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(pacotes.length).toBe(1));
    expect(pacotes.map(canonico)).toEqual([canonico(esperado.pacote)]);
    if (c.aviso && !c.naWeb)
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(c.aviso));
    if (c.pergunta) expect(confirmar).toHaveBeenCalledWith(c.pergunta);
    if (c.lucroDepois && !c.naWeb) {
      // O lucro que a lista mostra depois de gravar é o do `eur` (que arredonda).
      dados = dadosDepois(dados, pacotes);
      ultimo.rerender(ecra());
      await waitFor(() =>
        expect(lucroMostrado(ultimo.container, c.lucroDepois!.n)).toBe(c.lucroDepois!.texto),
      );
    }
  });
});
