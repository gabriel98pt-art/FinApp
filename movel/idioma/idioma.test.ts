import { act, renderHook } from "@testing-library/react-native";
import { NativeModules, Platform } from "react-native";
import {
  adaptarAoIdioma,
  idiomaEfetivoAgora,
  linguasDoAparelho,
  resolverIdioma,
  useIdioma,
  useIdiomaStore,
} from "./idioma";

const definirApple = (linguas: unknown) => {
  NativeModules.SettingsManager = { settings: { AppleLanguages: linguas } };
};

beforeEach(() => {
  useIdiomaStore.setState({ preferencia: "automatico" });
  Platform.OS = "ios";
  definirApple(["pt-PT"]);
});

describe("resolverIdioma", () => {
  it("a escolha manual manda", () => {
    expect(resolverIdioma("pt-PT", ["pt-BR"])).toBe("pt-PT");
    expect(resolverIdioma("pt-BR", ["en-US"])).toBe("pt-BR");
  });

  it("Automático só vai para PT-BR se o aparelho disser claramente pt-BR", () => {
    expect(resolverIdioma("automatico", ["pt-BR", "en"])).toBe("pt-BR");
    expect(resolverIdioma("automatico", ["pt_BR"])).toBe("pt-BR");
    expect(resolverIdioma("automatico", ["pt-PT"])).toBe("pt-PT");
    expect(resolverIdioma("automatico", ["pt"])).toBe("pt-PT");
    expect(resolverIdioma("automatico", ["en-US", "pt-BR"])).toBe("pt-PT");
    expect(resolverIdioma("automatico", [])).toBe("pt-PT");
  });
});

describe("linguasDoAparelho", () => {
  it("no iOS lê as línguas preferidas do sistema", () => {
    definirApple(["pt-BR", "en-US"]);
    expect(linguasDoAparelho()).toEqual(["pt-BR", "en-US"]);
  });

  it("sem esse módulo cai no Intl", () => {
    NativeModules.SettingsManager = undefined;
    expect(linguasDoAparelho()).toHaveLength(1);
  });

  it("um valor inesperado não rebenta", () => {
    definirApple([1, 2]);
    expect(linguasDoAparelho()).toHaveLength(1);
  });
});

describe("useIdioma", () => {
  it("por omissão é Automático e, com o aparelho em pt-PT, PT-PT", async () => {
    const { result } = await renderHook(() => useIdioma());
    expect(result.current.preferencia).toBe("automatico");
    expect(result.current.efetivo).toBe("pt-PT");
    expect(result.current.adaptar("Guardar")).toBe("Guardar");
  });

  it("Automático com o aparelho em pt-BR adapta", async () => {
    definirApple(["pt-BR"]);
    const { result } = await renderHook(() => useIdioma());
    expect(result.current.efetivo).toBe("pt-BR");
    expect(result.current.adaptar("Guardar")).toBe("Salvar");
  });

  it("mudar o idioma atualiza na hora, sem reiniciar", async () => {
    const { result } = await renderHook(() => useIdioma());
    await act(async () => result.current.definir("pt-BR"));
    expect(result.current.efetivo).toBe("pt-BR");
    expect(useIdiomaStore.getState().preferencia).toBe("pt-BR");
    expect(idiomaEfetivoAgora()).toBe("pt-BR");
    expect(adaptarAoIdioma("Registo")).toBe("Registro");
    await act(async () => result.current.definir("pt-PT"));
    expect(adaptarAoIdioma("Registo")).toBe("Registo");
  });
});

describe("preferência guardada", () => {
  it("fica no armazém local sob a chave do idioma e um valor estragado volta ao Automático", async () => {
    useIdiomaStore.getState().definirIdioma("pt-BR");
    await useIdiomaStore.persist.rehydrate();
    expect(useIdiomaStore.getState().preferencia).toBe("pt-BR");
    expect(useIdiomaStore.persist.getOptions().name).toBe("finapp-idioma");
    const merge = useIdiomaStore.persist.getOptions().merge!;
    const atual = useIdiomaStore.getState();
    expect(merge({ preferencia: "klingon" }, atual).preferencia).toBe("pt-BR");
    expect(merge(undefined, { ...atual, preferencia: "automatico" }).preferencia).toBe(
      "automatico",
    );
  });
});
