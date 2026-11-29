import { ABAS as ABAS_WEB, ABAS_MENU_MAIS as MAIS_WEB } from "@partilhado/constants/abas";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { ABAS, ABAS_MENU_MAIS, NAV_DIREITA, NAV_ESQUERDA, ROTAS_COM_MES, abasDoMais } from "./abas";

describe("abas da app nativa", () => {
  // O TVDE saiu da nativa (tem app própria); a web, congelada, ainda o tem.
  const semTvde = <T extends { id: string }>(abas: T[]) => abas.filter((a) => a.id !== "tvde");

  it("têm o mesmo id, a mesma ordem e o mesmo título que na web, sem o TVDE", () => {
    expect(ABAS.map((a) => [a.id, a.titulo])).toEqual(
      semTvde(ABAS_WEB).map((a) => [a.id, a.id === "planejamento" ? "Planear" : a.titulo]),
    );
  });

  it("o «Mais» tem as mesmas abas e a mesma ordem que na web, sem o TVDE nem as Definições", () => {
    // Definições saiu do «Mais» da nativa: abre-se pelo avatar (como na Meu TVDE).
    expect(ABAS_MENU_MAIS.map((a) => a.id)).toEqual(
      semTvde(MAIS_WEB)
        .filter((a) => a.id !== "definicoes")
        .map((a) => a.id),
    );
  });

  it("a barra é Início, Receitas, Despesas (o «+» e o «Mais» não são abas)", () => {
    expect([...NAV_ESQUERDA, ...NAV_DIREITA].map((a) => a.id)).toEqual([
      "inicio",
      "receitas",
      "despesas",
    ]);
  });

  it("o Veículo segue a configuração", () => {
    const ids = (c: { showVeiculo: boolean }) => abasDoMais(c).map((a) => a.id);
    expect(ids({ showVeiculo: true })).toEqual(["cartoes", "planejamento", "analise", "veiculo"]);
    expect(ids({ showVeiculo: false })).toEqual(["cartoes", "planejamento", "analise"]);
    // A conta nova nasce com o Veículo ligado.
    expect(ids(CONFIG_PADRAO)).toContain("veiculo");
  });

  it("o seletor de mês aparece nas mesmas rotas que na web, menos Definições", () => {
    expect(ROTAS_COM_MES).not.toContain("definicoes");
    expect(ROTAS_COM_MES).toContain("index");
  });
});
