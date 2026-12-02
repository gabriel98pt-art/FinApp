import { Appearance } from "react-native";
import { flushPersistencia, storageDosEspelhos } from "./substitutos/persistenciaAdiada.native";
import {
  CHAVE_TEMA_ESCOLHIDO,
  mapearTemaAntigo,
  OPCOES_TEMA_CORES,
  TEMA_POR_OMISSAO,
  useTemaEscolhidoStore,
  type NomeTema,
} from "./temaEscolhido";

const CHAVE_MODO_ANTIGO = "finapp-tema";

afterEach(() => {
  useTemaEscolhidoStore.setState({ tema: TEMA_POR_OMISSAO });
  storageDosEspelhos.removeItem(CHAVE_MODO_ANTIGO);
  storageDosEspelhos.removeItem(CHAVE_TEMA_ESCOLHIDO);
  jest.restoreAllMocks();
});

describe("tema escolhido", () => {
  it("por omissão é o Anel laranja", () => {
    expect(TEMA_POR_OMISSAO).toBe("anel-laranja");
    expect(useTemaEscolhidoStore.getState().tema).toBe("anel-laranja");
  });

  it("oferece os 12 temas, com nome e modo, os claros primeiro", () => {
    expect(OPCOES_TEMA_CORES.map((o) => [o.rotulo, o.modo])).toEqual([
      ["Anel claro", "claro"],
      ["Terracota", "claro"],
      ["Céu", "claro"],
      ["Papel e tinta", "claro"],
      ["Menta", "claro"],
      ["Lavanda", "claro"],
      ["Anel laranja", "escuro"],
      ["Terracota escura", "escuro"],
      ["Noite azul", "escuro"],
      ["Grafite", "escuro"],
      ["Petróleo", "escuro"],
      ["Ameixa", "escuro"],
    ]);
  });

  it("fica no armazém do aparelho sob a sua chave, com a versão 1, e volta ao abrir", async () => {
    useTemaEscolhidoStore.getState().definirTema("noite-azul");
    flushPersistencia();
    const guardado = storageDosEspelhos.getItem(CHAVE_TEMA_ESCOLHIDO);
    expect(guardado).toContain("noite-azul");
    expect(JSON.parse(guardado ?? "{}").version).toBe(1);
    storageDosEspelhos.setItem(CHAVE_TEMA_ESCOLHIDO, '{"state":{"tema":"grafite"},"version":1}');
    await useTemaEscolhidoStore.persist.rehydrate();
    expect(useTemaEscolhidoStore.getState().tema).toBe("grafite");
  });

  it("um valor desconhecido lido do aparelho conta como o de omissão", () => {
    const merge = useTemaEscolhidoStore.persist.getOptions().merge!;
    const atual = { ...useTemaEscolhidoStore.getState(), tema: TEMA_POR_OMISSAO };
    expect(merge({ tema: "roxo-neon" }, atual).tema).toBe("anel-laranja");
    expect(merge(undefined, atual).tema).toBe("anel-laranja");
    for (const o of OPCOES_TEMA_CORES) expect(merge({ tema: o.valor }, atual).tema).toBe(o.valor);
  });
});

/** O mapa do documento `temas-12-modo-fixo.md`: id antigo, no modo claro e no escuro. */
const MAPA: [string, NomeTema, NomeTema][] = [
  ["anel-laranja", "anel-claro", "anel-laranja"],
  ["terracota", "terracota", "terracota-escura"],
  ["noite-azul", "ceu", "noite-azul"],
  ["papel-e-tinta", "papel-e-tinta", "grafite"],
  ["petroleo", "menta", "petroleo"],
  ["ameixa", "lavanda", "ameixa"],
];

describe("mapearTemaAntigo", () => {
  it.each(MAPA)("%s: claro vira %s, escuro vira %s", (id, claro, escuro) => {
    expect(mapearTemaAntigo(id, "light")).toBe(claro);
    expect(mapearTemaAntigo(id, "dark")).toBe(escuro);
  });

  it("um id desconhecido (ou que não é texto) volta ao Anel laranja, nos dois modos", () => {
    for (const lixo of ["roxo-neon", "", "__proto__", "toString", 7, null, undefined, {}]) {
      expect(mapearTemaAntigo(lixo, "light")).toBe("anel-laranja");
      expect(mapearTemaAntigo(lixo, "dark")).toBe("anel-laranja");
    }
  });

  it("migrar duas vezes dá o mesmo resultado", () => {
    for (const [id] of MAPA) {
      for (const modo of ["light", "dark"] as const) {
        const uma = mapearTemaAntigo(id, modo);
        expect(mapearTemaAntigo(uma, modo)).toBe(uma);
      }
    }
  });
});

describe("migração do que estava guardado antes (versão 0)", () => {
  /** Guarda o que a versão antiga deixou no aparelho e deixa a store lê-lo. */
  async function abrirComAntigo(tema: string, modoAntigo: string | null) {
    if (modoAntigo !== null) {
      storageDosEspelhos.setItem(
        CHAVE_MODO_ANTIGO,
        modoAntigo.startsWith("{") ? modoAntigo : `{"state":{"theme":"${modoAntigo}"},"version":0}`,
      );
    }
    storageDosEspelhos.setItem(CHAVE_TEMA_ESCOLHIDO, `{"state":{"tema":"${tema}"},"version":0}`);
    await useTemaEscolhidoStore.persist.rehydrate();
    return useTemaEscolhidoStore.getState().tema;
  }

  it.each(MAPA)(
    "%s: com o modo antigo claro/escuro dá o tema do documento",
    async (id, claro, escuro) => {
      expect(await abrirComAntigo(id, "light")).toBe(claro);
      expect(await abrirComAntigo(id, "dark")).toBe(escuro);
    },
  );

  it("«sistema» segue o aparelho na altura de migrar", async () => {
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue("light");
    expect(await abrirComAntigo("noite-azul", "system")).toBe("ceu");
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue("dark");
    expect(await abrirComAntigo("noite-azul", "system")).toBe("noite-azul");
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue(null);
    expect(await abrirComAntigo("noite-azul", "system")).toBe("ceu");
  });

  it("um modo antigo ilegível (texto estragado, sem o campo ou de outro tipo) segue o aparelho", async () => {
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue("light");
    for (const lixo of [
      "isto não é json",
      "{}",
      '{"state":{"theme":7}}',
      '{"state":null}',
      "null",
    ]) {
      expect(await abrirComAntigo("ameixa", lixo)).toBe("lavanda");
    }
  });

  it("sem modo antigo guardado conta o de omissão do `themeStore` (escuro)", async () => {
    jest.spyOn(Appearance, "getColorScheme").mockReturnValue("light");
    expect(await abrirComAntigo("petroleo", null)).toBe("petroleo");
  });

  it("um id desconhecido guardado antes volta ao Anel laranja", async () => {
    expect(await abrirComAntigo("roxo-neon", "light")).toBe("anel-laranja");
  });

  it("migra uma só vez: guardado na versão 1, abrir de novo (mesmo com o modo antigo mudado) não mexe", async () => {
    expect(await abrirComAntigo("terracota", "dark")).toBe("terracota-escura");
    flushPersistencia();
    expect(JSON.parse(storageDosEspelhos.getItem(CHAVE_TEMA_ESCOLHIDO) ?? "{}")).toMatchObject({
      state: { tema: "terracota-escura" },
      version: 1,
    });
    // Se a migração corresse outra vez, o `terracota-escura` ficava como está; e o `terracota` novo
    // (claro) não pode ser lido como o antigo, que no escuro dava o escuro.
    storageDosEspelhos.setItem(CHAVE_MODO_ANTIGO, '{"state":{"theme":"dark"},"version":0}');
    storageDosEspelhos.setItem(CHAVE_TEMA_ESCOLHIDO, '{"state":{"tema":"terracota"},"version":1}');
    await useTemaEscolhidoStore.persist.rehydrate();
    expect(useTemaEscolhidoStore.getState().tema).toBe("terracota");
  });
});

describe("estado inicial sem nenhuma escolha guardada", () => {
  /** Abre a store de novo (como ao arrancar a app) com o que está no armazém. */
  function arrancar(modoAntigo: string | null, aparelho: "light" | "dark" = "light"): NomeTema {
    let tema: NomeTema = "anel-laranja";
    jest.isolateModules(() => {
      // O módulo do armazém e o `react-native` também são carregados de novo: o aparelho simula-se neles.
      jest
        .spyOn(
          jest.requireActual<typeof import("react-native")>("react-native").Appearance,
          "getColorScheme",
        )
        .mockReturnValue(aparelho);
      const { storageDosEspelhos: armazem } = jest.requireActual<
        typeof import("./substitutos/persistenciaAdiada.native")
      >("./substitutos/persistenciaAdiada.native");
      armazem.removeItem(CHAVE_TEMA_ESCOLHIDO);
      armazem.removeItem(CHAVE_MODO_ANTIGO);
      if (modoAntigo !== null) armazem.setItem(CHAVE_MODO_ANTIGO, modoAntigo);
      tema = jest
        .requireActual<typeof import("./temaEscolhido")>("./temaEscolhido")
        .useTemaEscolhidoStore.getState().tema;
    });
    return tema;
  }
  const guardado = (modo: string) => `{"state":{"theme":"${modo}"},"version":0}`;

  it("com o modo antigo claro, quem nunca escolheu um tema fica no Anel claro", () => {
    expect(arrancar(guardado("light"))).toBe("anel-claro");
  });

  it("com o modo antigo escuro, fica no Anel laranja", () => {
    expect(arrancar(guardado("dark"))).toBe("anel-laranja");
  });

  it("sem nada guardado conta o de omissão da loja antiga: escuro", () => {
    expect(arrancar(null, "light")).toBe("anel-laranja");
  });

  it("«sistema» (ou ilegível) segue o aparelho", () => {
    expect(arrancar(guardado("system"), "light")).toBe("anel-claro");
    expect(arrancar("lixo", "light")).toBe("anel-claro");
    expect(arrancar(guardado("system"), "dark")).toBe("anel-laranja");
  });
});
