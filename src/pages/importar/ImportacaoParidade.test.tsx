// @vitest-environment jsdom

// Paridade da importação (fase P6a), lado da web: a página verdadeira (o hook e o rascunho a
// sério, só a gravação não existe), com a conta de exemplo, lê os extratos FICTÍCIOS de
// `testes/casosImportacao.ts` pelo input de ficheiro e tira deles as linhas escritas à mão. A app
// nativa (`movel/ecras/EcraImportar.test.tsx`) e as funções (`analisarExtrato.test.ts`) leem os
// mesmos casos: os três dão o mesmo. Nada aqui grava na conta.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  CASO_ANALISE,
  CASOS_IMPORTACAO,
  MSG_NENHUMA_LINHA_CASOS,
  bytesDoCaso,
} from "../../testes/casosImportacao";
import {
  cfgExemplo,
  despesasExemplo,
  fixasExemplo,
  parcelasExemplo,
  receitasExemplo,
  transferenciasExemplo,
  veiculoExemplo,
} from "../../testes/contaExemplo";
import { lista } from "../../testes/dobras";

vi.mock("../../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../../stores/lancamentosStore", () => ({
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(receitasExemplo)),
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(despesasExemplo)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(fixasExemplo)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(transferenciasExemplo)),
}));
vi.mock("../../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(parcelasExemplo)),
}));
vi.mock("../../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: veiculoExemplo, carregado: true, erro: false }),
}));
vi.mock("../../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg: cfgExemplo, carregado: true, erro: false }),
}));
vi.mock("../../hooks/useConfirmar", () => ({ useConfirmar: () => async () => true }));
vi.mock("../../stores/toastStore", () => ({ mostrarToast: vi.fn() }));

// Prova de que importar só lê: nada passa pela escrita.
const escrita = vi.hoisted(() => ({
  gravarPatch: vi.fn(),
  gravarValor: vi.fn(),
  update: vi.fn(),
}));
vi.mock("../../services/outbox", async (original) => ({
  ...(await original<typeof import("../../services/outbox")>()),
  gravarPatch: escrita.gravarPatch,
  gravarValor: escrita.gravarValor,
}));
vi.mock("firebase/database", async (original) => ({
  ...(await original<typeof import("firebase/database")>()),
  update: escrita.update,
  set: escrita.update,
  remove: escrita.update,
}));

const FluxoImportar = (await import("../Importar")).default;
const { useImportacao } = await import("./useImportacao");
const { useImportacaoStore } = await import("../../stores/importacaoStore");
const { mostrarToast } = await import("../../stores/toastStore");

function Importar() {
  const imp = useImportacao();
  return <FluxoImportar imp={imp} />;
}

beforeEach(() => {
  vi.clearAllMocks();
  useImportacaoStore.getState().resetar();
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});

/** Escolhe o ficheiro no input escondido, como a pessoa pelo seletor. */
async function escolher(bytes: Uint8Array<ArrayBuffer>, nome = "extrato.csv") {
  const { container } = render(<Importar />);
  const input = container.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error("Sem input de ficheiro");
  await userEvent.upload(input, new File([bytes], nome, { type: "text/csv" }));
}

const linhasDoRascunho = () => useImportacaoStore.getState().linhas;

describe("Importar (web): os extratos fictícios dão as linhas escritas à mão", () => {
  for (const c of CASOS_IMPORTACAO) {
    test(c.nome, async () => {
      await escolher(bytesDoCaso(c));
      if (c.esperado.length === 0) {
        await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_NENHUMA_LINHA_CASOS));
        expect(linhasDoRascunho()).toBeNull();
        return;
      }
      await waitFor(() => expect(linhasDoRascunho()).not.toBeNull());
      expect(
        linhasDoRascunho()?.map(({ data, descricao, valor }) => ({ data, descricao, valor })),
      ).toEqual(c.esperado);
    });
  }

  test("colar o texto dá o mesmo que escolher o ficheiro", async () => {
    const c = CASOS_IMPORTACAO[0];
    render(<Importar />);
    await userEvent.click(screen.getByRole("button", { name: "Colar texto" }));
    fireEvent.change(screen.getByRole("textbox"), { target: { value: c.texto } });
    await userEvent.click(screen.getByRole("button", { name: "Analisar" }));
    expect(
      linhasDoRascunho()?.map(({ data, descricao, valor }) => ({ data, descricao, valor })),
    ).toEqual(c.esperado);
  });
});

describe("Importar (web): a análise contra a conta de exemplo", () => {
  test(CASO_ANALISE.nome, async () => {
    await escolher(new TextEncoder().encode(CASO_ANALISE.texto));
    await waitFor(() => expect(linhasDoRascunho()).not.toBeNull());
    const linhas = linhasDoRascunho() ?? [];
    expect(linhas).toHaveLength(CASO_ANALISE.linhas.length);
    CASO_ANALISE.linhas.forEach((esperada, i) => {
      expect(linhas[i]).toMatchObject({
        id: i,
        descricao: esperada.descricao,
        valor: esperada.valor,
        decisao: esperada.decisao,
        acao: esperada.acao,
        categoriaEscolhida: esperada.categoriaEscolhida,
        duplicata: { status: esperada.duplicataStatus },
      });
    });
    // Os contadores do topo, como a pessoa os lê.
    const grupo = screen.getByRole("group", { name: "Filtrar linhas por estado" });
    expect(
      within(grupo)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual([...CASO_ANALISE.contagem]);
  });
});

test("importar só lê: nada chama gravarPatch, gravarValor nem update", async () => {
  await escolher(new TextEncoder().encode(CASO_ANALISE.texto));
  await waitFor(() => expect(linhasDoRascunho()).not.toBeNull());
  expect(escrita.gravarPatch).not.toHaveBeenCalled();
  expect(escrita.gravarValor).not.toHaveBeenCalled();
  expect(escrita.update).not.toHaveBeenCalled();
});
