// @vitest-environment jsdom

// Paridade da CONFIRMAÇÃO da importação (fase P6c), lado da web: o fluxo verdadeiro (`FluxoImportar`
// com o hook e o rascunho a sério), do «Importar N» até à confirmação, com os serviços a sério e só o
// ponto de escrita simulado. Junta POR ORDEM todas as escritas (`gravarPatch` e `gravarValor`) e
// compara o ESTADO FINAL da conta com o escrito à mão em `testes/casosImportacaoEscrita.ts`: a web
// grava em vários passos, a nativa num só pacote, por isso o pacote em si compara-se na lógica
// (`utils/importacao/confirmacaoImportacao.test.ts`) e na nativa.
//
// DEFEITO DA WEB (anterior à P6c), marcado `fails`: a mesma despesa fixa apanhada em DOIS meses.
// `apagarExistentes` reescreve o nó `despesasFixas/{id}` inteiro duas vezes a partir da mesma cópia,
// por isso o segundo mês volta a pôr o primeiro como pago. A nativa grava só a folha de cada mês e
// acerta. O teste escreve o comportamento CORRETO e passa enquanto o defeito existir; quando alguém
// o corrigir falha, para tirar a marca. Ver `PENDENCIAS.md` e o gémeo
// `services/importacaoPagamentosDuplos.test.ts`.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  aplicarEscritas,
  aplicarPacoteImportacao,
  type ContaImportacao,
  type Escrita,
} from "../../testes/aplicarPacoteImportacao";
import {
  CASOS_ESCRITA,
  LINHA_PAGAMENTO_FATURA,
  cfgImportacao,
  contaDeImportacao,
  estadoEsperado,
  linhaDe,
  type CasoEscrita,
} from "../../testes/casosImportacaoEscrita";
import { lista } from "../../testes/dobras";
import type { ConfigConta, ExistenteParaDedup, LinhaAnalisada } from "../../types";
import {
  existentesAApagar,
  incompletas,
  suspeitasDe,
} from "../../utils/importacao/confirmacaoImportacao";
import { aplicarContaATodas } from "../../utils/importacao/importacao";

vi.mock("../../services/firebase", () => ({ db: {}, auth: {} }));
let contador = 0;
vi.mock("firebase/database", () => ({
  onValue: vi.fn(),
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que os serviços os pedem.
  push: () => ({ key: `ID_${++contador}` }),
  ref: () => ({}),
  update: vi.fn(),
}));
vi.mock("../../stores/historicoStore", async (original) => ({
  ...(await original<typeof import("../../stores/historicoStore")>()),
  snapshotHistorico: vi.fn(),
}));
// Todas as escritas, por ordem, como (caminho, valor). Sem caixa de saída, como na web.
const escritas: Escrita[] = [];
vi.mock("../../services/outbox", () => ({
  exigirRede: async () => {},
  filaDuravelAtiva: () => false,
  gravarPatch: async (_uid: string, patch: Record<string, unknown>) => {
    escritas.push(...Object.entries(patch));
  },
  gravarValor: async (_uid: string, caminho: string, valor: unknown) => {
    escritas.push([caminho, valor]);
  },
}));

let conta: ContaImportacao = contaDeImportacao();
let cfg: ConfigConta = cfgImportacao();
vi.mock("../../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../../stores/lancamentosStore", () => ({
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(conta.receitas)),
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(conta.despesas)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(conta.fixas)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(conta.transferencias)),
}));
vi.mock("../../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
let veiculo = { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] };
vi.mock("../../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: veiculo, carregado: true, erro: false }),
}));
vi.mock("../../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
}));
vi.mock("../../hooks/useConfirmar", () => ({ useConfirmar: () => async () => true }));
vi.mock("../../stores/toastStore", () => ({ mostrarToast: vi.fn() }));

const FluxoImportar = (await import("../Importar")).default;
const { useImportacao } = await import("./useImportacao");
const { useImportacaoStore } = await import("../../stores/importacaoStore");

function Importar() {
  const imp = useImportacao();
  return <FluxoImportar imp={imp} />;
}

beforeEach(() => {
  contador = 0;
  escritas.length = 0;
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

function prepararConta(c: CasoEscrita) {
  conta = contaDeImportacao();
  cfg = cfgImportacao(c.cfg);
  veiculo = { cargas: conta.cargas as never, despesas: [], despesasFixas: [], quilometragem: [] };
  useImportacaoStore.getState().setLinhas(c.linhas);
}

/** Do «Importar N» à folha de confirmação e ao sucesso, como a pessoa. */
async function percorrer(c: CasoEscrita) {
  const u = userEvent.setup();
  prepararConta(c);
  render(<Importar />);

  if (c.contaEmMassa) {
    await u.click(screen.getByRole("button", { name: "Conta de todas as linhas" }));
    const escolha = await screen.findByRole("dialog", { name: "Conta de todas as linhas" });
    await u.click(within(escolha).getByRole("button", { name: c.contaEmMassa }));
  }

  await u.click(screen.getByRole("button", { name: `Importar ${c.total}` }));
  if (c.comFolhaDuplicatas) {
    const dups = await screen.findByRole("dialog", { name: "Isto já parece existir" });
    const apagar = c.apagarNaFolha ?? [];
    for (const [i, posicao] of apagar.entries()) {
      // Os já marcados trocam o botão por «Manter o existente»: o índice anda para trás um a um.
      const botoes = within(dups).getAllByRole("button", {
        name: /^(Apagar o existente…|Desmarcar o mês pago…)$/,
      });
      await u.click(botoes[posicao - i]);
      const confirmar = within(dups).getByRole("group", { name: "Confirmar eliminação" });
      await u.click(within(confirmar).getByRole("button", { name: /^Sim, / }));
    }
    await u.click(within(dups).getByRole("button", { name: "Importar mesmo assim" }));
  }
  const folha = await screen.findByRole("dialog", { name: "Rever antes de importar" });
  expect(folha).toHaveTextContent(`${c.deFora} ${c.deFora === 1 ? "fica" : "ficam"} de fora`);
  await u.click(within(folha).getByRole("button", { name: `Importar ${c.total}` }));
  await waitFor(() => expect(useImportacaoStore.getState().importadoEm).not.toBeNull());
  expect(useImportacaoStore.getState().totalImportado).toBe(c.total);
}

describe("Importar (web): a confirmação deixa a conta como o caso escrito à mão", () => {
  for (const c of CASOS_ESCRITA) {
    // O defeito da web: ver o cabeçalho do ficheiro.
    const teste = c.defeitoNaWeb ? test.fails : test;
    teste(c.nome, async () => {
      await percorrer(c);
      expect(aplicarEscritas(contaDeImportacao(), escritas)).toEqual(estadoEsperado(c.efeito));
    });
  }

  test("o estado esperado de cada caso é o que o pacote da nativa dá (os casos são coerentes)", () => {
    for (const c of CASOS_ESCRITA) {
      expect(aplicarPacoteImportacao(contaDeImportacao(), c.pacote)).toEqual(
        estadoEsperado(c.efeito),
      );
    }
  });

  test("a web grava cada coisa à parte: o defeito da fixa em dois meses só se vê no estado final", async () => {
    const c = CASOS_ESCRITA.find((x) => x.defeitoNaWeb)!;
    await percorrer(c);
    const fixa = aplicarEscritas(contaDeImportacao(), escritas).fixas[0];
    // Junho voltou a ficar pago (o segundo `set` partiu da cópia antiga).
    expect(fixa.pagoPorMes).toEqual({ "2026-06": true, "2026-07": false });
  });
});

describe("as funções puras dão o mesmo que o hook da web", () => {
  /** Linhas por completar de todos os feitios, para o hook e as funções as verem. */
  const EXTRA: LinhaAnalisada[] = [
    linhaDe({ id: 100, descricao: "sem conta", valor: -100 }),
    linhaDe({ id: 101, descricao: "carga sem local", valor: -100, destino: "carga" }),
    linhaDe({
      id: 102,
      descricao: "transferência sem destino",
      valor: -100,
      destino: "transferencia_cartao",
      contaOrigem: "Visa A",
    }),
    LINHA_PAGAMENTO_FATURA,
    { ...LINHA_PAGAMENTO_FATURA, id: 103, fatCartaoEscolhido: "" },
    { ...linhaDe({ id: 104, descricao: "de fora", valor: -100 }), acao: "skip" },
  ];

  for (const c of CASOS_ESCRITA) {
    for (const comContas of [true, false]) {
      test(`${c.nome} (${comContas ? "com" : "sem"} contas)`, () => {
        conta = contaDeImportacao();
        cfg = cfgImportacao({ ...c.cfg, ...(comContas ? {} : { contasCartoes: [] }) });
        const todas = [...c.linhas, ...EXTRA.map((l, i) => ({ ...l, id: 1000 + i }))];
        useImportacaoStore.getState().setLinhas(todas);
        const { result } = renderHook(() => useImportacao());
        expect(result.current.incompletas).toEqual(
          incompletas(todas, cfg.contasCartoes.length > 0),
        );

        // Marca tudo o que tem duplicata para apagar, na web, e compara o que ela apagaria.
        const comDuplicata = todas.filter((l) => l.duplicata.correspondencia);
        act(() => comDuplicata.forEach((l) => result.current.marcarParaApagar(l.id, true)));
        const marcadas = new Set(comDuplicata.map((l) => l.id));
        expect(result.current.existentesAApagar).toEqual(existentesAApagar(todas, marcadas));
      });
    }
  }

  test("suspeitasDe: a folha de duplicatas da web mostra as mesmas linhas", () => {
    for (const c of CASOS_ESCRITA) {
      conta = contaDeImportacao();
      cfg = cfgImportacao(c.cfg);
      const linhas = c.contaEmMassa ? aplicarContaATodas(c.linhas, c.contaEmMassa) : c.linhas;
      useImportacaoStore.getState().setLinhas(linhas);
      const { result, unmount } = renderHook(() => useImportacao());
      act(() => result.current.abrirConfirmacao());
      const suspeitas = suspeitasDe(linhas.filter((l) => l.acao === "import"));
      if (suspeitas.length > 0) expect(result.current.revisaoDup).toEqual(suspeitas);
      else expect(result.current.resumoAberto, c.nome).toBe(true);
      unmount();
    }
  });

  test("os tipos: o existente de uma fixa leva o mês", () => {
    const ex: ExistenteParaDedup | null = CASOS_ESCRITA.find((c) => c.nome === "fixa num mês")!
      .linhas[0].duplicata.correspondencia;
    expect(ex?.mes).toBe("2026-07");
  });
});
