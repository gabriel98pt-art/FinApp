// @vitest-environment jsdom

// Paridade da ESCRITA de parcelas (fase P5c), lado da web: a página `Parcelas` de verdade, com os
// serviços a sério e só o ponto de escrita simulado (`gravarValor` e `gravarPatch`, com o id fixo).
// O pacote que chega tem de ser, byte a byte, o de `testes/casosParcelasEscrita.ts`, escrito à mão
// e igual ao que a app nativa grava com os mesmos casos (`movel/ecras/SecaoParcelas.test.tsx`) e
// ao que os serviços dão sozinhos (`services/parcelasEscrita.test.ts`).
//
// O estorno não tem botão na web (só existe o serviço): corre-se o serviço. O cartão de um
// pagamento é da página Despesas (a mesma `atualizarDespesa`): fica só na nativa.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  canonico,
  CASOS_MENU_PARCELA,
  CASOS_PARCELAS_ESCRITA,
  cfgEscrita,
  despesasEscrita,
  HOJE_ESCRITA,
  MES_ESCRITA,
  parcelasEscrita,
  type CasoParcelaEscrita,
} from "../testes/casosParcelasEscrita";
import { lista } from "../testes/dobras";
import { acoesDaParcela } from "../utils/cartoes-e-parcelas/acoesParcela";
import { rotuloMes } from "../utils/lancamentos/calculos";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
}));
vi.mock("../stores/historicoStore", () => ({ snapshotHistorico: vi.fn() }));
const pacotes: Record<string, unknown>[] = [];
vi.mock("../services/outbox", () => ({
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    pacotes.push({ [caminho]: valor });
  },
  gravarPatch: async (_uid: string, patch: Record<string, unknown>, sub = "") => {
    pacotes.push(
      sub ? Object.fromEntries(Object.entries(patch).map(([k, v]) => [`${sub}/${k}`, v])) : patch,
    );
  },
}));

let mesVisivel = MES_ESCRITA;
let cfgAtual = cfgEscrita;
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(parcelasEscrita)),
}));
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(despesasEscrita)),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg: cfgAtual, carregado: true, erro: false }),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: mesVisivel }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
const mostrarToast = vi.hoisted(() => vi.fn());
vi.mock("../stores/toastStore", () => ({ mostrarToast }));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const SecaoParcelas = (await import("./Parcelas")).default;
const { estornarMesParcela } = await import("../services/parcelasService");

beforeEach(() => {
  pacotes.length = 0;
  mostrarToast.mockClear();
  mesVisivel = MES_ESCRITA;
  cfgAtual = cfgEscrita;
  // Só a data: os temporizadores reais continuam (o userEvent espera por eles).
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
});
afterEach(() => vi.useRealTimers());

const descricaoDe = (id: string) => parcelasEscrita.find((p) => p.id === id)!.descricao;

/** Toca na linha da parcela (as liquidadas ficam numa folha à parte). */
async function abrirMenu(id: string, liquidada = false) {
  render(<SecaoParcelas />);
  if (liquidada) await userEvent.click(screen.getByRole("button", { name: /Liquidadas/ }));
  await userEvent.click(screen.getByText(descricaoDe(id)));
  return screen.findByRole("dialog", { name: descricaoDe(id) });
}

const apagarCampo = (campo: HTMLElement) => userEvent.type(campo, "{Backspace}".repeat(14));

async function editar(muda: Extract<CasoParcelaEscrita["operacao"], { tipo: "editar" }>["muda"]) {
  await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
  const folha = await screen.findByRole("dialog", { name: "Editar parcela" });
  const f = within(folha);
  if (muda.digitosTotal !== undefined) {
    await apagarCampo(f.getByLabelText("Quanto no total?"));
    await userEvent.type(f.getByLabelText("Quanto no total?"), muda.digitosTotal);
  }
  if (muda.descricao !== undefined) {
    await userEvent.clear(f.getByLabelText("Descrição"));
    await userEvent.type(f.getByLabelText("Descrição"), muda.descricao);
  }
  if (muda.numParcelas !== undefined) {
    await userEvent.clear(f.getByLabelText("Nº parcelas"));
    await userEvent.type(f.getByLabelText("Nº parcelas"), muda.numParcelas);
  }
  if (muda.primeiroMes !== undefined) {
    fireEvent.change(f.getByLabelText("Primeiro mês"), { target: { value: muda.primeiroMes } });
  }
  if (muda.dia !== undefined) {
    await userEvent.clear(f.getByLabelText("Dia do vencimento"));
    if (muda.dia) await userEvent.type(f.getByLabelText("Dia do vencimento"), muda.dia);
  }
  if (muda.categoria !== undefined) {
    await userEvent.click(f.getByRole("button", { name: /^Categoria/ }));
    await userEvent.click(screen.getByRole("button", { name: muda.categoria }));
  }
  if (muda.cartao !== undefined) {
    await userEvent.click(f.getByRole("button", { name: /^Cartão/ }));
    await userEvent.click(screen.getByRole("button", { name: muda.cartao || "Sem cartão" }));
  }
  if (muda.intermediador !== undefined) {
    await userEvent.click(f.getByRole("button", { name: /^Serviço de prestações/ }));
    await userEvent.click(
      screen.getByRole("button", { name: muda.intermediador || "Nenhum serviço" }),
    );
  }
  if (muda.debitoDireto !== undefined) {
    const caixa = f.getByRole("checkbox", { name: /Débito direto/ });
    if ((caixa as HTMLInputElement).checked !== muda.debitoDireto) await userEvent.click(caixa);
  }
  await userEvent.click(f.getByRole("button", { name: "Guardar alterações" }));
  return folha;
}

/** Faz na página o que a pessoa faz. Devolve a frase que a página mostrou, se mostrou. */
async function fazer(c: CasoParcelaEscrita) {
  mesVisivel = c.mes ?? MES_ESCRITA;
  cfgAtual = c.cfg ?? cfgEscrita;
  const op = c.operacao;
  const mes = mesVisivel;
  const p = parcelasEscrita.find((x) => x.id === c.alvo);
  switch (op.tipo) {
    case "pagarMes": {
      await abrirMenu(c.alvo);
      const proximo = acoesDaParcela(p!, despesasEscrita, mes, HOJE_ESCRITA).pagarMes!;
      await userEvent.click(
        await screen.findByRole("button", { name: `Pagar ${rotuloMes(proximo).split(" ")[0]}` }),
      );
      return;
    }
    case "pagarTudo":
      await abrirMenu(c.alvo);
      await userEvent.click(await screen.findByRole("button", { name: "Pagar tudo" }));
      return;
    case "estornar": {
      // Sem botão na web: o serviço, com o mês que a regra da nativa escolhe.
      const m = acoesDaParcela(p!, despesasEscrita, mes, HOJE_ESCRITA).estornar!;
      await estornarMesParcela("u1", p!, m, despesasEscrita);
      return;
    }
    case "ajustarValor":
    case "usarAutomatico":
    case "ajustarVarios": {
      await abrirMenu(c.alvo);
      await userEvent.click(await screen.findByRole("button", { name: "Ajustar valores por mês" }));
      const folha = await screen.findByRole("dialog", {
        name: `Valores por mês — ${descricaoDe(c.alvo)}`,
      });
      const f = within(folha);
      if (op.tipo === "usarAutomatico") {
        await userEvent.click(
          f.getByRole("button", { name: `Usar valor automático em ${rotuloMes(op.mes)}` }),
        );
        return;
      }
      const acertos =
        op.tipo === "ajustarVarios" ? op.acertos : [{ mes: op.mes, digitos: op.digitos }];
      for (const a of acertos) {
        const campo = f.getByLabelText(`Valor de ${rotuloMes(a.mes)}`);
        await apagarCampo(campo);
        await userEvent.type(campo, a.digitos);
        await userEvent.click(f.getByRole("button", { name: `Guardar ${rotuloMes(a.mes)}` }));
      }
      return;
    }
    case "editar":
      await abrirMenu(c.alvo);
      await editar(op.muda);
      return;
    case "apagar":
      await abrirMenu(c.alvo);
      await userEvent.click(await screen.findByRole("button", { name: "Apagar" }));
      return;
    case "adicionarServico":
      render(<SecaoParcelas />);
      await userEvent.type(screen.getByLabelText("Nome do serviço de prestações"), op.nome);
      await userEvent.click(screen.getByRole("button", { name: "Registar" }));
      return;
    case "removerServico":
      render(<SecaoParcelas />);
      await userEvent.click(screen.getByRole("button", { name: `Apagar ${op.nome}` }));
      return;
    case "cartaoDoPagamento":
      throw new Error("só a nativa");
  }
}

const casosDaWeb = CASOS_PARCELAS_ESCRITA.filter(
  (c) => !c.soNativa || c.operacao.tipo === "estornar",
);

describe("paridade da escrita de parcelas com a app nativa", () => {
  test.each(casosDaWeb.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // Nada se grava. A frase vê-se no alerta da folha (editar) ou no aviso (serviços); o HTML
      // trava alguns campos antes de haver frase.
      await new Promise((r) => setTimeout(r, 30));
      expect(pacotes).toEqual([]);
      const frase = c.esperado.recusado;
      if (frase !== null && !c.semMensagemNaWeb) {
        if (c.operacao.tipo === "editar") {
          expect((await screen.findByRole("alert")).textContent).toBe(frase);
        } else {
          expect(mostrarToast).toHaveBeenCalledWith(frase);
        }
      }
      return;
    }
    const esperados = "pacote" in c.esperado ? [c.esperado.pacote] : c.esperado.pacotes;
    await waitFor(() => expect(pacotes.length).toBe(esperados.length));
    expect(pacotes.map(canonico)).toEqual(esperados.map(canonico));
  });
});

describe("o menu de cada parcela na web", () => {
  test.each(CASOS_MENU_PARCELA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    const dialogo = await abrirMenu(c.alvo, c.alvo === "pC");
    const nomes = within(dialogo)
      .getAllByRole("button")
      .map((b) => b.textContent?.trim() ?? "")
      .filter((t) => t !== "" && t !== "Fechar");
    expect(nomes).toEqual(c.web);
  });
});
