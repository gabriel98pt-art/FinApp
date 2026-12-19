// @vitest-environment jsdom

// Paridade do extrato de Transações (fase P5b), lado da web: a página de verdade, com a conta
// fixa de `testes/casosExtrato.ts`, e o que ela DESENHA (os dias, as linhas, os totais do dia e os
// filtros) tem de ser os cêntimos escritos à mão nesse ficheiro. A app nativa
// (`movel/ecras/SecaoTransacoes.test.tsx`) e a função pura (`quadroExtrato.test.ts`) leem os mesmos
// casos: os três dão os mesmos números.
//
// v1.2.0: a web já conta o cartão pela fatura paga (uma linha por pagamento, as compras no crédito
// no detalhe) e a lista nativa de `quadroExtrato` ainda não. Onde diferem, o esperado da web está
// escrito aqui, também à mão; agosto e os filtros sem crédito continuam os partilhados.

import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render as renderRtl, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { cfgCartoes } from "../testes/casosCartoes";
import {
  CASOS_EXTRATO,
  CASOS_FILTRO_EXTRATO,
  type CasoMesExtrato,
  type LinhaEsperada,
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

const s = (titulo: string, detalhe: string, valor: number): LinhaEsperada => ({
  titulo,
  detalhe,
  entrada: false,
  valor,
});
const en = (titulo: string, detalhe: string, valor: number): LinhaEsperada => ({
  ...s(titulo, detalhe, valor),
  entrada: true,
});
const AMEX = (valor: number) =>
  s("Fatura Amex Platinum", "Pagamento de fatura · Amex Platinum", valor);
const MASTER = (valor: number) =>
  s("Fatura Mastercard B", "Pagamento de fatura · Mastercard B", valor);
const SALARIO = en("Salário", "Salário · Conta D", 200000);
const dia = (rotulo: string, total: number | null, ...linhas: LinhaEsperada[]) => ({
  rotulo,
  total,
  linhas,
});

const CASOS_WEB: CasoMesExtrato[] = [
  {
    // Pago 515,00 = 150 + 20 + 100 + 120 (fatura B) + 125.
    mes: "2026-06",
    rotulo: "junho 2026",
    contagem: 6,
    dias: [
      dia(
        "Sábado, 20 jun",
        -17000,
        s("Mercado", "Alimentação · Conta D", 15000),
        s("Ginásio", "Saúde · Conta D · automático", 2000),
      ),
      dia("Quinta, 11 jun", null, s("Sofá (2/6)", "Casa", 10000)),
      dia("Terça, 9 jun", null, MASTER(12000)),
      dia("Segunda, 8 jun", null, s("Máquina de lavar (1/4)", "Casa", 12500)),
      dia("Segunda, 1 jun", null, SALARIO),
    ],
  },
  {
    // Pago 630,00 = 50 + 80 + 30 + 100 + 40 + 50 + 280.
    mes: "2026-07",
    rotulo: "julho 2026",
    contagem: 11,
    dias: [
      dia("Terça, 14 jul", -13000, AMEX(5000), s("Jantar", "Alimentação · Conta D", 8000)),
      dia(
        "Domingo, 12 jul",
        -11500,
        AMEX(3000),
        s("Sofá (3/6)", "Casa", 10000),
        en("Cashback", "Cashback · Visa A", 1500),
      ),
      dia(
        "Sexta, 10 jul",
        26000,
        MASTER(4000),
        en("Projeto", "Freelance · Conta D", 45000),
        s("Conta D → Mastercard B", "Transferência · Conta D", 15000),
      ),
      dia("Domingo, 5 jul", null, AMEX(5000)),
      dia("Sábado, 4 jul", null, s("Mercado", "Alimentação · Conta D", 28000)),
      dia("Quarta, 1 jul", null, SALARIO),
    ],
  },
  CASOS_EXTRATO.find((c) => c.mes === "2026-08")!,
];

const FATURA_AMEX = "Fatura Amex Platinum";
const FATURA_B = "Fatura Mastercard B";
const TITULOS_WEB: Record<string, string[]> = {
  "categoria Despesa": [
    FATURA_AMEX,
    "Jantar",
    FATURA_AMEX,
    "Sofá (3/6)",
    FATURA_B,
    FATURA_AMEX,
    "Mercado",
  ],
  "conta Visa A": ["Cashback"],
  "conta Visa A e categoria Compras": [],
  "busca bate com o título de três pagamentos": [FATURA_AMEX, FATURA_AMEX, FATURA_B, FATURA_AMEX],
};

describe("Transações (web): o que se desenha é o da conta fixa", () => {
  test("janeiro de 2027: a compra no crédito não é dinheiro saído, fica a pagar", () => {
    montar("2027-01");
    expect(screen.getByText("Nada pago neste mês")).toBeTruthy();
    expect(screen.getByRole("region", { name: "A pagar" })).toBeTruthy();
  });

  for (const caso of CASOS_WEB) {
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
      const titulos = TITULOS_WEB[c.nome] ?? c.titulos;
      expect(linhas).toEqual(titulos);
      if (titulos.length === 0) {
        expect(screen.getByText("Nenhuma transação com esse filtro")).toBeTruthy();
      } else {
        const total = CASOS_WEB.find((x) => x.mes === c.mes)?.contagem;
        expect(
          screen.getByRole("heading", { name: `${titulos.length} de ${total} transações` }),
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
