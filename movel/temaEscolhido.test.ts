import { flushPersistencia, storageDosEspelhos } from "./substitutos/persistenciaAdiada.native";
import {
  CHAVE_TEMA_ESCOLHIDO,
  OPCOES_TEMA_CORES,
  TEMA_POR_OMISSAO,
  useTemaEscolhidoStore,
} from "./temaEscolhido";

afterEach(() => useTemaEscolhidoStore.setState({ tema: TEMA_POR_OMISSAO }));

describe("tema escolhido", () => {
  it("por omissão é o Anel laranja", () => {
    expect(TEMA_POR_OMISSAO).toBe("anel-laranja");
    expect(useTemaEscolhidoStore.getState().tema).toBe("anel-laranja");
  });

  it("oferece os 6 temas, com nome", () => {
    expect(OPCOES_TEMA_CORES.map((o) => o.rotulo)).toEqual([
      "Anel laranja",
      "Terracota",
      "Noite azul",
      "Papel e tinta",
      "Petróleo",
      "Ameixa",
    ]);
  });

  it("fica no armazém do aparelho sob a sua chave e volta ao abrir", async () => {
    useTemaEscolhidoStore.getState().definirTema("noite-azul");
    flushPersistencia();
    expect(storageDosEspelhos.getItem(CHAVE_TEMA_ESCOLHIDO)).toContain("noite-azul");
    storageDosEspelhos.setItem(
      CHAVE_TEMA_ESCOLHIDO,
      '{"state":{"tema":"papel-e-tinta"},"version":0}',
    );
    await useTemaEscolhidoStore.persist.rehydrate();
    expect(useTemaEscolhidoStore.getState().tema).toBe("papel-e-tinta");
  });

  it("um valor desconhecido lido do aparelho conta como o de omissão", () => {
    const merge = useTemaEscolhidoStore.persist.getOptions().merge!;
    const atual = { ...useTemaEscolhidoStore.getState(), tema: TEMA_POR_OMISSAO };
    expect(merge({ tema: "roxo-neon" }, atual).tema).toBe("anel-laranja");
    expect(merge(undefined, atual).tema).toBe("anel-laranja");
    expect(merge({ tema: "papel-e-tinta" }, atual).tema).toBe("papel-e-tinta");
    expect(merge({ tema: "petroleo" }, atual).tema).toBe("petroleo");
    expect(merge({ tema: "ameixa" }, atual).tema).toBe("ameixa");
  });
});
