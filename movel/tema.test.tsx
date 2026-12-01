import { act, renderHook } from "@testing-library/react-native";
import { Appearance, useColorScheme } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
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
  useModoTema,
  useTema,
  useTemaNoSistema,
  type Tema,
} from "./tema";

import { TEMA_POR_OMISSAO, useTemaEscolhidoStore } from "./temaEscolhido";

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({ default: jest.fn() }));

// Os casos abaixo são do Terracota (`claro` e `escuro`), o único tema com as cores da conta. O tema
// de omissão e os outros três têm o seu bloco no fim.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

const mockEsquema = jest.mocked(useColorScheme);

describe("useTema", () => {
  it("claro quando a escolha é sistema e o aparelho não diz nada", async () => {
    mockEsquema.mockReturnValue(null);
    useThemeStore.setState({ theme: "system" });
    expect((await renderHook(() => useTema())).result.current).toBe(claro);
  });

  it("escuro quando o aparelho está em escuro", async () => {
    mockEsquema.mockReturnValue("dark");
    useThemeStore.setState({ theme: "system" });
    expect((await renderHook(() => useTema())).result.current).toBe(escuro);
  });

  it("a escolha manual manda sobre o aparelho", async () => {
    mockEsquema.mockReturnValue("dark");
    useThemeStore.setState({ theme: "light" });
    expect((await renderHook(() => useTema())).result.current).toBe(claro);
    useThemeStore.setState({ theme: "system" });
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

describe("os padrões da prova de paridade são os do tema", () => {
  it("PADRAO_ESCURO e PADRAO_CLARO, escritos à mão, são os de `escuro` e `claro`", () => {
    expect(acentos(escuro)).toEqual(PADRAO_ESCURO);
    expect(acentos(claro)).toEqual(PADRAO_CLARO);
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
    expect(acentos(tema)).toEqual(c.esperado);
    if (c.mesmoBase) expect(tema).toBe(base);
    // O resto do tema não muda (como na web): o `--on-blu`, os gradientes e os `--soft-*`.
    for (const k of Object.keys(base) as (keyof Tema)[]) {
      // O degradê e a sua sombra seguem o acento (V6): têm teste próprio mais abaixo.
      if (k === "degrade" || k === "sombraDestaque") continue;
      // Com um destaque escolhido, o acento dos gráficos passa a ser esse destaque.
      if (k === "acentoGrafico") {
        const escolhido = coresEscolhidas(c.bruto, c.modo).blu;
        expect(tema.acentoGrafico).toBe(escolhido ?? base.acentoGrafico);
        continue;
      }
      if (!CAMPOS.includes(k as keyof AcentosEsperados)) expect(tema[k]).toBe(base[k]);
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
      useThemeStore.setState({ theme: "system" });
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

  it("sem cores é o MESMO objeto de sempre (claro ou escuro)", async () => {
    mockEsquema.mockReturnValue(null);
    useThemeStore.setState({ theme: "dark" });
    expect(await ler(() => useTema())).toBe(escuro);
    useThemeStore.setState({ theme: "light" });
    expect(await ler(() => useTema())).toBe(claro);
  });

  it("com cores do escuro, o escuro muda e o claro fica intocado", async () => {
    comCores({ dark: { blu: "#f97316" } });
    useThemeStore.setState({ theme: "dark" });
    expect((await ler(() => useTema())).destaque).toBe("#f97316");
    useThemeStore.setState({ theme: "light" });
    expect(await ler(() => useTema())).toBe(claro);
  });

  it("o tema muda logo quando a store muda e volta ao padrão quando as cores saem", async () => {
    useThemeStore.setState({ theme: "dark" });
    const { result } = await renderHook(() => useTema());
    expect(result.current).toBe(escuro);
    await act(async () => comCores({ dark: { verde: "x", grn: "#14b8a6" } }));
    expect(result.current.verde).toBe("#14b8a6");
    await act(async () => comCores(undefined));
    expect(result.current).toBe(escuro);
  });

  it("não cria um tema novo a cada desenho", async () => {
    comCores({ dark: { blu: "#f97316" } });
    useThemeStore.setState({ theme: "dark" });
    const { result, rerender } = await renderHook(() => useTema());
    const antes = result.current;
    await rerender({});
    expect(result.current).toBe(antes);
  });

  it("useModoTema diz o modo, com as cores da conta ou sem elas", async () => {
    mockEsquema.mockReturnValue("dark");
    useThemeStore.setState({ theme: "system" });
    expect(await ler(() => useModoTema())).toBe("dark");
    comCores({ dark: { blu: "#f97316" } });
    expect(await ler(() => useModoTema())).toBe("dark");
    useThemeStore.setState({ theme: "light" });
    expect(await ler(() => useModoTema())).toBe("light");
  });

  it("no modo demo segue o aparelho, mesmo com um tema guardado no telemóvel", async () => {
    const demo = jest.spyOn(modoDemo, "demoLigado").mockReturnValue(true);
    mockEsquema.mockReturnValue("light");
    useThemeStore.setState({ theme: "dark" });
    expect(await ler(() => useModoTema())).toBe("light");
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
  it("passa a escolha da app ao sistema; sistema e demo devolvem a decisão ao aparelho", async () => {
    const definir = jest.spyOn(Appearance, "setColorScheme").mockImplementation(() => {});
    useThemeStore.setState({ theme: "dark" });
    const { rerender } = await renderHook(() => useTemaNoSistema());
    expect(definir).toHaveBeenLastCalledWith("dark");
    await act(async () => useThemeStore.setState({ theme: "light" }));
    await rerender({});
    expect(definir).toHaveBeenLastCalledWith("light");
    await act(async () => useThemeStore.setState({ theme: "system" }));
    await rerender({});
    expect(definir).toHaveBeenLastCalledWith("unspecified");

    const demo = jest.spyOn(modoDemo, "demoLigado").mockReturnValue(true);
    await act(async () => useThemeStore.setState({ theme: "dark" }));
    await rerender({});
    expect(definir).toHaveBeenLastCalledWith("unspecified");
    demo.mockRestore();
    definir.mockRestore();
  });
});

describe("os 6 temas", () => {
  afterEach(async () => {
    await act(async () => {
      useThemeStore.setState({ theme: "system" });
      useCfgStore.setState({ cfg: CONFIG_PADRAO });
    });
  });

  it("sem escolha guardada a app abre no Anel laranja", async () => {
    mockEsquema.mockReturnValue("dark");
    useThemeStore.setState({ theme: "system" });
    useTemaEscolhidoStore.setState({ tema: TEMA_POR_OMISSAO });
    expect((await renderHook(() => useTema())).result.current).toBe(TEMAS["anel-laranja"].escuro);
  });

  it("o Terracota é o tema de sempre, com os mesmos objetos", () => {
    expect(TEMAS.terracota).toEqual({ claro, escuro });
    expect(temaBase("light", "terracota")).toBe(claro);
    expect(temaBase("dark", "terracota")).toBe(escuro);
  });

  it("todos os temas, em claro e escuro, têm as mesmas chaves que o Terracota", () => {
    for (const par of Object.values(TEMAS)) {
      expect(Object.keys(par.claro).sort()).toEqual(Object.keys(claro).sort());
      expect(Object.keys(par.escuro).sort()).toEqual(Object.keys(claro).sort());
    }
  });

  it("fora do Terracota as cores da conta não mudam nada (e ficam guardadas)", async () => {
    const coresApp = { light: { blu: "#f97316" }, dark: { blu: "#f97316" } };
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, coresApp } as typeof CONFIG_PADRAO });
    useThemeStore.setState({ theme: "light" });
    for (const nome of ["anel-laranja", "noite-azul", "papel-e-tinta"] as const) {
      useTemaEscolhidoStore.setState({ tema: nome });
      const { result, unmount } = await renderHook(() => useTema());
      expect(result.current).toBe(TEMAS[nome].claro);
      await unmount();
    }
    useTemaEscolhidoStore.setState({ tema: "terracota" });
    expect((await renderHook(() => useTema())).result.current.destaque).toBe("#f97316");
    expect(useCfgStore.getState().cfg.coresApp).toEqual(coresApp);
  });

  it("trocar de tema muda as cores na hora", async () => {
    useThemeStore.setState({ theme: "dark" });
    const { result } = await renderHook(() => useTema());
    expect(result.current).toBe(escuro);
    await act(async () => useTemaEscolhidoStore.setState({ tema: "noite-azul" }));
    expect(result.current).toBe(TEMAS["noite-azul"].escuro);
  });

  it("só o Anel laranja claro tem contorno no botão; só ele e o Terracota claro, acento próprio nos gráficos", () => {
    const acentoProprio: Record<string, string> = {
      "anel-laranja claro": "#de6f0a",
      "terracota claro": "#e16d38",
    };
    for (const [nome, par] of Object.entries(TEMAS)) {
      for (const [modo, t] of Object.entries(par)) {
        const chave = `${nome} ${modo}`;
        expect(t.contornoBotao).toBe(chave === "anel-laranja claro" ? "#b4570a" : "transparent");
        expect(t.acentoGrafico).toBe(acentoProprio[chave] ?? t.destaque);
      }
    }
  });

  it("o botão primário usa o acento no Noite azul e no Anel laranja", () => {
    for (const nome of ["noite-azul", "anel-laranja"] as const) {
      expect(TEMAS[nome].claro.botao).toBe(TEMAS[nome].claro.destaque);
      expect(TEMAS[nome].escuro.botao).toBe(TEMAS[nome].escuro.destaque);
    }
    expect(TEMAS["anel-laranja"].claro.sobreBotao).toBe("#0a1622");
  });

  it("Petróleo e Ameixa existem em claro e escuro e escolhem-se pela loja; só a Ameixa tem o roxo azul", async () => {
    useThemeStore.setState({ theme: "light" });
    for (const nome of ["petroleo", "ameixa"] as const) {
      await act(async () => useTemaEscolhidoStore.setState({ tema: nome }));
      const { result } = await renderHook(() => useTema());
      expect(result.current).toBe(TEMAS[nome].claro);
      expect(temaBase("dark", nome)).toBe(TEMAS[nome].escuro);
    }
    expect(TEMAS.ameixa.claro.roxo).toBe("#1c5fc0");
    expect(TEMAS.ameixa.escuro.roxo).toBe("#60a6fc");
    expect(TEMAS.petroleo.claro.roxo).toBe(claro.roxo);
  });

  it("o botão primário dos 3 temas novos é o próprio destaque; o Papel e tinta escuro é carvão claro (#292a2b)", () => {
    for (const nome of ["petroleo", "ameixa", "papel-e-tinta"] as const) {
      expect(TEMAS[nome].claro.botao).toBe(TEMAS[nome].claro.destaque);
      expect(TEMAS[nome].escuro.botao).toBe(TEMAS[nome].escuro.destaque);
    }
    expect(TEMAS["papel-e-tinta"].escuro.fundo).toBe("#292a2b");
  });

  it("o Papel e tinta não tem manchas nem sombra nos cartões, mas a barra mantém o vidro", () => {
    for (const t of Object.values(TEMAS["papel-e-tinta"])) {
      expect(new Set(t.fundoMesh)).toEqual(new Set([t.fundo]));
      expect(t.sombraCartao.shadowOpacity).toBe(0);
      expect(t.sombraBarra).toContain("0 1px 2px");
      expect(t.vidroBrilho).toMatch(/^rgba\(/);
    }
  });
});
