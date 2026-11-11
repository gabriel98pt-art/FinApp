// @vitest-environment jsdom

// Paridade do extrato de Transações (fase P5b), lado da web: a página de verdade, com a conta
// fixa de `testes/casosExtrato.ts`, e o que ela DESENHA (os dias, as linhas, os totais do dia e os
// filtros) tem de ser os cêntimos escritos à mão nesse ficheiro. A app nativa
// (`movel/ecras/SecaoTransacoes.test.tsx`) e a função pura (`quadroExtrato.test.ts`) leem os mesmos
// casos: os três dão os mesmos números.

import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render as renderRtl, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { cfgCartoes } from "../testes/casosCartoes";
import {
  CASOS_EXTRATO,
  CASOS_FILTRO_EXTRATO,
  despesasExtrato,
  fixasExtrato,
  parcelasExtrato,
  receitasExtrato,
  transferenciasExtrato,
  veiculoExtrato,
} from "../testes/casosExtrato";
import { lista } from "../testes/dobras";
import { formatMoney } from "../utils/dinheiro/money";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../services/lancamentosService", () => ({
  criarDespesa: vi.fn(async () => {}),
  removerDespesa: vi.fn(async () => {}),
  removerReceita: vi.fn(async () => {}),
}));
vi.mock("../services/veiculoService", () => ({ removerCarga: vi.fn(async () => {}) }));

// O mês que o cabeçalho está a mostrar: muda de caso para caso.
let mesVisivel = "2026-07";

vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(despesasExtrato)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(fixasExtrato)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(transferenciasExtrato)),
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(receitasExtrato)),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(parcelasExtrato)),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: veiculoExtrato, carregado: true, erro: false }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: Object.assign(
    (s: (e: unknown) => unknown) => s({ cfg: cfgCartoes, carregado: true, erro: false }),
    { getState: () => ({ cfg: cfgCartoes }) },
  ),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: mesVisivel }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const SecaoTransacoes = (await import("./Transacoes")).default;
const { criarDespesa, removerDespesa, removerReceita } =
  await import("../services/lancamentosService");

// «Hoje» é 15/07/2026, como em todos os casos.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
afterAll(() => vi.useRealTimers());
beforeEach(() => vi.clearAllMocks());

const eur = (c: number) => formatMoney(c, "EUR");
const sinal = (liquido: number) => (liquido < 0 ? "−" : liquido > 0 ? "+" : "");

function montar(mes: string) {
  mesVisivel = mes;
  return renderRtl(
    <MemoryRouter>
      <SecaoTransacoes />
    </MemoryRouter>,
  );
}

/** O que a página desenha: por dia, o rótulo, o total (se há) e as linhas (título, detalhe e valor). */
function lerDias() {
  return screen.queryAllByRole("heading", { level: 4 }).map((h4) => {
    const cabecalho = h4.parentElement as HTMLElement;
    const dia = cabecalho.parentElement as HTMLElement;
    return {
      rotulo: h4.textContent,
      total: cabecalho.children[1]?.textContent ?? null,
      linhas: within(dia)
        .getAllByRole("listitem")
        .map((li) => {
          const [, texto, valor] = Array.from(li.querySelector("button")?.children ?? []);
          return {
            titulo: texto.children[0].textContent,
            detalhe: texto.children[1].textContent,
            valor: valor.textContent,
          };
        }),
    };
  });
}

describe("Transações (web): o que se desenha é o da conta fixa", () => {
  for (const caso of CASOS_EXTRATO) {
    test(caso.mes, () => {
      montar(caso.mes);
      expect(screen.getByRole("heading", { name: `${caso.contagem} transações` })).toBeTruthy();
      expect(lerDias()).toEqual(
        caso.dias.map((d) => ({
          rotulo: d.rotulo,
          total: d.total === null ? null : `${sinal(d.total)}${eur(Math.abs(d.total))}`,
          linhas: d.linhas.map((l) => ({
            titulo: l.titulo,
            detalhe: l.detalhe,
            valor: `${l.entrada ? "+" : "−"}${eur(l.valor)}`,
          })),
        })),
      );
    });
  }
});

describe("Transações (web): filtros", () => {
  for (const c of CASOS_FILTRO_EXTRATO.filter((x) => !x.de)) {
    test(c.nome, () => {
      montar(c.mes);
      if (c.busca !== undefined) {
        fireEvent.change(screen.getByLabelText("Pesquisar transações"), {
          target: { value: c.busca },
        });
      }
      if (c.categoria !== undefined || c.conta !== undefined) {
        fireEvent.click(screen.getByRole("button", { name: "Filtrar transações" }));
        const folha = screen.getByRole("dialog", { name: "Filtrar transações" });
        if (c.categoria !== undefined) {
          fireEvent.click(
            within(within(folha).getByRole("radiogroup", { name: "Categoria" })).getByRole(
              "radio",
              { name: c.categoria },
            ),
          );
        }
        if (c.conta !== undefined) {
          fireEvent.click(
            within(within(folha).getByRole("radiogroup", { name: "Conta/cartão" })).getByRole(
              "radio",
              { name: c.conta },
            ),
          );
        }
      }
      const linhas = lerDias().flatMap((d) => d.linhas.map((l) => l.titulo));
      expect(linhas).toEqual(c.titulos);
      if (c.titulos.length === 0) {
        expect(screen.getByText("Nenhuma transação com esse filtro")).toBeTruthy();
      } else {
        const total = CASOS_EXTRATO.find((x) => x.mes === c.mes)?.contagem;
        expect(
          screen.getByRole("heading", { name: `${c.titulos.length} de ${total} transações` }),
        ).toBeTruthy();
      }
    });
  }
});

describe("Transações (web): mês sem nada", () => {
  test("um mês sem nada diz que nada foi movimentado", () => {
    montar("2025-01");
    expect(screen.getByText("Nada movimentado em janeiro 2025")).toBeTruthy();
  });
});

describe("Transações (web): abrir e filtrar não grava nada", () => {
  test("nenhum serviço de escrita é chamado ao abrir, filtrar e abrir o menu de uma linha", () => {
    montar("2026-07");
    fireEvent.change(screen.getByLabelText("Pesquisar transações"), {
      target: { value: "jantar" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Filtrar transações" }));
    fireEvent.click(screen.getAllByRole("button").find((b) => b.textContent?.includes("Jantar"))!);
    expect(criarDespesa).not.toHaveBeenCalled();
    expect(removerDespesa).not.toHaveBeenCalled();
    expect(removerReceita).not.toHaveBeenCalled();
  });
});
