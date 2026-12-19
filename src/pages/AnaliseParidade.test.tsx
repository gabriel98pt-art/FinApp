// @vitest-environment jsdom

// Paridade da Análise (fase P7a), lado da web: a página de verdade, com a conta fictícia de
// `testes/casosAnalise.ts`, e os textos e nomes acessíveis que ela DESENHA têm de ser os escritos à
// mão nesse ficheiro. A app nativa (`movel/ecras/EcraAnalise.test.tsx`) e a lógica
// (`utils/analise/casosAnalise.test.ts`) leem os mesmos casos: os três dão o mesmo.

import { afterAll, describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  CASOS_ANALISE,
  CONTAS_ANALISE,
  cfgAnalise,
  type ContaAnalise,
} from "../testes/casosAnalise";
import { lista } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));

let conta: ContaAnalise = CONTAS_ANALISE.completa;
let mesVisivel = "2026-07";
let diaInicioSemana: 0 | 1 = 1;
// Web v1.2.0: compra no crédito só conta quando a fatura é paga. As contas fixas dos casos foram
// feitas com a compra a contar na data, o que na web é agora a regra do débito; o crédito tem o
// seu próprio teste em baixo.
const DEBITO = { Conta: "debit", Visa: "debit" } as const;
let tipoCartao: typeof cfgAnalise.tipoCartao = DEBITO;

vi.mock("../stores/lancamentosStore", () => ({
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(conta.receitas)),
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(conta.despesas)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(conta.fixas)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista(conta.transferencias)),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(conta.parcelas)),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: conta.veiculo, carregado: true, erro: false }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) =>
    s({ cfg: { ...cfgAnalise, tipoCartao, diaInicioSemana }, carregado: true, erro: false }),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: mesVisivel }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../stores/uiStore", () => ({
  useUiStore: (s: (e: unknown) => unknown) => s({ abrirRegistro: vi.fn() }),
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Analise = (await import("./Analise")).default;

// «Hoje» é 15/07/2026, como em todos os casos.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
afterAll(() => vi.useRealTimers());

/** Todos os textos de elemento do ecrã (o texto de cada elemento, com os filhos). */
const textosDoEcra = (raiz: HTMLElement) =>
  new Set(Array.from(raiz.querySelectorAll("*"), (e) => e.textContent ?? ""));
/** Os nomes acessíveis (`aria-label`) do ecrã. */
const rotulosDoEcra = (raiz: HTMLElement) =>
  new Set(Array.from(raiz.querySelectorAll("[aria-label]"), (e) => e.getAttribute("aria-label")));

// A web está congelada (15/11/2026) e mantém as legendas longas; os casos guardam os textos da
// nativa (encurtados a 28/11/2026), aqui traduzidos para o que a web desenha.
const NA_WEB: Record<string, string> = {
  "As comparações aparecem com 2 meses de registos":
    "Com mais um mês de histórico aparecem aqui o gráfico e as comparações com a sua média.",
  "Registe receitas e despesas para começar":
    "Registe receitas e despesas e a Análise compara cada mês com os anteriores.",
};
// O título do gráfico da nativa leva o período (28/11/2026); a web mostra o título e o período à parte.
const naWeb = (s: string): string[] => {
  const linhas = /^Receitas e despesas · últimos (\d+) meses$/.exec(s);
  return linhas ? ["Receitas vs despesas", `${linhas[1]} meses`] : [NA_WEB[s] ?? s];
};

describe("Análise (web): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_ANALISE) {
    test(caso.nome, () => {
      conta = CONTAS_ANALISE[caso.conta];
      mesVisivel = caso.mes;
      diaInicioSemana = caso.diaInicioSemana;
      const { container, unmount } = render(
        <MemoryRouter>
          <Analise />
        </MemoryRouter>,
      );
      if (caso.periodo !== 6) {
        const grupo = screen.getByRole("radiogroup", { name: "Período da análise" });
        fireEvent.click(within(grupo).getByRole("radio", { name: `${caso.periodo} meses` }));
      }

      const textos = textosDoEcra(container);
      const rotulos = rotulosDoEcra(container);
      for (const t of caso.textos) {
        for (const w of naWeb(t)) expect(textos.has(w), `texto: ${w}`).toBe(true);
      }
      for (const t of caso.ausentes) expect(textos.has(t), `ausente: ${t}`).toBe(false);
      // O anel, os gráficos e os nomes dos períodos são `aria-label`; o chip diz-se em texto.
      for (const l of caso.leituras) {
        expect(rotulos.has(l) || textos.has(l), `leitura: ${l}`).toBe(true);
      }
      expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
      unmount();
    });
  }

  test("compra no crédito com a fatura por pagar não entra nos gastos do mês", () => {
    conta = {
      ...CONTAS_ANALISE.completa,
      despesas: [
        ...CONTAS_ANALISE.completa.despesas,
        {
          id: "credito",
          descricao: "Televisão no crédito",
          valor: 500000,
          data: "2026-07-04",
          categoria: "Casa",
          contaCartao: "Visa",
        },
      ],
    };
    mesVisivel = "2026-07";
    diaInicioSemana = 1;
    const montar = () =>
      render(
        <MemoryRouter>
          <Analise />
        </MemoryRouter>,
      );
    const debito = montar();
    expect(debito.container.textContent).toContain("Televisão no crédito");
    debito.unmount();

    tipoCartao = cfgAnalise.tipoCartao;
    const credito = montar();
    expect(credito.container.textContent).not.toContain("Televisão no crédito");
    credito.unmount();
    tipoCartao = DEBITO;
  });

  test("o seletor de período tem 3, 6 e 12 meses, com 6 por omissão", () => {
    conta = CONTAS_ANALISE.completa;
    mesVisivel = "2026-07";
    diaInicioSemana = 1;
    render(
      <MemoryRouter>
        <Analise />
      </MemoryRouter>,
    );
    const grupo = screen.getByRole("radiogroup", { name: "Período da análise" });
    const radios = within(grupo).getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual(["3 meses", "6 meses", "12 meses"]);
    expect(within(grupo).getByRole("radio", { name: "6 meses" })).toBeChecked();
  });
});
