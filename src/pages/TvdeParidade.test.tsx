// @vitest-environment jsdom

// Paridade do ecrã TVDE (fase P8b), lado da web: a página `Tvde` de verdade, com as contas
// fictícias de `testes/casosTvde.ts`, e os textos que ela DESENHA têm de ser os escritos à mão
// nesse ficheiro. A app nativa (`movel/ecras/EcraTvde.test.tsx`) e a lógica
// (`utils/tvde-e-veiculo/casosTvde.test.ts`) leem os mesmos casos: os três dão o mesmo.
//
// Duas leituras diferentes de propósito, e só duas:
//  - a conta destino: a web mostra um seletor, a nativa o nome (ou «—»). O seletor sem escolha diz
//    «Escolher conta…» e, com uma conta guardada que já não existe, mostra a PRIMEIRA conta (o
//    React escolhe a primeira opção livre): isso é `naWeb` no caso.
//  - o «Ver mais» da nativa são as páginas 1 e 2 juntas aqui.

import { afterAll, afterEach, describe, expect, test, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, DadosTvde } from "../types";
import {
  CASOS_TVDE,
  COLUNAS_MESES,
  COLUNAS_PERIODOS,
  HOJE_TVDE,
  TEXTOS_TVDE,
  cfgContaTvde,
  type CasoTvde,
  type LinhaSemanaEsperada,
} from "../testes/casosTvde";
import { veiculoVazio } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../services/tvdeService", () => ({
  criarDespesaTvde: vi.fn(async () => {}),
  definirSegMes: vi.fn(async () => {}),
  desfazerLancamentoSemana: vi.fn(async () => {}),
  lancarReceitaSemana: vi.fn(async () => {}),
  removerDespesaTvde: vi.fn(async () => {}),
  removerSemana: vi.fn(async () => {}),
  salvarConfigTvde: vi.fn(async () => {}),
  salvarSemana: vi.fn(async () => {}),
}));

let dados: DadosTvde;
let cfg: ConfigConta = cfgContaTvde;
let mesVisivel = "2026-07";
let erro = false;

vi.mock("../stores/tvdeStore", () => ({
  useTvdeStore: (s: (e: unknown) => unknown) => s({ dados, carregado: true, erro }),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) => s(veiculoVazio()),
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

const Tvde = (await import("./Tvde")).default;

// Só o relógio é falso. O dia de cada caso põe-se em `montar`.
vi.useFakeTimers({ toFake: ["Date"] });
afterAll(() => vi.useRealTimers());
afterEach(cleanup);

const texto = (el: Element | null | undefined) => (el?.textContent ?? "").trim();

/** Os quatro quadros: o de destaque (o primeiro, sem escolha guardada) e as três linhas. */
function lerKpis(container: HTMLElement) {
  // O quadro é a `section` dentro da `section` da página.
  const quadro = container.querySelector("section section");
  if (!quadro) throw new Error("sem quadro de resumo");
  const kpis = [
    {
      rotulo: texto(quadro.querySelector("h3")),
      valor: quadro.querySelector('[role="img"]')?.getAttribute("aria-label") ?? "",
    },
  ];
  for (const linha of Array.from(quadro.querySelectorAll(":scope > div > *"))) {
    const [esq, dir] = Array.from(linha.children);
    kpis.push({ rotulo: texto(esq.children[0]), valor: texto(dir) });
  }
  return kpis;
}

function lerDestaque(container: HTMLElement) {
  const hero = container.querySelector("[class*=_hero_]");
  if (!hero) return null;
  return {
    rotulo: texto(hero.querySelector("[class*=heroRotulo]")),
    valor: texto(hero.querySelector("[class*=heroValor]")),
    chips: Array.from(hero.querySelectorAll("[class*=heroChips] span")).map((s) => texto(s)),
  };
}

function lerSemanas(container: HTMLElement): LinhaSemanaEsperada[] {
  return Array.from(container.querySelectorAll("[class*=_semana_]")).map((linha) => {
    const nome = linha.querySelector("[class*=semanaNome]");
    const teste = nome?.querySelector("em") ? { teste: true as const } : {};
    return {
      // O nome sem o selo «teste».
      nome: Array.from(nome?.childNodes ?? [])
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent)
        .join("")
        .trim(),
      ...teste,
      detalhe: texto(linha.querySelector("[class*=semanaDetalhe]")),
      valor: texto(linha.querySelector("[class*=semanaLucro]")),
    };
  });
}

function lerTabela(container: HTMLElement) {
  const cabecalho = Array.from(container.querySelectorAll("[class*=linhaCab] span")).map((s) =>
    texto(s),
  );
  const linhas = Array.from(
    container.querySelectorAll("[class*=_linhaTab_]:not([class*=linhaCab])"),
  ).map((linha) => {
    const [nome, ...valores] = Array.from(linha.children).map((s) => texto(s));
    return {
      nome,
      ...(String(linha.className).includes("linhaMesAtual") ? { destacada: true as const } : {}),
      valores,
    };
  });
  return { cabecalho, linhas };
}

async function montar(caso: CasoTvde) {
  const [a, m, d] = (caso.hoje ?? HOJE_TVDE).split("-").map(Number);
  vi.setSystemTime(new Date(a, m - 1, d, 12, 0, 0));
  cfg = { ...cfgContaTvde, ...caso.cfgConta };
  mesVisivel = caso.mes ?? "2026-07";
  dados = caso.dados;
  erro = caso.erro ?? false;
  const { container } = render(
    <MemoryRouter>
      <Tvde />
    </MemoryRouter>,
  );
  const abas = { semanas: "Semanas", meses: "Meses", periodos: "Períodos", extras: "Extras" };
  if (caso.aba !== "semanas") {
    await userEvent.click(screen.getByRole("tab", { name: abas[caso.aba] }));
  }
  return container;
}

describe("TVDE (web): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_TVDE) {
    test(caso.nome, async () => {
      const container = await montar(caso);

      expect(lerDestaque(container)).toEqual(caso.destaque);
      expect(lerKpis(container)).toEqual(caso.kpis);
      // Só o aviso de erro de sincronização usa o papel «status».
      expect(screen.queryByRole("status") !== null).toBe(caso.erro === true);

      if (caso.aba === "semanas") {
        expect(texto(container.querySelector("[class*=notaEur]"))).toBe(TEXTOS_TVDE.notaEur);
        if (caso.semanas) {
          // Página 1 (15 semanas); com mais de 15, as páginas 1 e 2 dão as 30 do «Ver mais».
          expect(lerSemanas(container)).toEqual(caso.semanas);
          if (caso.semanasDepoisDeVerMais) {
            expect(screen.getByText("1 / 3")).toBeInTheDocument();
            await userEvent.click(screen.getByRole("button", { name: "Página seguinte" }));
            expect(screen.getByText("2 / 3")).toBeInTheDocument();
            expect([...caso.semanas, ...lerSemanas(container)]).toEqual(
              caso.semanasDepoisDeVerMais,
            );
          }
        } else {
          expect(lerSemanas(container)).toEqual([]);
        }
        if (caso.semanasVazio) {
          expect(screen.getByText(caso.semanasVazio.mensagem)).toBeInTheDocument();
          expect(screen.getByText(caso.semanasVazio.sub)).toBeInTheDocument();
        } else {
          expect(screen.queryByText("Nenhuma semana registada")).toBeNull();
        }
      }

      if (caso.aba === "meses" && caso.meses) {
        const t = lerTabela(container);
        expect(t.cabecalho).toEqual(["Mês", ...COLUNAS_MESES]);
        if (caso.meses.length === 0) {
          expect(screen.getByText(TEXTOS_TVDE.vazioMeses)).toBeInTheDocument();
        }
        expect(t.linhas).toEqual(caso.meses);
        expect(screen.getByText(TEXTOS_TVDE.notaMeses)).toBeInTheDocument();
      }

      if (caso.aba === "periodos" && caso.periodos) {
        const t = lerTabela(container);
        expect(t.cabecalho).toEqual(["Período", ...COLUNAS_PERIODOS]);
        if (caso.periodos.length === 0) {
          expect(screen.getByText(TEXTOS_TVDE.vazioPeriodos)).toBeInTheDocument();
        }
        expect(t.linhas).toEqual(caso.periodos);
      }

      if (caso.aba === "extras" && caso.extras) {
        const blocos = Array.from(container.querySelectorAll("[class*=blocoExtra]"));
        expect(blocos.map((b) => texto(b.querySelector("[class*=blocoTitulo]")))).toEqual([
          ...TEXTOS_TVDE.titulosExtras,
        ]);
        expect(blocos.map((b) => texto(b.querySelector("[class*=blocoNota]")))).toEqual([
          ...TEXTOS_TVDE.notasExtras,
        ]);
        const { conta, fonte, segSocial, despesas } = caso.extras;
        if ("aviso" in conta) {
          expect(texto(blocos[0].querySelectorAll("[class*=blocoNota]")[1])).toBe(conta.aviso);
          expect(blocos[0].querySelector("select")).toBeNull();
        } else {
          const seletor = blocos[0].querySelector("select") as HTMLSelectElement;
          expect(seletor.selectedOptions[0].textContent).toBe(conta.naWeb ?? conta.valor);
        }
        const seletorFonte = blocos[1].querySelector("select") as HTMLSelectElement;
        expect(seletorFonte.selectedOptions[0].textContent).toBe(fonte);
        const itens = (bloco: Element) =>
          Array.from(bloco.querySelectorAll("li")).map((li) => {
            const [a, b] = Array.from(li.children).map((s) => texto(s));
            return [a, b];
          });
        expect(itens(blocos[2])).toEqual(segSocial);
        expect(itens(blocos[3])).toEqual(despesas);
      }
    });
  }
});
