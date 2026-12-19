// @vitest-environment jsdom

// Paridade do Planeamento (fase P7b), lado da web: a página de verdade, com a conta fictícia de
// `testes/casosPlaneamento.ts`, e os textos que ela DESENHA têm de ser os escritos à mão nesse
// ficheiro. A app nativa (`movel/ecras/EcraPlaneamento.test.tsx`) e a lógica
// (`utils/planeamento/casosPlaneamento.test.ts`) leem os mesmos casos: os três dão o mesmo.

import { afterAll, describe, expect, test, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ConfigConta, Fundo } from "../types";
import {
  CASOS_DISCRETO,
  CASOS_METAS,
  CASOS_ORCAMENTO,
  CASOS_RESUMO,
  CONTA_PLANEAMENTO as conta,
  cfgPlaneamento,
  type CasoMetas,
  type CasoOrcamento,
  type CasoResumo,
} from "../testes/casosPlaneamento";
import { lista, listaCarregando } from "../testes/dobras";

vi.mock("../services/firebase", () => ({ db: {}, auth: {} }));
vi.mock("../services/cfgService", () => ({
  definirOrcamento: vi.fn(async () => {}),
  definirOrcamentoTotal: vi.fn(async () => {}),
}));
vi.mock("../services/fundosService", () => ({
  criarFundo: vi.fn(async () => {}),
  contribuirFundo: vi.fn(async () => {}),
  atualizarFundo: vi.fn(async () => {}),
  removerFundo: vi.fn(async () => {}),
}));

let cfg: ConfigConta = cfgPlaneamento;
let mesVisivel = "2026-07";
let fundos: Fundo[] = [];
let fundosCarregados = true;

vi.mock("../stores/lancamentosStore", () => ({
  useReceitasStore: (s: (e: unknown) => unknown) => s(lista(conta.receitas)),
  useDespesasStore: (s: (e: unknown) => unknown) => s(lista(conta.despesas)),
  useDespesasFixasStore: (s: (e: unknown) => unknown) => s(lista(conta.fixas)),
  useTransferenciasStore: (s: (e: unknown) => unknown) => s(lista()),
}));
vi.mock("../stores/parcelasStore", () => ({
  useParcelasStore: (s: (e: unknown) => unknown) => s(lista(conta.parcelas)),
}));
vi.mock("../stores/veiculoStore", () => ({
  useVeiculoStore: (s: (e: unknown) => unknown) =>
    s({ dados: conta.veiculo, carregado: true, erro: false }),
}));
vi.mock("../stores/fundosStore", () => ({
  useFundosStore: (s: (e: unknown) => unknown) =>
    s(fundosCarregados ? lista(fundos) : listaCarregando()),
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

const Planejamento = (await import("./Planejamento")).default;
const ResumoAnual = (await import("../components/ResumoAnual")).default;

// «Hoje» é 15/07/2026, como em todos os casos.
vi.useFakeTimers({ toFake: ["Date"] });
vi.setSystemTime(new Date(2026, 6, 15, 12, 0, 0));
afterAll(() => vi.useRealTimers());

const tem = (el: Element, parte: string) => String(el.getAttribute("class")).includes(parte);
const texto = (el: Element | null | undefined) => (el?.textContent ?? "").trim();

function configurar(caso: { mes: string; cfg: Partial<ConfigConta> }, fundosDoCaso: Fundo[] = []) {
  cfg = { ...cfgPlaneamento, ...caso.cfg };
  mesVisivel = caso.mes;
  fundos = fundosDoCaso;
  fundosCarregados = true;
}

function montar() {
  return render(
    <MemoryRouter>
      <Planejamento />
    </MemoryRouter>,
  );
}

// A web está congelada (15/11/2026) e mantém o travessão; os casos guardam os textos da nativa
// («Meta de», «Fundos ·», «Sem teto», «Sem dados»), aqui traduzidos para o que a web desenha.
const naWeb = (s: string) =>
  s
    .replace(/^Meta de /, "Meta — ")
    .replace(/^Fundos · /, "Fundos — ")
    .replace(/^Sem (teto|dados)$/, "—");
const celulasNaWeb = (celulas: [string, string][]) =>
  celulas.map(([rotulo, valor]) => [rotulo, naWeb(valor)]);
// A nativa também cortou (28/11/2026) as notas do total definido e dos dias do mês, encurtou o
// estado vazio e a projeção dos fundos; a web continua a desenhá-las.
const diasDoMes = (ym: string) =>
  new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
const kpisNaWeb = <T extends { rotulo: string; valor: string; sub?: string }>(
  kpis: T[],
  mes = "",
) =>
  kpis.map((k) => {
    const definido = k.valor !== "Definir" && k.valor !== "Sem teto";
    const sub =
      k.rotulo === "Total dos tetos" && definido
        ? "planeado por mês"
        : k.rotulo === "Valor/dia" && definido
          ? `${diasDoMes(mes)} dias no mês`
          : // A nativa escreve o sub com maiúscula inicial (28/11/2026); a web continua em minúscula.
            k.sub === "Quanto pretende gastar por mês"
            ? "quanto pretende gastar por mês"
            : k.sub;
    return { ...k, valor: naWeb(k.valor), sub };
  });
const VAZIO_NA_WEB: Record<string, string> = {
  "Sem tetos. Toque em + para definir":
    "Defina um teto mensal por categoria para acompanhar o gasto aqui.",
};
const projecaoNaWeb = (s: string | null) =>
  s === null ? null : s.replace(/^(.*) por mês até ao prazo$/, "≈ $1/mês necessários");

// Web v1.2.0: o teto conta pago + a pagar e o total inclui as categorias sem teto. A parcela
// «Curso» (100 €) está marcada como paga em julho sem lançamento, forma antiga que não entra em
// «Pago»: Lazer fica em 80 € e, com os 30 € sem teto, o mês soma 510 €. Os casos partilhados com a
// nativa não mudam; aqui ficam só os valores da web, calculados à mão.
const KPIS_WEB: Record<string, Record<string, string>> = {
  "total abaixo do gasto: restam negativo e mais de 100% usado": {
    Restam: "−€ 110,00",
    "% usado": "127%",
  },
  "sem tetos, com total: nada gasto e o valor por dia a arredondar para cima": {
    Restam: "€ 490,00",
    "% usado": "51%",
  },
};
const PREVISTO = "Previsto para o mês ";
const lazerNaWeb = (s: string) => (s === "€ 180,00 / € 50,00" ? "€ 80,00 / € 50,00" : s);

/** Os KPIs do quadro de resumo: o de destaque (o primeiro, sem escolha guardada) e as linhas. */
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

function lerLinhasOrcamento(container: HTMLElement) {
  return Array.from(container.querySelectorAll("button"))
    .filter((b) => b.querySelector("[class*=barra]"))
    .map((b) => {
      const [topo, barra, base] = Array.from(b.children);
      const preenchido = barra.children[0] as HTMLElement;
      const selo = base.children[1];
      return {
        // A bolha da categoria leva a inicial como texto: o nome é o último nó.
        categoria: (topo.children[0].lastChild?.textContent ?? "").trim(),
        valores: texto(topo.children[1]),
        pct: texto(base.children[0]),
        selo: selo ? texto(selo) : null,
        larguraBarra: parseFloat(preenchido.style.width),
        estourou: preenchido.style.background.includes("--red"),
      };
    });
}

describe("Orçamento (web): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_ORCAMENTO as CasoOrcamento[]) {
    test(caso.nome, () => {
      configurar(caso);
      const { container, unmount } = montar();
      expect(lerKpis(container)).toMatchObject(
        kpisNaWeb(caso.kpis, caso.mes).map((k) => {
          const valor = KPIS_WEB[caso.nome]?.[k.rotulo];
          return valor ? { ...k, valor } : k;
        }),
      );
      const aviso = container.querySelector('p[role="status"]');
      expect(aviso ? texto(aviso) : null).toBe(caso.aviso);
      expect(lerLinhasOrcamento(container)).toEqual(
        caso.linhas.map((l) => ({
          categoria: l.categoria,
          valores: PREVISTO + lazerNaWeb(l.valores),
          pct: l.valores === "€ 180,00 / € 50,00" ? "160%" : l.pct,
          selo: l.selo,
          larguraBarra: l.larguraBarra,
          estourou: l.estourou,
        })),
      );
      if (caso.vazio)
        expect(screen.getByText(VAZIO_NA_WEB[caso.vazio] ?? caso.vazio)).toBeInTheDocument();
      unmount();
    });
  }
});

/** O cartão da meta: o que ele desenha, na ordem em que a web o monta. */
function lerCartaoMeta(container: HTMLElement) {
  const titulo = Array.from(container.querySelectorAll("p")).find((p) =>
    texto(p).startsWith("Meta —"),
  );
  if (!titulo) throw new Error("sem cartão da meta");
  const cartao = titulo.closest("div")!.parentElement!;
  const selo = titulo.nextElementSibling as HTMLElement;
  const [esq, dir] = Array.from(cartao.children[1].children);
  const [saldo, sub] = Array.from(esq.querySelectorAll("p"));
  const linhas = Array.from(dir.children).map((l) => texto(l.children[1]));
  const icone = selo.querySelector("svg");
  return {
    titulo: texto(titulo),
    selo: texto(selo),
    icone: !icone
      ? null
      : String(icone.getAttribute("class")).includes("check")
        ? "atingido"
        : "nao-atingido",
    saldo: texto(saldo),
    sub: texto(sub),
    receitas: linhas[0],
    despesas: linhas[1],
    ok: tem(selo, "badgeOk") && tem(saldo, "verde"),
    saldoDaLinha: linhas[2],
  };
}

/** O cartão dos fundos: o título e cada fundo. */
function lerFundos(container: HTMLElement) {
  const titulo = Array.from(container.querySelectorAll("h3")).find((h) =>
    texto(h).startsWith("Fundos"),
  );
  if (!titulo) throw new Error("sem cartão dos fundos");
  const cartoes = Array.from(titulo.closest("div")!.parentElement!.querySelectorAll("p"))
    .filter((p) => tem(p, "fundoNome"))
    .map((nome) => {
      const fundo = nome.closest("div")!.parentElement!;
      const [stat] = Array.from(fundo.children).filter((c) => tem(c, "fundoStat"));
      const [atual, alvo, pct] = Array.from(stat.children).map((c) => texto(c));
      const falta = Array.from(fundo.children).find((c) => tem(c, "fundoFalta"));
      const atingido = Array.from(fundo.children).find((c) => tem(c, "fundoAtingido"));
      const proj = Array.from(fundo.children).find((c) => tem(c, "fundoProj"));
      return {
        nome: texto(nome),
        atual,
        alvo,
        pct,
        emFalta: falta ? texto(falta) : null,
        atingido: Boolean(atingido),
        projecao: proj ? texto(proj) : null,
      };
    });
  return { titulo: texto(titulo), cartoes };
}

/** O resumo dos meses: as células pela ordem e as três partes do rodapé. */
function lerResumo(container: HTMLElement) {
  const titulo = Array.from(container.querySelectorAll("h3")).find(
    (h) => !texto(h).startsWith("Fundos") && texto(h) === "Últimos 12 meses",
  );
  const cartao = (titulo ?? container.firstElementChild)!.closest("div")!;
  return lerGrelha(cartao);
}
function lerGrelha(cartao: Element) {
  const grelha = Array.from(cartao.children).find((c) => tem(c, "grid"))!;
  const rodape = Array.from(cartao.children).find((c) => tem(c, "rodape"))!;
  return {
    celulas: Array.from(grelha.children).map((c) => [texto(c.children[0]), texto(c.children[1])]),
    rodape: Array.from(rodape.children).map((s) => texto(s)),
    saldoNegativo: tem(rodape.children[2].children[0], "vermelho"),
  };
}

describe("Metas (web): os textos desenhados são os da conta fixa", () => {
  for (const caso of CASOS_METAS as CasoMetas[]) {
    test(caso.nome, async () => {
      configurar(caso, caso.fundos);
      const { container, unmount } = montar();
      await userEvent.click(screen.getByRole("tab", { name: "Metas" }));

      expect(lerKpis(container)).toEqual(kpisNaWeb(caso.kpis));

      const { saldoDaLinha, ...cartao } = lerCartaoMeta(container);
      expect(cartao).toEqual({ ...caso.cartao, titulo: naWeb(caso.cartao.titulo) });
      expect(saldoDaLinha).toBe(caso.cartao.saldo);

      const f = lerFundos(container);
      expect(f.titulo).toBe(naWeb(caso.fundosTitulo));
      expect(f.cartoes).toEqual(
        caso.fundosLinhas.map((l) => ({
          nome: l.nome,
          atual: l.atual,
          alvo: l.alvo,
          pct: l.pct,
          emFalta: l.emFalta,
          atingido: l.atingido,
          projecao: projecaoNaWeb(l.projecao),
        })),
      );
      if (caso.fundosVazio) {
        expect(screen.getByText("Ainda não há fundos")).toBeInTheDocument();
      }

      const resumo = lerResumo(container);
      expect(resumo.celulas).toEqual(celulasNaWeb(caso.resumo.celulas));
      expect(resumo.rodape).toEqual(caso.resumo.rodape);
      expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
      unmount();
    });
  }
});

describe("Resumo dos meses (web): as células e o rodapé são os da conta fixa", () => {
  for (const caso of CASOS_RESUMO as CasoResumo[]) {
    test(caso.nome, () => {
      configurar({ mes: "2026-07", cfg: {} });
      const { container, unmount } = render(
        <ResumoAnual meses={caso.meses} ate={caso.ate} titulo="Resumo" />,
      );
      const resumo = lerGrelha(container.firstElementChild!);
      expect(resumo.celulas).toEqual(celulasNaWeb(caso.celulas));
      expect(resumo.rodape).toEqual(caso.rodape);
      expect(resumo.saldoNegativo).toBe(caso.saldoNegativo);
      unmount();
    });
  }
});

describe("Fundos (web): enquanto carregam não dizem que não há nenhum", () => {
  test("a carregar, sem fundos: nem «Ainda não há fundos» nem fundos", async () => {
    configurar(CASOS_METAS[0]);
    fundosCarregados = false;
    montar();
    await userEvent.click(screen.getByRole("tab", { name: "Metas" }));
    expect(screen.queryByText("Ainda não há fundos")).not.toBeInTheDocument();
    fundosCarregados = true;
  });
});

describe("Modo discreto (web): só o orçamento e o resumo se desfocam", () => {
  for (const d of CASOS_DISCRETO) {
    test(d.nome, async () => {
      const caso = [...CASOS_ORCAMENTO, ...CASOS_METAS].find((c) => c.nome === d.base)!;
      configurar(
        { mes: caso.mes, cfg: { ...caso.cfg, modoDiscreto: true } },
        "fundos" in caso ? caso.fundos : [],
      );
      const { container, unmount } = montar();
      if (caso.aba === "metas") await userEvent.click(screen.getByRole("tab", { name: "Metas" }));
      expect(Array.from(container.querySelectorAll(".discreto"), (e) => texto(e))).toEqual(
        d.desfocadosNaWeb.map((s) =>
          s.startsWith("€") ? PREVISTO + lazerNaWeb(s) : s.replace("Despesas €", "Pago €"),
        ),
      );
      unmount();
    });
  }
});
