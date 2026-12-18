import { act, renderHook } from "@testing-library/react-native";
import { Appearance, useColorScheme } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import {
  CASOS_LEITURA_CORES_APP,
  PADRAO_CLARO,
  PADRAO_ESCURO,
  type AcentosEsperados,
} from "@partilhado/testes/casosCoresApp";
import { ROTULO_TOKEN, TOKENS_COR_APP } from "@partilhado/utils/dados/montarDefinicoes";
import { razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { comOpacidade } from "./componentes/base";
import * as modoDemo from "./sessao/modoDemo";
import {
  CAMPO_DO_TOKEN,
  claro,
  coresEscolhidas,
  escuro,
  estiloBarraDeEstado,
  TEMAS,
  temaBase,
  temaComCores,
  temaComCoresDaConta,
  terracotaDoModo,
  useModoTema,
  useNomeTema,
  useTema,
  useTemaNoSistema,
  type Tema,
} from "./tema";

import {
  OPCOES_TEMA_CORES,
  TEMA_POR_OMISSAO,
  useTemaEscolhidoStore,
  type NomeTema,
} from "./temaEscolhido";

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({ default: jest.fn() }));

// Os casos abaixo são dos dois Terracota (`claro` e `escuro`), os únicos temas com as cores da conta.
// Os 12 temas têm o seu bloco no fim.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

const mockEsquema = jest.mocked(useColorScheme);

describe("useTema", () => {
  it("o tema escolhido manda, claro ou escuro por natureza, mesmo com o aparelho no outro modo", async () => {
    mockEsquema.mockReturnValue("dark");
    expect((await renderHook(() => useTema())).result.current).toBe(claro);
    useTemaEscolhidoStore.setState({ tema: "terracota-escura" });
    mockEsquema.mockReturnValue("light");
    expect((await renderHook(() => useTema())).result.current).toBe(escuro);
  });

  it("claro e escuro têm as mesmas chaves", () => {
    expect(Object.keys(claro).sort()).toEqual(Object.keys(escuro).sort());
  });

  it("a sombra do cartão terracota é a `--destaque-sh` da web, mais leve, nos dois temas", () => {
    for (const t of [claro, escuro]) {
      expect(t.sombraDestaque).toMatchObject({
        shadowColor: "#b34314",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.2,
        shadowRadius: 15,
      });
    }
  });
});

/** Onde o Terracota nativo (T1, 02/12/2026) se afasta dos padrões da web, campo a campo. */
const DIFERENCAS = {
  claro: { destaqueTexto: "#8c4322" },
  escuro: { destaqueTexto: "#f7a274", vermelho: "#ff9cb0" },
} as const;

const CAMPOS: (keyof AcentosEsperados)[] = [
  "destaque",
  "destaqueTexto",
  "verde",
  "vermelho",
  "amarelo",
  "roxo",
];
const acentos = (t: Tema): AcentosEsperados =>
  Object.fromEntries(CAMPOS.map((c) => [c, t[c]])) as unknown as AcentosEsperados;

describe("os padrões da prova de paridade e o Terracota nativo", () => {
  // O Terracota nativo (T1, 02/12/2026) afasta-se da web só nestes campos; os padrões partilhados com
  // a web (`casosCoresApp.ts`) ficam como estão, por isso o resto tem de continuar igual.
  it("`escuro` e `claro` são os padrões da web, menos as diferenças documentadas", () => {
    expect(acentos(escuro)).toEqual({ ...PADRAO_ESCURO, ...DIFERENCAS.escuro });
    expect(acentos(claro)).toEqual({ ...PADRAO_CLARO, ...DIFERENCAS.claro });
  });
  it("cada token da web troca um campo do tema, e o das cores do aplicativo é um deles", () => {
    expect(CAMPO_DO_TOKEN).toEqual({
      blu: "destaque",
      grn: "verde",
      red: "vermelho",
      ylw: "amarelo",
      pur: "roxo",
    });
    expect(Object.keys(CAMPO_DO_TOKEN)).toEqual([...TOKENS_COR_APP]);
    expect(Object.keys(ROTULO_TOKEN)).toEqual([...TOKENS_COR_APP]);
  });
});

describe("temaComCores: lê o `coresApp` da base de dados e dá o tema esperado, campo a campo", () => {
  it.each(CASOS_LEITURA_CORES_APP.map((c) => [c.nome, c] as const))("%s", (_nome, c) => {
    const base = c.modo === "dark" ? escuro : claro;
    const tema = temaComCores(base, c.modo, c.bruto);
    // Os casos vêm da web, onde o padrão do Terracota é outro: onde o esperado é o padrão da web, aqui
    // vale o do Terracota nativo (ver `DIFERENCAS`); o que a pessoa escolheu fica como a web o espera.
    const padrao = c.modo === "dark" ? PADRAO_ESCURO : PADRAO_CLARO;
    // Um destaque escolhido (mesmo igual ao padrão) deriva o texto pela conta, não pelo padrão.
    const escolhidos = new Set<string>((c.personalizados ?? []).map((t) => CAMPO_DO_TOKEN[t]));
    if (escolhidos.has("destaque")) escolhidos.add("destaqueTexto");
    const esperado = Object.fromEntries(
      CAMPOS.map((k) => [
        k,
        escolhidos.has(k) || c.esperado[k] !== padrao[k] ? c.esperado[k] : base[k],
      ]),
    );
    expect(acentos(tema)).toEqual(esperado);
    if (c.mesmoBase) expect(tema).toBe(base);
    // O resto do tema não muda, exceto os papéis derivados do acento (`blu`): degradê,
    // sombraDestaque, barra ativa e botão primário acompanham a cor escolhida com contraste.
    const bluEscolhido = coresEscolhidas(c.bruto, c.modo).blu;
    for (const k of Object.keys(base) as (keyof Tema)[]) {
      if (k === "degrade" || k === "sombraDestaque") continue;
      if (k === "acentoGrafico") {
        expect(tema.acentoGrafico).toBe(bluEscolhido ?? base.acentoGrafico);
        continue;
      }
      if (k === "abaAtiva" || k === "sobreAbaAtiva" || k === "botao" || k === "sobreBotao") {
        if (bluEscolhido === undefined) expect(tema[k]).toBe(base[k]);
        continue;
      }
      if (!CAMPOS.includes(k as keyof AcentosEsperados)) expect(tema[k]).toBe(base[k]);
    }
    if (bluEscolhido !== undefined) {
      expect(razaoContraste(tema.sobreBotao, tema.botao)).toBeGreaterThanOrEqual(4.5);
      expect(razaoContraste(tema.sobreAbaAtiva, tema.abaAtiva)).toBeGreaterThanOrEqual(4.5);
      expect(razaoContraste(tema.abaAtiva, tema.vidroSolido)).toBeGreaterThanOrEqual(3);
    }
    // Todas as cores que sobram servem ao `comOpacidade` (`#rrggbb`).
    for (const campo of CAMPOS) expect(tema[campo]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("nunca muda o tema base que recebe", () => {
    const antes = JSON.stringify(escuro);
    temaComCores(escuro, "dark", { dark: { blu: "#f97316" } });
    expect(JSON.stringify(escuro)).toBe(antes);
  });

  it("um «#12» não dá uma cor: o `comOpacidade` com a do tema seria lixo", () => {
    expect(temaComCores(escuro, "dark", { dark: { blu: "#12" } }).destaque).toBe("#f0844f");
  });

  it("a cor normalizada serve ao `comOpacidade` (a web passa o texto original)", () => {
    const t = temaComCores(escuro, "dark", { dark: { blu: "#ABC" } });
    expect(comOpacidade(t.destaque, 0.5)).toBe("rgba(170, 187, 204, 0.5)");
  });

  it("o destaque de texto no claro é cada canal × 0,65 arredondado (empates para cima)", () => {
    const d = (cor: string) => temaComCores(claro, "light", { light: { blu: cor } }).destaqueTexto;
    expect(d("#e8703a")).toBe("#974926");
    expect(d("#92400e")).toBe("#5f2a09");
    expect(d("#aabbcc")).toBe("#6f7a85");
    expect(d("#0a0a0a")).toBe("#070707");
    expect(d("#000000")).toBe("#000000");
    expect(d("#ffffff")).toBe("#a6a6a6");
  });

  it("um valor sem `#` ou com espaços à volta passa o `hexParaRgb` e entra normalizado", () => {
    // Diferença conhecida para a web (que escreve o texto tal e qual): só acontece com um valor
    // posto à mão na base de dados, porque o painel só grava cores da grelha.
    expect(coresEscolhidas({ dark: { blu: "f97316", grn: " #14B8A6 " } }, "dark")).toEqual({
      blu: "#f97316",
      grn: "#14b8a6",
    });
  });
});

describe("useTema e useModoTema com as cores da conta", () => {
  afterEach(async () => {
    // Os hooks ainda estão montados: repor as stores dentro de `act`.
    await act(async () => {
      useTemaEscolhidoStore.setState({ tema: "terracota" });
      useCfgStore.setState({ cfg: CONFIG_PADRAO });
    });
  });
  /** Desenha o hook, lê o valor e desmonta (para mudar as stores a seguir sem desenhos pendentes). */
  async function ler<T>(hook: () => T): Promise<T> {
    const { result, unmount } = await renderHook(hook);
    const valor = result.current;
    await unmount();
    return valor;
  }
  const comCores = (coresApp: unknown) =>
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, coresApp } as typeof CONFIG_PADRAO });
  const escolher = (tema: NomeTema) => useTemaEscolhidoStore.setState({ tema });

  it("sem cores é o MESMO objeto de sempre (claro ou escuro)", async () => {
    mockEsquema.mockReturnValue(null);
    escolher("terracota-escura");
    expect(await ler(() => useTema())).toBe(escuro);
    escolher("terracota");
    expect(await ler(() => useTema())).toBe(claro);
  });

  it("o Terracota claro lê `coresApp.light` e o escuro lê `coresApp.dark` (cada um ignora as do outro)", async () => {
    comCores({ dark: { blu: "#f97316" } });
    escolher("terracota-escura");
    expect((await ler(() => useTema())).destaque).toBe("#f97316");
    escolher("terracota");
    expect(await ler(() => useTema())).toBe(claro);
    comCores({ light: { blu: "#92400e" } });
    expect((await ler(() => useTema())).destaque).toBe("#92400e");
    escolher("terracota-escura");
    expect(await ler(() => useTema())).toBe(escuro);
  });

  it("o tema muda logo quando a store muda e volta ao padrão quando as cores saem", async () => {
    escolher("terracota-escura");
    const { result } = await renderHook(() => useTema());
    expect(result.current).toBe(escuro);
    await act(async () => comCores({ dark: { verde: "x", grn: "#14b8a6" } }));
    expect(result.current.verde).toBe("#14b8a6");
    await act(async () => comCores(undefined));
    expect(result.current).toBe(escuro);
  });

  it("não cria um tema novo a cada desenho", async () => {
    comCores({ dark: { blu: "#f97316" } });
    escolher("terracota-escura");
    const { result, rerender } = await renderHook(() => useTema());
    const antes = result.current;
    await rerender({});
    expect(result.current).toBe(antes);
  });

  it("useModoTema é o modo do tema, com as cores da conta ou sem elas, e não o do aparelho", async () => {
    mockEsquema.mockReturnValue("dark");
    escolher("terracota");
    expect(await ler(() => useModoTema())).toBe("light");
    escolher("terracota-escura");
    mockEsquema.mockReturnValue("light");
    expect(await ler(() => useModoTema())).toBe("dark");
    comCores({ dark: { blu: "#f97316" } });
    expect(await ler(() => useModoTema())).toBe("dark");
  });

  it("no modo demo segue o aparelho (Anel claro ou Anel laranja), mesmo com outro tema guardado", async () => {
    const demo = jest.spyOn(modoDemo, "demoLigado").mockReturnValue(true);
    escolher("ameixa");
    mockEsquema.mockReturnValue("light");
    expect(await ler(() => useNomeTema())).toBe("anel-claro");
    expect(await ler(() => useModoTema())).toBe("light");
    expect(await ler(() => useTema())).toBe(TEMAS["anel-claro"]);
    mockEsquema.mockReturnValue("dark");
    expect(await ler(() => useNomeTema())).toBe("anel-laranja");
    expect(await ler(() => useModoTema())).toBe("dark");
    demo.mockRestore();
  });
});

describe("V6: o degradê dos cartões de destaque nasce do acento", () => {
  it("sem escolha mantém o terracota", () => {
    expect(temaComCores(claro, "light", {})).toBe(claro);
    expect(claro.degrade).toEqual(["#c94e1a", "#b34314"]);
  });

  it.each([
    ["azul", "#3b82f6"],
    ["verde", "#16a34a"],
    ["terracota", "#e8703a"],
    ["amarelo", "#f2c14e"],
    ["branco", "#ffffff"],
  ])("texto branco com contraste 4,5:1 nas duas pontas (%s), claro e escuro", (_n, cor) => {
    for (const [base, modo] of [
      [claro, "light"],
      [escuro, "dark"],
    ] as const) {
      const t = temaComCores(base, modo, { [modo]: { blu: cor } });
      expect(t.degrade[0]).not.toBe(base.degrade[0]);
      for (const ponta of t.degrade) {
        expect(razaoContraste(ponta, t.sobreDegrade)).toBeGreaterThanOrEqual(4.5);
      }
      expect(t.sombraDestaque.shadowColor).toBe(t.degrade[1]);
    }
  });
});

describe("tokens da barra de abas (só da nativa)", () => {
  it.each([
    ["claro", claro],
    ["escuro", escuro],
  ])("%s tem sombraBarra e vidroBrilho", (_n, t) => {
    expect(t.sombraBarra).toContain("0 1px 2px");
    expect(t.vidroBrilho).toMatch(/^rgba\(/);
  });
});

describe("estiloBarraDeEstado", () => {
  it("tema escuro leva texto claro e tema claro leva texto escuro", () => {
    expect(estiloBarraDeEstado("dark")).toBe("light");
    expect(estiloBarraDeEstado("light")).toBe("dark");
  });
});

// Teste de toques 3: no escuro, os alertas de confirmação apareciam claros (seguiam o iPhone).
describe("useTemaNoSistema", () => {
  it("passa o modo do tema ao sistema (teclado, alertas, menus); só o demo devolve a decisão ao aparelho", async () => {
    const definir = jest.spyOn(Appearance, "setColorScheme").mockImplementation(() => {});
    useTemaEscolhidoStore.setState({ tema: "terracota-escura" });
    const { rerender } = await renderHook(() => useTemaNoSistema());
    expect(definir).toHaveBeenLastCalledWith("dark");
    await act(async () => useTemaEscolhidoStore.setState({ tema: "ceu" }));
    await rerender({});
    expect(definir).toHaveBeenLastCalledWith("light");
    // Mesmo com o aparelho no outro modo, o tema decide.
    mockEsquema.mockReturnValue("dark");
    await rerender({});
    expect(definir).toHaveBeenLastCalledWith("light");

    const demo = jest.spyOn(modoDemo, "demoLigado").mockReturnValue(true);
    await act(async () => useTemaEscolhidoStore.setState({ tema: "grafite" }));
    await rerender({});
    expect(definir).toHaveBeenLastCalledWith("unspecified");
    demo.mockRestore();
    definir.mockRestore();
  });
});

describe("os 12 temas", () => {
  afterEach(async () => {
    await act(async () => {
      useTemaEscolhidoStore.setState({ tema: "terracota" });
      useCfgStore.setState({ cfg: CONFIG_PADRAO });
    });
  });
  const nomes = Object.keys(TEMAS) as NomeTema[];

  it("são os 12 de Definições, com o mesmo modo, pela ordem (claros primeiro)", () => {
    expect(nomes).toEqual(OPCOES_TEMA_CORES.map((o) => o.valor));
    expect(nomes).toHaveLength(12);
    for (const o of OPCOES_TEMA_CORES) expect(TEMAS[o.valor].modo).toBe(o.modo);
  });

  it("pelo menos 40 % dos temas são claros (seis de doze)", () => {
    const claros = nomes.filter((n) => TEMAS[n].modo === "claro");
    expect(claros.length / nomes.length).toBeGreaterThanOrEqual(0.4);
    expect(claros).toHaveLength(6);
  });

  it("o `modo` é coerente com a luminância do fundo", () => {
    for (const nome of nomes) {
      const luz = razaoContraste(TEMAS[nome].fundo, "#000000");
      // Claro: o fundo é mais claro do que o cinzento médio; escuro: mais escuro.
      if (TEMAS[nome].modo === "claro") expect(luz).toBeGreaterThan(6);
      else expect(luz).toBeLessThan(6);
    }
  });

  it("sem escolha guardada a app abre no Anel laranja", async () => {
    mockEsquema.mockReturnValue("light");
    useTemaEscolhidoStore.setState({ tema: TEMA_POR_OMISSAO });
    expect((await renderHook(() => useTema())).result.current).toBe(TEMAS["anel-laranja"]);
  });

  it("o Terracota claro e o escuro são os de sempre, com os mesmos objetos", () => {
    expect(TEMAS.terracota).toBe(claro);
    expect(TEMAS["terracota-escura"]).toBe(escuro);
    expect(temaBase("terracota")).toBe(claro);
    expect(temaBase("terracota-escura")).toBe(escuro);
    expect(terracotaDoModo("light")).toBe(claro);
    expect(terracotaDoModo("dark")).toBe(escuro);
  });

  it("todos os temas têm as mesmas chaves que o Terracota", () => {
    for (const t of Object.values(TEMAS)) {
      expect(Object.keys(t).sort()).toEqual(Object.keys(claro).sort());
    }
  });

  it("fora dos dois Terracota as cores da conta não mudam nada (e ficam guardadas)", async () => {
    const coresApp = { light: { blu: "#f97316" }, dark: { blu: "#f97316" } };
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, coresApp } as typeof CONFIG_PADRAO });
    for (const nome of nomes.filter((n) => n !== "terracota" && n !== "terracota-escura")) {
      useTemaEscolhidoStore.setState({ tema: nome });
      const { result, unmount } = await renderHook(() => useTema());
      expect(result.current).toBe(TEMAS[nome]);
      expect(temaComCoresDaConta(nome, coresApp)).toBe(TEMAS[nome]);
      await unmount();
    }
    for (const nome of ["terracota", "terracota-escura"] as const) {
      useTemaEscolhidoStore.setState({ tema: nome });
      expect((await renderHook(() => useTema())).result.current.destaque).toBe("#f97316");
    }
    expect(useCfgStore.getState().cfg.coresApp).toEqual(coresApp);
  });

  it("trocar de tema muda as cores na hora", async () => {
    useTemaEscolhidoStore.setState({ tema: "terracota-escura" });
    const { result } = await renderHook(() => useTema());
    expect(result.current).toBe(escuro);
    await act(async () => useTemaEscolhidoStore.setState({ tema: "noite-azul" }));
    expect(result.current).toBe(TEMAS["noite-azul"]);
  });

  it("todos os temas têm contornoBotao transparente; só o Anel claro e o Terracota claro têm acento próprio nos gráficos", () => {
    const acentoProprio: Partial<Record<NomeTema, string>> = {
      "anel-claro": "#de6f0a",
      terracota: "#d8642f",
    };
    for (const [nome, t] of Object.entries(TEMAS) as [NomeTema, Tema][]) {
      expect(t.contornoBotao).toBe("transparent");
      expect(t.acentoGrafico).toBe(acentoProprio[nome] ?? t.destaque);
    }
  });

  it("barra e botão usam a identidade cromática de cada tema (só Papel e tinta e Grafite são monocromáticos)", () => {
    for (const [nome, t] of Object.entries(TEMAS) as [NomeTema, Tema][]) {
      if (nome === "papel-e-tinta" || nome === "grafite") {
        expect(t.abaAtiva).toBe(t.destaque);
        expect(t.botao).toBe(t.destaque);
      } else if (nome === "terracota" || nome === "anel-claro") {
        expect(t.abaAtiva).toBe(nome === "terracota" ? "#b84718" : "#b4570a");
        expect(t.sobreAbaAtiva).toBe("#ffffff");
        expect(t.botao).toBe(t.abaAtiva);
        expect(t.sobreBotao).toBe("#ffffff");
      } else if (t.modo === "claro") {
        expect(t.abaAtiva).toBe(t.degrade[0]);
        expect(t.sobreAbaAtiva).toBe("#ffffff");
        expect(t.botao).toBe(t.destaque);
      } else {
        expect(t.abaAtiva).toBe(t.destaque);
        expect(t.sobreAbaAtiva).toBe(t.sobreDestaque);
        expect(t.botao).toBe(t.destaque);
        expect(t.sobreBotao).toBe(t.sobreDestaque);
      }
    }
  });

  it("Petróleo e Ameixa escolhem-se pela loja", async () => {
    for (const nome of ["petroleo", "ameixa"] as const) {
      await act(async () => useTemaEscolhidoStore.setState({ tema: nome }));
      const { result } = await renderHook(() => useTema());
      expect(result.current).toBe(TEMAS[nome]);
      expect(temaBase(nome)).toBe(TEMAS[nome]);
    }
  });

  it("o Papel e tinta e o Grafite não têm manchas nem sombra nos cartões, mas a barra mantém o vidro", () => {
    for (const t of [TEMAS["papel-e-tinta"], TEMAS.grafite]) {
      expect(new Set(t.fundoMesh)).toEqual(new Set([t.fundo]));
      expect(t.sombraCartao.shadowOpacity).toBe(0);
      expect(t.sombraBarra).toContain("0 1px 2px");
      expect(t.vidroBrilho).toMatch(/^rgba\(/);
    }
    expect(TEMAS["papel-e-tinta"].fundo).toBe("#d0cfc8");
    expect(TEMAS.grafite.fundo).toBe("#333435");
  });
});
