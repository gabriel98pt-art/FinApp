// @vitest-environment jsdom

// Paridade do ecrã Veículo (fase P8a), lado da web: a página `Veiculo` de verdade, com a conta
// fictícia de `testes/casosVeiculo.ts`, e os textos que ela DESENHA têm de ser os escritos à mão
// nesse ficheiro. A app nativa (`movel/ecras/EcraVeiculo.test.tsx`) e a lógica
// (`utils/tvde-e-veiculo/casosVeiculo.test.ts`) leem os mesmos casos: os três dão o mesmo.

import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, DadosVeiculo } from "../types";
import {
  CASOS_VEICULO,
  CONTA_VEICULO,
  CONTA_VEICULO_VAZIA,
  cfgVeiculo,
  type CasoVeiculo,
} from "../testes/casosVeiculo";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../services/veiculoService", () => ({}));
vi.mock("../services/cfgService", () => ({}));
vi.mock("../hooks/useMediaQuery", () => ({ useMediaQuery: () => false }));

let cfg: ConfigConta = cfgVeiculo;
let mesVisivel = "2026-07";
let dados: DadosVeiculo = CONTA_VEICULO;
let erro = false;

vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) => s({ dados, carregado: true, erro }),
}));
vi.mock("../stores/cfgStore", () => ({
  useCfgStore: (s: (e: unknown) => unknown) => s({ cfg, carregado: true, erro: false }),
}));
vi.mock("../stores/mesVisivelStore", () => ({
  useMesVisivelStore: (s: (e: unknown) => unknown) => s({ mes: mesVisivel }),
}));
vi.mock("../stores/authStore", () => ({
  useAuthStore: (s: (e: unknown) => unknown) => s({ sessao: { uid: "u1" } }),
}));
vi.mock("../hooks/useConfirmar", () => ({ useConfirmar: () => vi.fn(async () => true) }));

const Veiculo = (await import("./Veiculo")).default;

// «Hoje» é 15/07/2026, como em todos os casos.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
afterAll(() => vi.useRealTimers());
afterEach(cleanup);

const texto = (el: Element | null | undefined) => (el?.textContent ?? "").trim();

/** Os quatro quadros: o de destaque (o primeiro, sem escolha guardada) e as três linhas. */
function lerKpis(container: HTMLElement) {
  const quadro = container.querySelector("section section");
  if (!quadro) throw new Error("sem quadro de resumo");
  const kpis = [
    {
      rotulo: texto(quadro.querySelector("h3")),
      valor: quadro.querySelector('[role="img"]')?.getAttribute("aria-label") ?? "",
      sub: texto(quadro.querySelector(":scope > p:not([role])")) || undefined,
    },
  ];
  for (const linha of Array.from(quadro.querySelectorAll(":scope > div > *"))) {
    const [esq, dir] = Array.from(linha.children);
    kpis.push({
      rotulo: texto(esq.children[0]),
      valor: texto(dir),
      sub: texto(esq.children[1]) || undefined,
    });
  }
  return kpis;
}

/** As linhas da lista: título, linha de baixo, valor e (nas fixas) o selo. */
function lerLinhas(container: HTMLElement) {
  return Array.from(container.querySelectorAll("[class*=_item_]")).map((item) => {
    const selo = Array.from(item.children).find((c) => !String(c.className).includes("itemCorpo"));
    return {
      nome: texto(item.querySelector("[class*=itemNome]")),
      detalhe: texto(item.querySelector("[class*=itemDetalhe]")),
      valor: item.querySelector("[class*=itemValor]")
        ? texto(item.querySelector("[class*=itemValor]"))
        : undefined,
      selo: selo ? texto(selo) : undefined,
    };
  });
}

async function montar(caso: CasoVeiculo) {
  cfg = { ...cfgVeiculo, ...caso.cfg };
  mesVisivel = caso.mes;
  dados = caso.conta === "vazia" ? CONTA_VEICULO_VAZIA : CONTA_VEICULO;
  erro = caso.erro ?? false;
  const { container } = render(
    <MemoryRouter>
      <Veiculo />
    </MemoryRouter>,
  );
  const abas = {
    resumo: "Resumo",
    cargas: "Abastecimentos",
    despesas: "Despesas",
    fixas: "Fixas",
    km: "Km",
  };
  if (caso.aba !== "resumo") {
    await userEvent.click(screen.getByRole("tab", { name: abas[caso.aba] }));
  }
  if (caso.visao === "semana") {
    await userEvent.click(screen.getByRole("radio", { name: "Semana" }));
    const recuos = caso.semanasParaTras ?? 0;
    for (let i = 0; i < Math.abs(recuos); i++) {
      await userEvent.click(
        screen.getByRole("button", { name: recuos > 0 ? "Semana anterior" : "Próxima semana" }),
      );
    }
  }
  return container;
}

describe("Veículo (web): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_VEICULO) {
    test(caso.nome, async () => {
      const container = await montar(caso);
      expect(lerKpis(container)).toEqual(
        caso.kpis.map((k) => ({ rotulo: k.rotulo, valor: k.valor, sub: k.sub })),
      );
      expect(lerLinhas(container)).toEqual(
        caso.linhas.map((l) => ({
          nome: l.nome,
          detalhe: l.detalhe,
          valor: l.valor,
          selo: l.selo,
        })),
      );
      if (caso.vazio) {
        expect(screen.getByText(caso.vazio.mensagem)).toBeInTheDocument();
        expect(screen.getByText(caso.vazio.sub)).toBeInTheDocument();
      } else {
        expect(container.querySelector("[class*=estadoVazio]")).toBeNull();
      }
      if (caso.nota) expect(screen.getByText(caso.nota)).toBeInTheDocument();
      if (caso.semana) {
        expect(
          screen.getByRole("button", { name: "Semana anterior" }).nextElementSibling,
        ).toHaveTextContent(caso.semana);
      }
      if (caso.locais) {
        const chips = Array.from(container.querySelectorAll("li[class*=chip]")).map(
          (li) => li.firstChild?.textContent,
        );
        expect(chips).toEqual(caso.locais);
      }
      expect(screen.queryByRole("status") !== null).toBe(caso.erro === true);
    });
  }
});
