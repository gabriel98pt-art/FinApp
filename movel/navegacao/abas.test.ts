import { ABAS as ABAS_WEB, ABAS_MENU_MAIS as MAIS_WEB } from "@partilhado/constants/abas";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { ABAS, ABAS_MENU_MAIS, NAV_DIREITA, NAV_ESQUERDA, ROTAS_COM_MES, abasDoMais } from "./abas";

describe("abas da app nativa", () => {
  it("têm o mesmo id, a mesma ordem e o mesmo título que na web", () => {
    expect(ABAS.map((a) => [a.id, a.titulo])).toEqual(
      ABAS_WEB.map((a) => [a.id, a.id === "planejamento" ? "Planeamento" : a.titulo]),
    );
  });

  it("o «Mais» tem as mesmas abas e a mesma ordem que na web", () => {
    expect(ABAS_MENU_MAIS.map((a) => a.id)).toEqual(MAIS_WEB.map((a) => a.id));
  });

  it("a barra é Início, Receitas, Despesas (o «+» e o «Mais» não são abas)", () => {
    expect([...NAV_ESQUERDA, ...NAV_DIREITA].map((a) => a.id)).toEqual([
      "inicio",
      "receitas",
      "despesas",
    ]);
  });

  it("Veículo e TVDE seguem a configuração", () => {
    const ids = (c: { showVeiculo: boolean; showTvde: boolean }) => abasDoMais(c).map((a) => a.id);
    expect(ids({ showVeiculo: true, showTvde: false })).toEqual([
      "cartoes",
      "planejamento",
      "analise",
      "veiculo",
      "definicoes",
    ]);
    expect(ids({ showVeiculo: false, showTvde: true })).toEqual([
      "cartoes",
      "planejamento",
      "analise",
      "tvde",
      "definicoes",
    ]);
    // A conta nova nasce com o Veículo ligado e o TVDE desligado.
    expect(ids(CONFIG_PADRAO)).not.toContain("tvde");
    expect(ids(CONFIG_PADRAO)).toContain("veiculo");
  });

  it("o seletor de mês aparece nas mesmas rotas que na web, menos Definições", () => {
    expect(ROTAS_COM_MES).not.toContain("definicoes");
    expect(ROTAS_COM_MES).toContain("index");
  });
});
