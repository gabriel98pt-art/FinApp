// Análise (P7a) na app nativa. Paridade com a web: a MESMA conta fictícia e os mesmos valores
// escritos à mão de `testes/casosAnalise.ts` (lidos também por `pages/AnaliseParidade.test.tsx` e
// `utils/analise/casosAnalise.test.ts`). Aqui: os textos e os nomes acessíveis que o ecrã desenha
// têm de ser exatamente os desses casos. Mais o que é só da nativa: o modo discreto, o aviso de
// domínio com erro, as formas dos gráficos e a prova de que nada grava.
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { update, set } from "firebase/database";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_ANALISE,
  CONTAS_ANALISE,
  cfgAnalise,
  type CasoAnalise,
} from "@partilhado/testes/casosAnalise";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { fixarRelogio } from "./dadosDeTeste";
import EcraAnalise from "./EcraAnalise";

// Prova de que o ecrã só lê: nenhuma gravação passa pelo ponto de entrada da caixa de saída nem
// pelas escritas diretas do Firebase.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  update: jest.fn(),
  set: jest.fn(),
}));

const DEBITO = { Conta: "debit", Visa: "debit" } as const;

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

function carregar(caso: Pick<CasoAnalise, "conta" | "mes" | "diaInicioSemana">, extra = {}) {
  const conta = CONTAS_ANALISE[caso.conta];
  useCfgStore.setState({
    // As contas fixas foram feitas com a compra a contar na data: é a regra do débito (v1.2.0).
    cfg: {
      ...cfgAnalise,
      tipoCartao: DEBITO,
      diaInicioSemana: caso.diaInicioSemana,
      ...extra,
    },
    carregado: true,
  });
  useReceitasStore.setState(lista(conta.receitas));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista(conta.fixas));
  useParcelasStore.setState(lista(conta.parcelas));
  useTransferenciasStore.setState(lista(conta.transferencias));
  useVeiculoStore.setState({ dados: conta.veiculo, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: caso.mes });
}

async function desenhar(caso: CasoAnalise, extra = {}) {
  carregar(caso, extra);
  await render(<EcraAnalise />);
  if (caso.periodo !== 6) {
    await fireEvent.press(screen.getByRole("tab", { name: `${caso.periodo} meses` }));
  }
}

type No = { type?: string; props?: Record<string, unknown>; children?: unknown };
/** Os nós de um tipo (`RNSVGPath`, `RNSVGCircle`...) pela árvore desenhada. */
function nos(tipo: string): Record<string, unknown>[] {
  const achados: Record<string, unknown>[] = [];
  const visitar = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    const no = n as No;
    if (no.type === tipo && no.props) achados.push(no.props);
    for (const f of Array.isArray(no.children) ? no.children : []) visitar(f);
  };
  const raiz = screen.toJSON();
  for (const r of Array.isArray(raiz) ? raiz : [raiz]) visitar(r);
  return achados;
}

/** Só na nativa (Gate 2): com menos meses que o período escolhido, o período das linhas e a média
 *  dizem quantos meses têm registos em vez de «últimos N meses». O título das linhas parte-se em
 *  duas: «Receitas e despesas» e o período por baixo (28/11). */
function textosDaNativa(caso: CasoAnalise, t: string): string[] {
  const curto = caso.meses.length < caso.periodo;
  const linhas = /^Receitas e despesas · últimos (\d+) meses$/.exec(t);
  if (linhas) {
    return [
      "Receitas e despesas",
      curto ? `${linhas[1]} meses com registos` : `últimos ${linhas[1]} meses`,
    ];
  }
  return curto ? [t.replace(/^(Média dos \d+ m[eê]s(?:es)?):/, "$1 com registos:")] : [t];
}

/** O cartão «Gasto por semana» saiu da nativa (lote S), mas os casos partilhados com a web ainda o
 *  descrevem: tira-se o título, a média («média € 443»), os rótulos S1, S2... e a leitura. E o
 *  donut «Distribuição por categoria» (lote 7) lista todas as categorias gastas no mês, incluindo
 *  as que ficam fora das 4 maiores de «Categorias mês a mês» (Lazer e Outros no caso de julho). */
function semCartaoDasSemanas(caso: CasoAnalise): CasoAnalise {
  const rotulos = new Set(caso.semanas.barras.map((b) => b.rotulo));
  const euros = String(Math.round((caso.semanas.media ?? 0) / 100)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ".",
  );
  const media = caso.semanas.media === null ? null : `média € ${euros}`;
  const textos = caso.textos.filter(
    (t) => t !== "Gasto por semana" && t !== media && !rotulos.has(t),
  );
  const ausentes = caso.ausentes.filter((t) => t !== "Lazer" && t !== "Outros");
  const leituras = caso.leituras.filter((l) => !l.startsWith("Gasto por semana."));
  return { ...caso, textos, ausentes, leituras };
}

describe("Análise (nativa): os textos desenhados são os da conta fixa", () => {
  for (const completo of CASOS_ANALISE) {
    const caso = semCartaoDasSemanas(completo);
    it(caso.nome, async () => {
      await desenhar(caso);
      // Cada lista tem de dar [] (o que falta ou o que sobra), para o erro dizer o texto.
      const faltam = caso.textos
        .flatMap((t) => textosDaNativa(caso, t))
        .filter((t) => screen.queryAllByText(t).length === 0);
      const sobram = caso.ausentes.filter((t) => screen.queryAllByText(t).length > 0);
      // O anel, os gráficos e os chips dizem-se pelo `accessibilityLabel`.
      const semLeitura = caso.leituras.filter((l) => screen.queryAllByLabelText(l).length === 0);
      const semEixo = (caso.eixo ?? []).filter((m) => screen.queryAllByText(m).length === 0);
      expect({ faltam, sobram, semLeitura, semEixo }).toEqual({
        faltam: [],
        sobram: [],
        semLeitura: [],
        semEixo: [],
      });
    });
  }

  it("o seletor tem 3, 6 e 12 meses, com 6 por omissão", async () => {
    await desenhar(CASOS_ANALISE[0]);
    const abas = screen.getAllByRole("tab");
    expect(abas.map((a) => a.props.accessibilityLabel)).toEqual(["3 meses", "6 meses", "12 meses"]);
    expect(screen.getByRole("tab", { name: "6 meses", selected: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole("tab", { name: "12 meses" }));
    expect(screen.getByRole("tab", { name: "12 meses", selected: true })).toBeTruthy();
  });
});

describe("Análise (nativa): linhas com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const caso =
    CASOS_ANALISE.find((c) => c.textos.some((t) => t === "Categorias mês a mês")) ??
    CASOS_ANALISE[0];
  // Text do nome > View do bloco do nome > a linha (nome, gráfico e variação).
  const linhaDe = (nome: string) => screen.getAllByText(nome)[0]?.parent?.parent;

  it("com letra normal o nome e a variação ficam lado a lado e o nome leva uma só linha", async () => {
    await desenhar(caso);
    const nome = screen.getAllByText("Casa")[0];
    expect(nome?.props.numberOfLines).toBe(1);
    expect(linhaDe("Casa")).toHaveStyle({ flexDirection: "row", alignItems: "center" });
  });

  it("com letra muito grande a variação passa para baixo do nome, que já não se corta", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await desenhar(caso);
    const nome = screen.getAllByText("Casa")[0];
    expect(nome?.props.numberOfLines).toBeUndefined();
    expect(linhaDe("Casa")).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
    // O texto continua todo no ecrã.
    expect(screen.getAllByText("Casa").length).toBeGreaterThan(0);
  });
});

describe("Análise (nativa): as formas dos gráficos", () => {
  it("o anel enche pela taxa e fica vazio com taxa negativa ou sem receitas", async () => {
    // Julho: 41% de 2π16 = 41,22.
    await desenhar(CASOS_ANALISE[0]);
    const circ = 2 * Math.PI * 16;
    const cheio = nos("RNSVGCircle").filter((c) => c.r === 16 && c.strokeDasharray);
    expect(cheio).toHaveLength(1);
    const [traco] = (cheio[0].strokeDasharray as string[]).map(Number);
    expect(traco).toBeCloseTo(0.41 * circ, 5);
  });

  it("maio (taxa −15%) e sem receitas: só o trilho", async () => {
    const maio = CASOS_ANALISE.find((c) => c.mes === "2026-05");
    if (!maio) throw new Error("falta o caso de maio");
    await desenhar(maio);
    expect(nos("RNSVGCircle").filter((c) => c.r === 16 && c.strokeDasharray)).toHaveLength(0);
    const semReceitas = CASOS_ANALISE.find((c) => c.conta === "semReceitas");
    if (!semReceitas) throw new Error("falta o caso sem receitas");
    await screen.unmount();
    await desenhar(semReceitas);
    expect(nos("RNSVGCircle").filter((c) => c.r === 16 && c.strokeDasharray)).toHaveLength(0);
  });

  it("o gráfico de linhas passa pelos pontos escritos à mão (junho, 3 meses)", async () => {
    const junho = CASOS_ANALISE.find((c) => c.mes === "2026-06" && c.pontos);
    if (!junho?.pontos) throw new Error("falta o caso de junho");
    await desenhar(junho);
    // As duas linhas (traço 2,4); os outros caminhos são os ícones.
    const linhas = nos("RNSVGPath").filter((p) => p.strokeWidth === 2.4);
    expect(linhas).toHaveLength(2);
    for (const [i, serie] of [junho.pontos.receitas, junho.pontos.despesas].entries()) {
      const d = String(linhas[i].d);
      expect(d.startsWith(`M${serie[0].x} ${serie[0].y}`)).toBe(true);
      expect(d).toContain(`,${serie[1].x} ${serie[1].y}`);
      expect(d.endsWith(`,${serie[2].x} ${serie[2].y}`)).toBe(true);
    }
    // As áreas fecham no fundo do quadro 326 × 110.
    const areas = nos("RNSVGPath").filter((p) => String(p.d).endsWith("L326 110 L0 110Z"));
    expect(areas).toHaveLength(2);
  });

  it("as mini-barras têm as alturas escritas à mão (julho)", async () => {
    const julho = CASOS_ANALISE[0];
    await desenhar(julho);
    const estilos: Record<string, unknown>[] = [];
    const visitar = (n: unknown) => {
      if (!n || typeof n !== "object") return;
      const no = n as { props?: { style?: unknown }; children?: unknown };
      // As mini-barras animam a altura: o estilo vem em matriz (base + animado).
      const cru = no.props?.style;
      const st = Array.isArray(cru) ? Object.assign({}, ...(cru.flat(3) as object[])) : cru;
      if (st && typeof st === "object") estilos.push(st as never);
      for (const f of Array.isArray(no.children) ? no.children : []) visitar(f);
    };
    const raiz = screen.toJSON();
    for (const r of Array.isArray(raiz) ? raiz : [raiz]) visitar(r);
    // Mini-barras, 5 por categoria (Casa, Alimentação, Veículo, Saúde).
    const minis = estilos.filter((e) => e.width === 5).map((e) => e.height as number);
    expect(minis).toHaveLength(20);
    for (const [i, h] of (julho.alturasMini?.Veículo ?? []).entries()) {
      expect(minis[10 + i]).toBeCloseTo(h, 1);
    }
    for (const [i, h] of (julho.alturasMini?.Saúde ?? []).entries()) {
      expect(minis[15 + i]).toBeCloseTo(h, 1);
    }
  });
});

describe("Análise (nativa): modo discreto", () => {
  it("os valores mostram •••• e o leitor de ecrã diz «valor oculto», também nos resumos", async () => {
    const julho = CASOS_ANALISE[0];
    await desenhar(julho, { modoDiscreto: true });
    // Nenhum valor em euros à vista.
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/€ ?\d/);
    expect(screen.queryAllByText("Guardou •••• de ••••").length).toBeGreaterThan(0);
    expect(screen.queryAllByLabelText("Guardou valor oculto de valor oculto").length).toBe(1);
    expect(screen.queryAllByText("média ••••").length).toBeGreaterThan(0);
    expect(screen.queryAllByLabelText("média valor oculto").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("▲ ••••").length).toBeGreaterThan(0);
    expect(screen.queryAllByLabelText("valor oculto acima da média, melhor").length).toBe(1);
    expect(screen.queryAllByLabelText("valor oculto acima da média, pior").length).toBe(1);
    // As percentagens e as formas continuam (são proporções).
    expect(screen.queryAllByText("▼ 19%").length).toBe(1);
    expect(screen.queryAllByText("41%").length).toBe(1);
    expect(
      screen.queryAllByLabelText(
        "Receitas e despesas de mar a jul. No último mês, receitas valor oculto e despesas valor oculto. As receitas foram de valor oculto a valor oculto, as despesas de valor oculto a valor oculto.",
      ),
    ).toHaveLength(1);
    expect(nos("RNSVGPath").length).toBeGreaterThan(0);
  });
});

describe("Análise (nativa): domínio com erro e só leitura", () => {
  it("se um dos cinco domínios falhou, avisa", async () => {
    const julho = CASOS_ANALISE[0];
    carregar(julho);
    await render(<EcraAnalise />);
    expect(screen.queryByText("Alguns dados não sincronizaram")).toBeNull();
    await screen.unmount();
    for (const [store, estado] of [
      [useReceitasStore, lista(CONTAS_ANALISE.completa.receitas)],
      [useDespesasStore, lista(CONTAS_ANALISE.completa.despesas)],
      [useDespesasFixasStore, lista(CONTAS_ANALISE.completa.fixas)],
      [useParcelasStore, lista(CONTAS_ANALISE.completa.parcelas)],
    ] as const) {
      carregar(julho);
      (store as { setState: (s: unknown) => void }).setState({ ...estado, erro: true });
      await render(<EcraAnalise />);
      expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
      await screen.unmount();
    }
    carregar(julho);
    useVeiculoStore.setState({
      dados: CONTAS_ANALISE.completa.veiculo,
      carregado: true,
      erro: true,
    });
    await render(<EcraAnalise />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
  });

  it("nada grava: ver, mudar de período e mudar de mês não chamam gravarPatch, gravarValor, update nem set", async () => {
    await desenhar(CASOS_ANALISE[0]);
    for (const p of ["3 meses", "12 meses", "6 meses"]) {
      await fireEvent.press(screen.getByRole("tab", { name: p }));
    }
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("compra no crédito com a fatura por pagar não entra nos gastos do mês", async () => {
    const julho = CASOS_ANALISE[0];
    const comCompra = (tipoCartao: typeof cfgAnalise.tipoCartao) => {
      carregar(julho, { tipoCartao });
      useDespesasStore.setState(
        lista([
          ...CONTAS_ANALISE[julho.conta].despesas,
          {
            id: "credito",
            descricao: "Televisão no crédito",
            valor: 500000,
            data: "2026-07-04",
            categoria: "Casa",
            contaCartao: "Visa",
          },
        ]),
      );
    };
    comCompra(DEBITO);
    await render(<EcraAnalise />);
    expect(screen.getAllByText("Televisão no crédito").length).toBeGreaterThan(0);
    await screen.unmount();

    comCompra(cfgAnalise.tipoCartao);
    await render(<EcraAnalise />);
    expect(screen.queryByText("Televisão no crédito")).toBeNull();
  });
});
