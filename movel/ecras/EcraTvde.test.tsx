// TVDE na app nativa (P8b, leitura; a escrita da P8e está em `EcraTvdeEscrita.test.tsx`). A prova
// principal é a mesma conta fictícia e os mesmos valores escritos à mão de `testes/casosTvde.ts` (lidos também por `pages/TvdeParidade.test.tsx` e
// por `utils/tvde-e-veiculo/casosTvde.test.ts`): os textos e os nomes acessíveis que o ecrã desenha
// têm de ser exatamente os desses casos. Mais o que é só da nativa: o modo discreto (todos os euros
// em ••••), o «Ver mais» em vez das páginas, o redirecionamento com o TVDE desligado, o esqueleto e
// a prova de que ABRIR as abas, os menus e as folhas não grava nada (nem a receita das finanças).
import fs from "node:fs";
import path from "node:path";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { update, set, push, runTransaction } from "firebase/database";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import {
  CASOS_DISCRETO_TVDE,
  CASOS_TVDE,
  COLUNAS_MESES,
  COLUNAS_PERIODOS,
  CONTA_TVDE,
  CONTA_TVDE_VAZIA,
  HOJE_TVDE,
  TEXTOS_TVDE,
  cfgContaTvde,
  type CasoTvde,
  type LinhaSemanaEsperada,
  type LinhaTabelaEsperada,
} from "@partilhado/testes/casosTvde";
import { fixarRelogio } from "./dadosDeTeste";
import EcraTvde from "./EcraTvde";

// Prova de que ler, abrir abas e abrir menus não grava: nenhuma gravação passa pelo ponto de entrada
// da caixa de saída nem pelas escritas diretas do Firebase.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  update: jest.fn(),
  set: jest.fn(),
  push: jest.fn(),
  runTransaction: jest.fn(),
}));
// O `Redirect` do expo-router não corre no jest: um texto com o destino basta.
jest.mock("expo-router", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn() },
    useFocusEffect: (efeito: () => void | (() => void)) =>
      jest.requireActual("react").useEffect(efeito, [efeito]),
    Redirect: ({ href }: { href: string }) => <Text testID="redirecionar">{href}</Text>,
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  useThemeStore.setState({ theme: "light" });
});

const ABAS = {
  semanas: "Semanas",
  meses: "Meses",
  periodos: "Períodos",
  extras: "Extras",
} as const;

/** Carrega a conta do caso, a configuração e o dia de hoje. */
function carregar(
  caso: Pick<CasoTvde, "hoje" | "mes" | "dados" | "cfgConta" | "erro">,
  extra = {},
) {
  const [a, m, d] = (caso.hoje ?? HOJE_TVDE).split("-").map(Number);
  jest.setSystemTime(new Date(a, m - 1, d, 12));
  useCfgStore.setState({
    cfg: { ...cfgContaTvde, ...caso.cfgConta, ...extra },
    carregado: true,
  });
  useTvdeStore.setState({ dados: caso.dados, carregado: true, erro: caso.erro ?? false });
  useMesVisivelStore.setState({ mes: caso.mes ?? "2026-07" });
}

async function desenhar(caso: CasoTvde, extra = {}) {
  carregar(caso, extra);
  await render(<EcraTvde />);
  if (caso.aba !== "semanas")
    await fireEvent.press(screen.getByRole("tab", { name: ABAS[caso.aba] }));
}

// ---- leitura da árvore -------------------------------------------------------------------------

type No = {
  props?: {
    accessibilityLabel?: string;
    testID?: string;
    accessibilityState?: { selected?: boolean };
  };
  children?: unknown[] | null;
};
const nos = (): unknown[] => {
  const arvore = screen.toJSON();
  return Array.isArray(arvore) ? arvore : [arvore];
};
function achar(id: string): No | null {
  const procurar = (no: unknown): No | null => {
    if (!no || typeof no !== "object") return null;
    const n = no as No;
    if (n.props?.testID === id) return n;
    for (const f of n.children ?? []) {
      const r = procurar(f);
      if (r) return r;
    }
    return null;
  };
  for (const raiz of nos()) {
    const r = procurar(raiz);
    if (r) return r;
  }
  return null;
}
/** Os nomes acessíveis dos blocos de uma lista (o que está dentro de um bloco já faz parte dele),
 *  pela ordem do ecrã. Não filtra pelo que se espera: um bloco a mais tem de aparecer. */
function rotulosDe(id: string): string[] {
  const achados: string[] = [];
  const andar = (no: unknown) => {
    if (!no || typeof no !== "object") return;
    const n = no as No;
    if (n.props?.accessibilityLabel !== undefined)
      return void achados.push(n.props.accessibilityLabel);
    n.children?.forEach(andar);
  };
  achar(id)?.children?.forEach(andar);
  return achados;
}
/** Todos os textos (cadeias) de um bloco, pela ordem. */
function textosDe(id: string): string[] {
  const achados: string[] = [];
  const andar = (no: unknown) => {
    if (typeof no === "string") return void achados.push(no);
    if (!no || typeof no !== "object") return;
    (no as No).children?.forEach(andar);
  };
  andar(achar(id));
  return achados;
}
/** Nos nomes acessíveis `••••` lê-se «valor oculto». */
const lido = (t: string, discreto: boolean) => (discreto ? t.replace(/••••/g, "valor oculto") : t);
/** A linha de baixo de uma semana, como o leitor de ecrã a diz: cada par continua sem quebra (o
 *  espaço duro também entra em «valor oculto»). */
const detalheLido = (d: string, discreto: boolean) =>
  discreto
    ? d
        .split(" · ")
        .map((p) => p.replace(/••••/g, "valor oculto").replace(/ /g, "\u00a0"))
        .join(" · ")
    : d;

// ---- o que se espera de cada parte -------------------------------------------------------------

function conferirKpis(kpis: CasoTvde["kpis"], discreto: boolean) {
  kpis.forEach((k, i) => {
    // «—» não é dinheiro: o modo discreto não o esconde.
    const escondido = discreto && k.valor !== "—";
    if (i === 0) {
      expect(screen.getByText(k.rotulo)).toBeTruthy();
      expect(screen.getByLabelText(escondido ? "Valor oculto" : k.valor)).toBeTruthy();
    } else {
      const linha = screen.getByLabelText(`${k.rotulo}: ${escondido ? "valor oculto" : k.valor}`);
      expect(within(linha).getByText(k.valor)).toBeTruthy();
    }
  });
}

function conferirDestaque(d: CasoTvde["destaque"], discreto: boolean) {
  if (!d) {
    expect(screen.queryByTestId("tvde-hero")).toBeNull();
    return;
  }
  expect(textosDe("tvde-hero")).toEqual([d.rotulo, d.valor, ...d.chips]);
  const etiqueta = screen.getByTestId("tvde-hero").props.accessibilityLabel as string;
  expect(etiqueta).toBe(lido([d.rotulo, d.valor, ...d.chips].join(", "), discreto));
}

function rotuloSemana(l: LinhaSemanaEsperada, discreto: boolean) {
  return [
    l.nome,
    l.teste ? "teste" : null,
    detalheLido(l.detalhe, discreto),
    lido(l.valor, discreto),
  ]
    .filter(Boolean)
    .join(", ");
}

function conferirSemanas(caso: CasoTvde, discreto: boolean) {
  const esperadas = caso.semanas ?? [];
  expect(rotulosDe("tvde-semanas")).toEqual(esperadas.map((l) => rotuloSemana(l, discreto)));
  for (const l of esperadas) {
    const linha = screen.getByLabelText(rotuloSemana(l, discreto));
    expect(within(linha).getByText(l.nome)).toBeTruthy();
    expect(within(linha).getByText(l.detalhe)).toBeTruthy();
    expect(within(linha).getByText(l.valor)).toBeTruthy();
    // O selo «teste» só nas semanas de teste. Desde a P8e a linha é um botão (abre Editar e Apagar) e
    // o selo fica ao lado, na mesma linha, fora da área tocável.
    expect(
      within(linha.parent!).queryByText("teste", { includeHiddenElements: true }) !== null,
    ).toBe(l.teste === true);
  }
  if (caso.semanasVazio) {
    expect(screen.getByText(caso.semanasVazio.mensagem)).toBeTruthy();
    expect(screen.getByText(caso.semanasVazio.sub)).toBeTruthy();
  } else {
    expect(screen.queryByText("Nenhuma semana registada")).toBeNull();
  }
  expect(screen.getByText(TEXTOS_TVDE.notaEur)).toBeTruthy();
}

function rotuloTabela(l: LinhaTabelaEsperada, rotulos: readonly string[]) {
  return [l.nome, ...l.valores.map((v, i) => `${rotulos[i]} ${v}`)].join(", ");
}

function conferirTabela(
  id: string,
  linhas: LinhaTabelaEsperada[],
  rotulos: readonly string[],
  discreto: boolean,
) {
  expect(rotulosDe(id)).toEqual(linhas.map((l) => lido(rotuloTabela(l, rotulos), discreto)));
  for (const l of linhas) {
    const linha = screen.getByLabelText(lido(rotuloTabela(l, rotulos), discreto));
    expect(within(linha).getByText(l.nome)).toBeTruthy();
    // Os dois primeiros valores com o rótulo, o último (a negrito) com o rótulo por cima.
    expect(within(linha).getByText(`${rotulos[0]} ${l.valores[0]}`)).toBeTruthy();
    expect(within(linha).getByText(`${rotulos[1]} ${l.valores[1]}`)).toBeTruthy();
    expect(within(linha).getByText(rotulos[2])).toBeTruthy();
    expect(within(linha).getByText(l.valores[2])).toBeTruthy();
    expect(linha.props.accessibilityState.selected).toBe(l.destacada === true);
  }
}

function conferirExtras(extras: NonNullable<CasoTvde["extras"]>, discreto: boolean) {
  TEXTOS_TVDE.titulosExtras.forEach((t) => expect(screen.getByText(t)).toBeTruthy());
  TEXTOS_TVDE.notasExtras.forEach((t) => expect(screen.getByText(t)).toBeTruthy());
  const { conta, fonte, segSocial, despesas } = extras;
  // Desde a P8e a conta destino e a fonte são seletores (na web também): o nome acessível do gatilho
  // é «{campo}, {escolha}». Sem conta escolhida, ou com a guardada já apagada, o gatilho diz
  // «Escolher conta…» (a leitura da P8b dizia «—»).
  if ("aviso" in conta) {
    expect(screen.getByText(conta.aviso)).toBeTruthy();
    expect(screen.queryByLabelText(/^Conta destino da receita, /)).toBeNull();
  } else {
    const escolha = conta.valor === "—" ? "Escolher conta…" : conta.valor;
    expect(screen.getByLabelText(`Conta destino da receita, ${escolha}`)).toBeTruthy();
  }
  expect(screen.getByLabelText(`Fonte da receita, ${fonte}`)).toBeTruthy();
  expect(rotulosDe("tvde-seg-lista")).toEqual(
    segSocial.map(([n, v]) => lido(`${n}, ${v}`, discreto)),
  );
  // Cada despesa tem o botão de apagar ao lado da linha (o nome começa por «Apagar»).
  expect(rotulosDe("tvde-despesas-lista").filter((r) => !r.startsWith("Apagar "))).toEqual(
    despesas.map(([n, v]) => lido(`${n}, ${v}`, discreto)),
  );
  for (const [n, v] of [...segSocial, ...despesas]) {
    const linha = screen.getByLabelText(lido(`${n}, ${v}`, discreto));
    expect(within(linha).getByText(n)).toBeTruthy();
    expect(within(linha).getByText(v)).toBeTruthy();
  }
}

async function conferirCaso(caso: CasoTvde, discreto = false) {
  conferirDestaque(caso.destaque, discreto);
  conferirKpis(caso.kpis, discreto);
  // Só o aviso de erro de sincronização usa o papel «alert».
  expect(screen.queryByRole("alert") !== null).toBe(caso.erro === true);

  if (caso.aba === "semanas") {
    conferirSemanas(caso, discreto);
    // Com mais de 15, o «Ver mais» acrescenta 15 de cada vez (a web tem páginas).
    if (caso.semanasDepoisDeVerMais) {
      await fireEvent.press(screen.getByRole("button", { name: "Ver mais" }));
      conferirSemanas({ ...caso, semanas: caso.semanasDepoisDeVerMais }, discreto);
      // Ainda faltam 2 de 32: o botão continua; carregando outra vez mostra todas e some.
      await fireEvent.press(screen.getByRole("button", { name: "Ver mais" }));
      expect(rotulosDe("tvde-semanas")).toHaveLength(caso.totalSemanas!);
      expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
    } else {
      expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
    }
  }
  if (caso.aba === "meses" && caso.meses) {
    conferirTabela("tvde-meses", caso.meses, COLUNAS_MESES, discreto);
    if (caso.meses.length === 0) expect(screen.getByText(TEXTOS_TVDE.vazioMeses)).toBeTruthy();
    expect(screen.getByText(TEXTOS_TVDE.notaMeses)).toBeTruthy();
  }
  if (caso.aba === "periodos" && caso.periodos) {
    conferirTabela("tvde-periodos", caso.periodos, COLUNAS_PERIODOS, discreto);
    if (caso.periodos.length === 0)
      expect(screen.getByText(TEXTOS_TVDE.vazioPeriodos)).toBeTruthy();
  }
  if (caso.aba === "extras" && caso.extras) conferirExtras(caso.extras, discreto);

  if (discreto) {
    // Nenhum valor em euros à vista nem lido em lado nenhum (só o rótulo «Média €/hora» tem o símbolo).
    const semRotulo = (t: string) => t.replace(/Média €\/hora/g, "");
    expect(
      screen.queryAllByText(/€/).filter((n) => semRotulo(String(n.props.children)).includes("€")),
    ).toEqual([]);
    expect(semRotulo(JSON.stringify(screen.toJSON()))).not.toContain("€");
  }
}

describe("EcraTvde: a conta fictícia dá os textos escritos à mão (os mesmos da web)", () => {
  it.each(CASOS_TVDE.map((c) => [c.nome, c] as const))("%s", async (_nome, caso) => {
    await desenhar(caso);
    await conferirCaso(caso);
  });

  // Na nativa a conta destino é o nome (ou «—»); a web mostra um seletor, cuja leitura difere só
  // nos dois casos marcados `naWeb` (ver `pages/TvdeParidade.test.tsx`).
  it("a moeda da conta (reais) não conta: o TVDE é sempre em euros", async () => {
    await desenhar(CASOS_TVDE[5], { currency: "BRL" });
    expect(screen.queryByText(/R\$/)).toBeNull();
    expect(screen.getAllByText(/€/).length).toBeGreaterThan(0);
  });
});

describe("EcraTvde: modo discreto (só a nativa; a web mostra tudo)", () => {
  it.each(CASOS_DISCRETO_TVDE.map((c) => [c.nome, c] as const))("%s", async (_nome, caso) => {
    await desenhar(caso, { modoDiscreto: true });
    await conferirCaso(caso, true);
  });

  it("horas, viagens, números de semana, datas e percentagens ficam à vista", async () => {
    await desenhar(CASOS_DISCRETO_TVDE[0], { modoDiscreto: true });
    expect(screen.getByText("21h")).toBeTruthy();
    expect(screen.getByText("42 viagens")).toBeTruthy();
    expect(screen.getByLabelText(/^Semana 20 · 13\/07 – 19\/07, /)).toBeTruthy();
  });

  it("o leitor de ecrã diz «valor oculto» e nunca um valor em euros", async () => {
    await desenhar(CASOS_DISCRETO_TVDE[0], { modoDiscreto: true });
    const etiquetas = rotulosDe("tvde-semanas").concat(
      screen.getByTestId("tvde-hero").props.accessibilityLabel as string,
    );
    for (const e of etiquetas) {
      expect(e).toContain("valor oculto");
      expect(e).not.toContain("€");
    }
  });
});

describe("EcraTvde: estrutura", () => {
  it("tem o título e as 4 abas da web, pela mesma ordem, e abre em Semanas", async () => {
    carregar({ dados: CONTA_TVDE });
    await render(<EcraTvde />);
    expect(screen.getByRole("header", { name: "TVDE" })).toBeTruthy();
    expect(screen.getAllByRole("tab").map((t) => t.props.accessibilityLabel)).toEqual([
      "Semanas",
      "Meses",
      "Períodos",
      "Extras",
    ]);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Semanas");
  });

  it("«Registar receita» e «Desfazer lançamento» só existem dentro do menu de uma semana, nunca à vista em nenhuma aba", async () => {
    for (const aba of ["semanas", "meses", "periodos", "extras"] as const) {
      carregar({ dados: CONTA_TVDE, cfgConta: { contasCartoes: ["a", "b"] } });
      await render(<EcraTvde />);
      await fireEvent.press(screen.getByRole("tab", { name: ABAS[aba] }));
      expect(screen.queryByText(/Registar receita|Desfazer lançamento/)).toBeNull();
      expect(
        screen.queryByRole("button", { name: /Registar receita|Desfazer lançamento/ }),
      ).toBeNull();
    }
  });

  it("as abas Meses e Períodos continuam sem nenhum controlo", async () => {
    for (const aba of ["meses", "periodos"] as const) {
      carregar({ dados: CONTA_TVDE });
      await render(<EcraTvde />);
      await fireEvent.press(screen.getByRole("tab", { name: ABAS[aba] }));
      expect(screen.queryAllByRole("button")).toEqual([]);
      expect(screen.queryByPlaceholderText(/./)).toBeNull();
    }
  });

  it("Semanas tem o «+» (Registar semana) e cada linha abre Editar, Registar receita e Apagar", async () => {
    carregar({ dados: CONTA_TVDE });
    await render(<EcraTvde />);
    expect(screen.getByRole("button", { name: "Registar semana" })).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Semana 20 · /));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar receita" })).toBeTruthy();
    expect(screen.queryByText("Desfazer lançamento")).toBeNull();
    // Só abrir o menu não grava.
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
  });

  it("Extras tem os dois seletores, os dois formulários e apagar em cada despesa", async () => {
    carregar({ dados: CONTA_TVDE, cfgConta: { contasCartoes: ["conta-azul"] } });
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByRole("tab", { name: "Extras" }));
    expect(screen.getByRole("button", { name: /^Conta destino da receita, / })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Fonte da receita, / })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Guardar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar Lavagem" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar Pneus" })).toBeTruthy();
    expect(gravarPatch).not.toHaveBeenCalled();
  });

  it("nada grava: nem pela caixa de saída nem pelo Firebase, em nenhuma aba", async () => {
    for (const aba of ["semanas", "meses", "periodos", "extras"] as const) {
      carregar({ dados: CONTA_TVDE, cfgConta: { contasCartoes: ["a"] } });
      await render(<EcraTvde />);
      await fireEvent.press(screen.getByRole("tab", { name: ABAS[aba] }));
    }
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
    expect(runTransaction).not.toHaveBeenCalled();
  });

  it("só registo/registarTvde.ts usa lancarReceitaSemana e desfazerLancamentoSemana, e é o único a importar o serviço do TVDE", () => {
    const ignorados = new Set([
      "node_modules",
      "build",
      "ios",
      "android",
      "dist",
      ".expo",
      "assets",
    ]);
    const ficheiros = (pasta: string): string[] =>
      fs.readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
        const caminho = path.join(pasta, e.name);
        if (e.isDirectory()) return ignorados.has(e.name) ? [] : ficheiros(caminho);
        return /\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [caminho] : [];
      });
    const todos = ficheiros(path.resolve(__dirname, ".."));
    const comReceita = todos.filter((f) => {
      const codigo = fs.readFileSync(f, "utf8");
      // Os comentários podem dizer o nome das funções.
      const semComentarios = codigo.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
      return /lancarReceitaSemana|desfazerLancamentoSemana/.test(semComentarios);
    });
    // Registar e desfazer a receita são escrita direta e só com rede (P8f): um só sítio decide isso.
    expect(comReceita.map((f) => path.relative(path.resolve(__dirname, ".."), f))).toEqual([
      path.join("registo", "registarTvde.ts"),
    ]);
    const comServico = todos.filter((f) =>
      fs.readFileSync(f, "utf8").includes("services/tvdeService"),
    );
    expect(comServico.map((f) => path.relative(path.resolve(__dirname, ".."), f))).toEqual([
      path.join("registo", "registarTvde.ts"),
    ]);
  });

  it("as semanas só mostram 15 de cada vez, e o ecrã não paginou: «Ver mais» é o padrão da nativa", async () => {
    const caso = CASOS_TVDE.find((c) => c.semanasDepoisDeVerMais)!;
    await desenhar(caso);
    expect(rotulosDe("tvde-semanas")).toHaveLength(15);
    expect(screen.queryByText(/ \/ \d/)).toBeNull();
  });
});

describe("EcraTvde: carregar, erro e TVDE desligado", () => {
  it("antes de a conta carregar mostra o esqueleto e não diz «vazio»", async () => {
    useCfgStore.setState({ cfg: cfgContaTvde, carregado: true });
    useTvdeStore.setState({ dados: CONTA_TVDE_VAZIA, carregado: false, erro: false });
    useMesVisivelStore.setState({ mes: "2026-07" });
    await render(<EcraTvde />);
    expect(screen.getAllByTestId("esqueleto-linha").length).toBeGreaterThan(0);
    expect(screen.queryByText("Nenhuma semana registada")).toBeNull();
    await fireEvent.press(screen.getByRole("tab", { name: "Meses" }));
    expect(screen.getAllByTestId("esqueleto-linha").length).toBeGreaterThan(0);
    expect(screen.queryByText(TEXTOS_TVDE.vazioMeses)).toBeNull();
  });

  it("com erro de sincronização as semanas que lá estavam continuam e o aviso é um só", async () => {
    const caso = CASOS_TVDE.find((c) => c.erro && c.semanas)!;
    await desenhar(caso);
    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByLabelText(/^Semana 20 · /)).toBeTruthy();
  });

  it("com erro e nenhuma semana, o aviso substitui o «vazio»", async () => {
    const caso = CASOS_TVDE.find((c) => c.erro && !c.semanas)!;
    await desenhar(caso);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText("Nenhuma semana registada")).toBeNull();
  });

  it("com o TVDE desligado nas definições vai para o Início, como a web", async () => {
    carregar({ dados: CONTA_TVDE }, { showTvde: false });
    await render(<EcraTvde />);
    expect(screen.getByTestId("redirecionar")).toHaveTextContent("/");
    expect(screen.queryByRole("header", { name: "TVDE" })).toBeNull();
  });

  it("enquanto a configuração carrega não redireciona", async () => {
    carregar({ dados: CONTA_TVDE }, { showTvde: false });
    useCfgStore.setState({ carregado: false });
    await render(<EcraTvde />);
    expect(screen.queryByTestId("redirecionar")).toBeNull();
    expect(screen.getByRole("header", { name: "TVDE" })).toBeTruthy();
  });
});
