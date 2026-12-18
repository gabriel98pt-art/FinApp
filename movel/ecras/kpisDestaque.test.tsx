// O «Número em destaque» (P9b) escolhe um KPI por página pela CHAVE: se o `pagina=` ou a chave que
// um ecrã nativo passa ao `Kpis` não coincidir com os `rotulos` de `KPIS_POR_PAGINA` (a lista da
// folha de Definições), o destaque escolhido nunca aparece. Este teste desenha cada ecrã com a
// conta de exemplo e compara o que ele passa ao `Kpis` com a lista da web.
import { fireEvent, render, screen } from "@testing-library/react-native";
import { KPIS_POR_PAGINA } from "@partilhado/constants/kpis";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraDespesas from "./EcraDespesas";
import EcraPlaneamento from "./EcraPlaneamento";
import EcraReceitas from "./EcraReceitas";
import EcraVeiculo from "./EcraVeiculo";

const mockVistos: { pagina?: string; chaves: string[] }[] = [];
jest.mock("../componentes/QuadroResumo", () => {
  const real = jest.requireActual("../componentes/QuadroResumo");
  return {
    __esModule: true,
    ...real,
    Kpis: (props: { pagina?: string; kpis: { rotulo: string; chave?: string }[] }) => {
      mockVistos.push({ pagina: props.pagina, chaves: props.kpis.map((k) => k.chave ?? k.rotulo) });
      return <real.Kpis {...props} />;
    },
  };
});
jest.mock("expo-router", () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (efeito: () => void | (() => void)) =>
    jest.requireActual("react").useEffect(efeito, [efeito]),
  Redirect: () => null,
}));

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  mockVistos.length = 0;
  carregarContaExemplo();
  useFundosStore.setState({ itens: [], carregado: true, erro: false });
});

/** As chaves que o ecrã passou ao `Kpis` da página, pela ordem em que as desenhou. */
const chavesDe = (pagina: string) => mockVistos.filter((v) => v.pagina === pagina).at(-1)?.chaves;

describe("o ecrã nativo passa ao Kpis o `pagina=` e as chaves da lista da web", () => {
  it("Receitas", async () => {
    await render(<EcraReceitas />);
    expect(chavesDe("receitas")).toEqual(KPIS_POR_PAGINA.find((p) => p.id === "receitas")?.rotulos);
  });
  it("Despesas", async () => {
    await render(<EcraDespesas abaInicial="despesas" />);
    expect(chavesDe("despesas")).toEqual(KPIS_POR_PAGINA.find((p) => p.id === "despesas")?.rotulos);
  });
  it("Planeamento: Orçamento (planejamento) e Metas (metas)", async () => {
    // Sem total o Orçamento mostra um convite e não o `Kpis`: define-se um para o desenhar.
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, orcamentoTotalMensal: 50000 } });
    await render(<EcraPlaneamento />);
    expect(chavesDe("planejamento")).toEqual(
      KPIS_POR_PAGINA.find((p) => p.id === "planejamento")?.rotulos,
    );
    await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
    expect(chavesDe("metas")).toEqual(KPIS_POR_PAGINA.find((p) => p.id === "metas")?.rotulos);
  });
  it("Veículo", async () => {
    await render(<EcraVeiculo />);
    expect(chavesDe("veiculo")).toEqual(KPIS_POR_PAGINA.find((p) => p.id === "veiculo")?.rotulos);
  });
  it("não há ecrã com um `pagina=` que a lista da web não conheça", async () => {
    await render(<EcraPlaneamento />);
    await render(<EcraReceitas />);
    await render(<EcraDespesas />);
    await render(<EcraVeiculo />);
    const ids = KPIS_POR_PAGINA.map((p) => p.id);
    for (const v of mockVistos) if (v.pagina) expect(ids).toContain(v.pagina);
  });
});
