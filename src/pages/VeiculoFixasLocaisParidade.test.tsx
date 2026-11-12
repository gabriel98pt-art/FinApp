// @vitest-environment jsdom

// Paridade da ESCRITA das fixas e dos locais do Veículo (fase P8d), lado da web: a página `Veiculo`
// de verdade, com os serviços a sério (veículo e configuração) e só o ponto de escrita simulado
// (`gravarValor`, `gravarPatch`, o `update` do renomear e o `push` do Firebase com ids que se
// contam desde 1). O pacote que chega tem de ser, byte a byte, o de `testes/casosVeiculoFixasLocais.ts`,
// escrito à mão e igual ao que a app nativa grava (`movel/ecras/EcraVeiculoFixasLocais.test.tsx`) e
// ao que as funções puras e os serviços dão sozinhos (`services/veiculoFixasLocais.test.ts`). Ao
// editar e encerrar uma fixa a web reescreve-a inteira (outro pacote): aí compara-se o ESTADO FINAL
// da fixa. Onde a web difere de propósito, o caso diz-o (`naWeb`, `semMensagemNaWeb`).

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, DadosVeiculo } from "../types";
import {
  CASOS_FIXAS_LOCAIS,
  cfgFixasLocais,
  contaFixasLocais,
  estadoDaFixa,
  type CasoFixasLocais,
} from "../testes/casosVeiculoFixasLocais";
import { canonico } from "../testes/casosParcelasEscrita";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
const pacotes: Record<string, unknown>[] = [];
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  // O renomear escreve direto, um só `update` na raiz da conta.
  update: async (_r: unknown, patch: Record<string, unknown>) => {
    pacotes.push(patch);
  },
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

let cfg: ConfigConta = cfgFixasLocais();
let dados: DadosVeiculo = contaFixasLocais();
// O `cfgService` lê o veículo com `getState()` (a cascata de renomear): a loja falsa tem os dois.
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: Object.assign(
    (s: (e: unknown) => unknown) => s({ dados, carregado: true, erro: false }),
    { getState: () => ({ dados, carregado: true, erro: false }) },
  ),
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
// As perguntas («Apagar Lavagem?») respondem sim e guardam-se para conferir o texto.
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

async function escrever(campo: HTMLElement, texto: string) {
  await userEvent.clear(campo);
  if (texto !== "") await userEvent.type(campo, texto);
}

/** A linha da lista de fixas que abre o menu Editar e Apagar. */
function linhaDaFixa(nome: string) {
  const linha = screen
    .getAllByRole("button")
    .find((b) => b.getAttribute("aria-haspopup") === "dialog" && b.textContent?.startsWith(nome));
  if (!linha) throw new Error(`Sem linha para ${nome}`);
  return linha;
}

/** Faz na página o que a pessoa faz. */
async function fazer(c: CasoFixasLocais) {
  dados = contaFixasLocais();
  cfg = cfgFixasLocais();
  render(
    <MemoryRouter>
      <Veiculo />
    </MemoryRouter>,
  );
  const op = c.operacao;

  if (op.tipo === "criarFixa" || op.tipo === "editarFixa") {
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));
    let passos;
    if (op.tipo === "criarFixa") {
      await userEvent.click(screen.getByRole("button", { name: "Registar despesa fixa" }));
      passos = op;
    } else {
      const f = dados.despesasFixas.find((x) => x.id === op.id)!;
      await userEvent.click(linhaDaFixa(f.descricao));
      await userEvent.click(await screen.findByRole("button", { name: "Editar" }));
      passos = op.passos;
    }
    const folha = within(
      await screen.findByRole("dialog", {
        name: op.tipo === "criarFixa" ? "Nova despesa fixa" : "Editar despesa fixa",
      }),
    );
    if (op.tipo === "editarFixa") {
      if (op.descricaoAoAbrir !== undefined) {
        expect((folha.getByLabelText("Descrição") as HTMLInputElement).value).toBe(
          op.descricaoAoAbrir,
        );
      }
      if (op.diaAoAbrir !== undefined) {
        expect((folha.getByLabelText("Dia do vencimento") as HTMLInputElement).value).toBe(
          op.diaAoAbrir,
        );
      }
    }
    if (passos.digitos !== undefined) {
      const campo = folha.getByLabelText("Quanto por mês?");
      await apagarCampo(campo);
      if (passos.digitos !== "") await userEvent.type(campo, passos.digitos);
    }
    if (passos.descricao !== undefined) {
      await escrever(folha.getByLabelText("Descrição"), passos.descricao);
    }
    if (passos.dia !== undefined)
      await escrever(folha.getByLabelText("Dia do vencimento"), passos.dia);
    await userEvent.click(
      folha.getByRole("button", {
        name: op.tipo === "criarFixa" ? "Criar fixa" : "Guardar alterações",
      }),
    );
    return;
  }

  if (op.tipo === "encerrarFixa") {
    await userEvent.click(screen.getByRole("tab", { name: "Fixas" }));
    const f = dados.despesasFixas.find((x) => x.id === op.id)!;
    await userEvent.click(linhaDaFixa(f.descricao));
    await userEvent.click(await screen.findByRole("button", { name: "Apagar" }));
    return;
  }

  await userEvent.click(screen.getByRole("tab", { name: "Abastecimentos" }));
  if (op.tipo === "criarLocal") {
    await escrever(screen.getByLabelText("Nome do local de abastecimento"), op.nome);
    await userEvent.click(screen.getByRole("button", { name: "Registar" }));
    return;
  }
  const nome = op.tipo === "apagarLocal" ? op.nome : op.de;
  await userEvent.click(screen.getByRole("button", { name: `Ações de ${nome}` }));
  if (op.tipo === "apagarLocal") {
    await userEvent.click(await screen.findByRole("button", { name: "Apagar" }));
    return;
  }
  await userEvent.click(await screen.findByRole("button", { name: "Renomear" }));
  const folha = within(await screen.findByRole("dialog", { name: `Renomear "${op.de}"` }));
  await escrever(folha.getByLabelText("Nome novo"), op.para);
  await userEvent.click(folha.getByRole("button", { name: "Renomear" }));
}

describe("paridade da escrita das fixas e dos locais do Veículo com a app nativa", () => {
  test.each(CASOS_FIXAS_LOCAIS.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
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
    if (c.estadoFinal) {
      // A web reescreve a fixa inteira: o pacote é outro, o estado final é o mesmo.
      expect(pacotes.map(canonico)).toEqual([canonico(c.pacoteNaWeb)]);
      const { id, fixa } = c.estadoFinal;
      expect(canonico(estadoDaFixa(contaFixasLocais(), pacotes, id))).toBe(canonico(fixa));
    } else {
      expect(pacotes.map(canonico)).toEqual([canonico(esperado.pacote)]);
    }
    if (c.aviso && !c.naWeb)
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(c.aviso));
    if (c.pergunta) expect(confirmar).toHaveBeenCalledWith(c.pergunta);
  });
});
