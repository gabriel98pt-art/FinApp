import { ABAS as ABAS_WEB } from "@partilhado/constants/abas";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import {
  ABAS,
  ABAS_MENU_MAIS,
  NAV_DIREITA,
  NAV_ESQUERDA,
  ORIGEM_DA_SUBPAGINA,
  ROTAS_COM_MES,
  ROTAS_SUBPAGINA,
  abasDoMais,
} from "./abas";

describe("abas da app nativa", () => {
  // O TVDE saiu da nativa (tem app própria); a web, congelada, ainda o tem.
  const semTvde = <T extends { id: string }>(abas: T[]) => abas.filter((a) => a.id !== "tvde");

  it("mantém os mesmos ids e ordem da web, sem o TVDE, com títulos do Control Fin 2.0", () => {
    expect(ABAS.map((a) => a.id)).toEqual(semTvde(ABAS_WEB).map((a) => a.id));
    expect(ABAS.find((a) => a.id === "despesas")?.titulo).toBe("Extrato");
    expect(ABAS.find((a) => a.id === "cartoes")?.titulo).toBe("Carteira");
    expect(ABAS.find((a) => a.id === "planejamento")?.titulo).toBe("Planear");
  });

  it("a barra fixa tem Início, Extrato, o «+» ao centro, Carteira e Planear", () => {
    expect([...NAV_ESQUERDA, ...NAV_DIREITA].map((a) => a.id)).toEqual([
      "inicio",
      "despesas",
      "cartoes",
      "planejamento",
    ]);
  });

  it("os destinos secundários (Análise e Veículo) respeitam o módulo Veículo", () => {
    expect(ABAS_MENU_MAIS.map((a) => a.id)).toEqual(["analise", "veiculo"]);
    const ids = (c: { showVeiculo: boolean }) => abasDoMais(c).map((a) => a.id);
    expect(ids({ showVeiculo: true })).toEqual(["analise", "veiculo"]);
    expect(ids({ showVeiculo: false })).toEqual(["analise"]);
    // A conta nova nasce com o Veículo ligado.
    expect(ids(CONFIG_PADRAO)).toContain("veiculo");
  });

  it("Veículo e Análise são subpáginas ligadas às respetivas abas mãe", () => {
    expect(ROTAS_SUBPAGINA).toContain("veiculo");
    expect(ROTAS_SUBPAGINA).toContain("analise");
    expect(ORIGEM_DA_SUBPAGINA).toMatchObject({
      importar: "despesas",
      veiculo: "index",
      analise: "planeamento",
    });
  });

  it("o seletor de mês aparece nas mesmas rotas que na web, menos Definições", () => {
    expect(ROTAS_COM_MES).not.toContain("definicoes");
    expect(ROTAS_COM_MES).toContain("index");
  });
});
