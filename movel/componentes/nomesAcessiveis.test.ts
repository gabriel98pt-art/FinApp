import { CORES_GRELHA_FONTE } from "@partilhado/utils/dados/montarDefinicoes";
import { ICONES_CATEGORIA } from "./iconesCategoria";
import { nomeDaCor, nomeDoIcone } from "./nomesAcessiveis";

describe("nomesAcessiveis", () => {
  it("toda a cor das grelhas tem um nome só dela, sem hex", () => {
    const nomes = CORES_GRELHA_FONTE.map(nomeDaCor);
    expect(nomes).not.toContain("cor personalizada");
    expect(new Set(nomes).size).toBe(nomes.length);
    nomes.forEach((n) => expect(n).not.toMatch(/#/));
  });

  it("alguns nomes de cor concretos, em qualquer caixa", () => {
    expect(nomeDaCor("#ef4444")).toBe("vermelho");
    expect(nomeDaCor("#C2410C")).toBe("terracota");
    expect(nomeDaCor("#22c55e")).toBe("verde");
  });

  it("uma cor fora das grelhas lê-se «cor personalizada»", () => {
    expect(nomeDaCor("#123456")).toBe("cor personalizada");
  });

  it("todo o ícone da grelha tem um nome em português que não é o id", () => {
    const nomes = ICONES_CATEGORIA.map((i) => nomeDoIcone(i.id));
    expect(nomes).not.toContain("ícone");
    expect(new Set(nomes).size).toBe(nomes.length);
    // Os ids em inglês que se leem iguais em português («hospital», «Wi-Fi») são a exceção.
    ICONES_CATEGORIA.filter((i) => !["wifi", "hospital"].includes(i.id)).forEach((i) =>
      expect(nomeDoIcone(i.id).toLowerCase()).not.toBe(i.id),
    );
  });

  it("alguns nomes de ícone concretos e o desconhecido", () => {
    expect(nomeDoIcone("fuel")).toBe("combustível");
    expect(nomeDoIcone("piggy-bank")).toBe("mealheiro");
    expect(nomeDoIcone("nao-existe")).toBe("ícone");
  });
});
