// @vitest-environment jsdom

// Paridade de Parcelas (fase P5b), lado da web: a página de verdade, com a conta fixa de
// `testes/casosParcelas.ts`, e o que ela DESENHA (o anel, o «por mês», o «a pagar», os totais de
// cima, as liquidadas e a ordem) tem de ser os cêntimos escritos à mão nesse ficheiro. A app
// nativa (`movel/ecras/SecaoParcelas.test.tsx`) e a função pura (`quadroParcelas.test.ts`) leem
// os mesmos casos: os três dão os mesmos números.

import { afterAll, beforeEach, describe, expect, test, vi } from "vitest";
import { fireEvent, render as renderRtl, screen, within } from "@testing-library/react";
import { cfgCartoes } from "../testes/casosCartoes";
import {
  CASOS_PARCELAS,
  ORDENS_PARCELAS_JULHO,
  parcelasConta,
  type ParcelaEsperada,
} from "../testes/casosParcelas";
import { despesasExtrato } from "../testes/casosExtrato";
import { lista } from "../testes/dobras";
import { formatMoney } from "../utils/dinheiro/money";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../services/parcelasService", () => ({
  criarParcela: vi.fn(async () => {}),
  excluirParcela: vi.fn(async () => {}),
  pagarMesParcela: vi.fn(async () => {}),
  quitarParcela: vi.fn(async () => {}),
  definirValorDoMes: vi.fn(async () => {}),
  limparValorDoMes: vi.fn(async () => {}),
  espelhosDoMes: vi.fn(() => []),
}));
vi.mock("../services/lancamentosService", () => ({ atualizarParcela: vi.fn(async () => {}) }));
vi.mock("../services/cfgService", () => ({
  adicionarItemLista: vi.fn(async () => {}),
  removerItemLista: vi.fn(async () => {}),
}));

// O mês que o cabeçalho está a mostrar: muda de caso para caso.
let mesVisivel = "2026-07";

vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(parcelasConta)),
}));
vi.mock("../stores/lancamentosStore", () => ({
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(despesasExtrato)),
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

const SecaoParcelas = (await import("./Parcelas")).default;
const servicos = await import("../services/parcelasService");

// «Hoje» é 15/07/2026, como em todos os casos.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
afterAll(() => vi.useRealTimers());
beforeEach(() => vi.clearAllMocks());

const eur = (c: number) => formatMoney(c, "EUR");

function montar(mes: string) {
  mesVisivel = mes;
  return renderRtl(<SecaoParcelas />);
}

/** As linhas de parcela dentro de `raiz`: nome, cartão, anel, «por mês» e «a pagar». */
function lerLinhas(raiz: HTMLElement) {
  return Array.from(raiz.querySelectorAll("button[aria-haspopup='dialog']")).map((b) => {
    const [anel, info, porPagar] = Array.from(b.children);
    const detalhe = info.children[1];
    const cartao = detalhe.children.length === 2 ? detalhe.children[0].textContent : null;
    return {
      nome: info.children[0].textContent,
      cartao,
      anel: anel.textContent,
      porMes: detalhe.lastElementChild?.textContent?.replace(/^[\s\u00a0·]+/, ""),
      porPagar: porPagar.textContent,
    };
  });
}

const linhaEsperada = (x: ParcelaEsperada) => ({
  nome: x.descricao,
  cartao: x.cartao,
  anel: `${x.pagas}/${x.total}`,
  porMes: `${eur(x.porMes)}/mês`,
  porPagar: x.porPagar === 0 ? "liquidada" : `${eur(x.porPagar)}a pagar`,
});

describe("Parcelas (web): o que se desenha é o da conta fixa", () => {
  for (const caso of CASOS_PARCELAS) {
    test(caso.mes, () => {
      const { container } = montar(caso.mes);
      // Cabeçalho: «/mês · a pagar».
      expect(
        screen.getByText(`${eur(caso.totalDoMes)}/mês · ${eur(caso.restanteTotal)} a pagar`),
      ).toBeTruthy();
      // As em curso, pela ordem «Mais recentes».
      expect(lerLinhas(container)).toEqual(caso.ativas.map(linhaEsperada));

      // As liquidadas ficam numa folha à parte, com o contador no botão.
      fireEvent.click(
        screen.getByRole("button", { name: `Liquidadas (${caso.liquidadas.length})` }),
      );
      const folha = screen.getByRole("dialog", { name: `Liquidadas (${caso.liquidadas.length})` });
      expect(lerLinhas(folha)).toEqual(caso.liquidadas.map(linhaEsperada));
    });
  }
});

describe("Parcelas (web): ordem", () => {
  const escolher = (rotulo: string) => {
    fireEvent.click(screen.getByRole("button", { name: /^Ordenar por/ }));
    fireEvent.click(
      within(screen.getByRole("radiogroup", { name: "Ordenar por" })).getByRole("radio", {
        name: rotulo,
      }),
    );
  };
  const nomes = (c: HTMLElement) => lerLinhas(c).map((l) => l.nome);
  const nomeDe = (id: string) => parcelasConta.find((p) => p.id === id)?.descricao;

  test("próximo vencimento", () => {
    const { container } = montar("2026-07");
    escolher("Próximo vencimento");
    expect(nomes(container)).toEqual(ORDENS_PARCELAS_JULHO.proximoVencimento.map(nomeDe));
  });

  test("valor restante", () => {
    const { container } = montar("2026-07");
    escolher("Valor restante");
    expect(nomes(container)).toEqual(ORDENS_PARCELAS_JULHO.valorRestante.map(nomeDe));
  });

  test("valor da parcela: o primeiro toque é o maior, o segundo o menor", () => {
    const { container } = montar("2026-07");
    escolher("Valor da parcela");
    expect(nomes(container)).toEqual(ORDENS_PARCELAS_JULHO.maiorValorParcela.map(nomeDe));
    escolher("Valor da parcela, decrescente");
    expect(nomes(container)).toEqual(ORDENS_PARCELAS_JULHO.menorValorParcela.map(nomeDe));
  });
});

describe("Parcelas (web): abrir, ordenar e abrir as liquidadas não grava nada", () => {
  test("nenhum serviço de escrita é chamado", () => {
    montar("2026-07");
    fireEvent.click(screen.getByRole("button", { name: /^Ordenar por/ }));
    fireEvent.click(screen.getByRole("button", { name: "Liquidadas (1)" }));
    for (const f of [
      servicos.criarParcela,
      servicos.excluirParcela,
      servicos.pagarMesParcela,
      servicos.quitarParcela,
      servicos.definirValorDoMes,
      servicos.limparValorDoMes,
    ]) {
      expect(f).not.toHaveBeenCalled();
    }
  });
});
