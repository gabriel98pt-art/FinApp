// @vitest-environment jsdom

// Paridade de Cartões (fase P5a), lado da web: a página de verdade, com a conta fixa de
// `testes/casosCartoes.ts`, e os números que ela DESENHA (a lista e a folha de cada conta) têm de
// ser os cêntimos escritos à mão nesse ficheiro. A app nativa (`movel/ecras/EcraCartoes.test.tsx`)
// e a função pura (`quadroCartoes.test.ts`) leem os mesmos casos: os três dão os mesmos números.

import { afterAll, describe, expect, test, vi } from "vitest";
import { fireEvent, render as renderRtl, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  CASOS_CARTOES,
  cfgCartoes,
  despesasCartoes,
  fixasCartoes,
  parcelasCartoes,
  receitasCartoes,
  transferenciasCartoes,
  veiculoCartoes,
} from "../testes/casosCartoes";
import { lista } from "../testes/dobras";
import { formatMoney } from "../utils/dinheiro/money";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../services/faturaService", () => ({
  pagarFatura: vi.fn(async () => {}),
  removerPagamentoFatura: vi.fn(async () => {}),
  reabrirFatura: vi.fn(async () => {}),
}));
vi.mock("../services/cfgService", () => ({
  definirFaturaManual: vi.fn(async () => {}),
  definirSaldoInicial: vi.fn(async () => {}),
}));

// O mês que o cabeçalho está a mostrar: muda de caso para caso.
let mesVisivel = "2026-07";

vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(despesasCartoes)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(fixasCartoes)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(transferenciasCartoes)),
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(receitasCartoes)),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(parcelasCartoes)),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: veiculoCartoes, carregado: true, erro: false }),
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

const Cartoes = (await import("./Cartoes")).default;

// «Hoje» é 15/07/2026, como em todos os casos.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
afterAll(() => vi.useRealTimers());

const eur = (c: number) => formatMoney(c, "EUR");

/** O texto do `<strong>` da linha «rótulo — valor» da folha. */
function valorDaLinha(folha: HTMLElement, rotulo: string): string {
  const el = within(folha).getByText(rotulo).closest("div");
  return el?.querySelector("strong")?.textContent ?? "";
}

describe("Cartões (web): os números desenhados são os da conta fixa", () => {
  for (const caso of CASOS_CARTOES) {
    describe(caso.mes, () => {
      for (const esperado of caso.contas) {
        test(esperado.nome, () => {
          mesVisivel = caso.mes;
          renderRtl(
            <MemoryRouter>
              <Cartoes />
            </MemoryRouter>,
          );

          // ---- a linha da lista ----
          const linha = screen
            .getAllByRole("button")
            .find((b) =>
              b.textContent?.startsWith(esperado.nome + (esperado.sub ?? "Saldo de hoje")),
            );
          if (!linha) throw new Error(`Sem linha para ${esperado.nome}`);
          expect(within(linha).getByText(eur(esperado.valor))).toBeTruthy();
          if (esperado.estado !== null) {
            expect(
              within(linha).getByText(esperado.estado === "Pago" ? "pago" : "a pagar"),
            ).toBeTruthy();
          }

          // ---- a folha da conta ----
          fireEvent.click(linha);
          const folha = screen.getByRole("dialog", { name: esperado.nome });
          expect(valorDaLinha(folha, "Tipo")).toBe(
            esperado.tipo === "credit" ? "Crédito" : "Débito",
          );
          expect(valorDaLinha(folha, `Despesas em ${caso.rotulo}`)).toBe(String(esperado.despesas));
          expect(valorDaLinha(folha, `Receitas em ${caso.rotulo}`)).toBe(String(esperado.receitas));

          if (esperado.fatura === null) {
            expect(valorDaLinha(folha, "Saldo atual")).toBe(eur(esperado.valor));
            expect(within(folha).queryByText(/^Fatura de /)).toBeNull();
            return;
          }

          const f = esperado.fatura;
          expect(valorDaLinha(folha, `Fatura de ${caso.rotulo}`)).toBe(eur(f.devido));
          const seguinte = `Fatura de ${caso.rotuloSeguinte}${caso.emFormacao ? " (em formação)" : ""}`;
          expect(valorDaLinha(folha, seguinte)).toBe(eur(f.seguinte));

          const ciclo = within(folha).getByText(`Compras de ${esperado.ciclo ?? caso.ciclo}`);
          expect(
            within(ciclo.closest("div")?.parentElement ?? folha).queryByText(/valor manual/) !==
              null,
          ).toBe(f.manual);
          // O selo é o último filho da linha de cima; Total, Pago e Falta pagar, os três blocos.
          expect(ciclo.closest("div")?.parentElement?.lastElementChild?.textContent).toBe(
            esperado.estado,
          );
          const blocos = within(folha).getByText("Falta pagar").closest("div")
            ?.parentElement?.children;
          const valores = Array.from(blocos ?? []).map((b) => b.lastElementChild?.textContent);
          expect(valores).toEqual([eur(f.devido), eur(f.pago), eur(f.falta)]);

          const itens = within(folha).queryAllByRole("listitem");
          expect(itens).toHaveLength(esperado.pagamentos.length);
          for (const [i, p] of esperado.pagamentos.entries()) {
            expect(itens[i].firstElementChild?.textContent).toBe(`${p.data} · ${p.de}`);
            expect(within(itens[i]).getByText(eur(p.valor))).toBeTruthy();
          }
        });
      }
    });
  }
});
