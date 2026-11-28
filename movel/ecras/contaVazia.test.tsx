// Uma conta acabada de criar (stores vazias e `CONFIG_PADRAO`, sem contas nem cartões): cada ecrã
// principal monta sem rebentar, sem NaN, undefined nem Infinity, e onde a lista estaria vazia há
// um estado vazio com uma frase útil (o revisor da Apple entra assim).
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactTestRendererJSON } from "react-test-renderer";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { VEICULO_VAZIO } from "@partilhado/constants/veiculoPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { fixarRelogio } from "./dadosDeTeste";
import EcraAnalise from "./EcraAnalise";
import { EcraCaixaDeSaida } from "./EcraCaixaDeSaida";
import EcraCartoes from "./EcraCartoes";
import EcraDefinicoes from "./EcraDefinicoes";
import EcraDespesas from "./EcraDespesas";
import EcraInicio from "./EcraInicio";
import EcraPlaneamento from "./EcraPlaneamento";
import EcraReceitas from "./EcraReceitas";
import EcraVeiculo from "./EcraVeiculo";
import { BarraAbas } from "../componentes/BarraAbas";

jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: 0, quarentena: [] }),
}));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
  estaLigado: () => true,
  lerFila: () => [],
  lerQuarentena: () => [],
  lerCopiasBrutas: () => [],
  aoMudarFila: () => () => {},
}));
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("firebase/database", () => ({
  ...jest.requireActual("firebase/database"),
  onValue: jest.fn(),
  push: () => ({ key: "ID_FIXO" }),
  ref: () => ({}),
  update: jest.fn(),
  set: jest.fn(),
  runTransaction: jest.fn(),
}));
jest.mock("@partilhado/stores/historicoStore", () => ({ snapshotHistorico: jest.fn() }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
// A folha nativa é do sistema: aqui só se mostra o título e o conteúdo.
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; children: unknown }) =>
      props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});

const vazia = { itens: [], carregado: true, erro: false };

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  useThemeStore.setState({ theme: "dark" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useCfgStore.setState({ cfg: CONFIG_PADRAO, carregado: true });
  useReceitasStore.setState(vazia);
  useDespesasStore.setState(vazia);
  useDespesasFixasStore.setState(vazia);
  useParcelasStore.setState(vazia);
  useTransferenciasStore.setState(vazia);
  useEventosStore.setState(vazia);
  useFundosStore.setState(vazia);
  useVeiculoStore.setState({ dados: VEICULO_VAZIO, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: "2026-07" });
});

/** Todos os textos que a pessoa vê ou ouve (texto, nome acessível e sugestão de um campo). */
function textosVisiveis(no: ReactTestRendererJSON | ReactTestRendererJSON[] | null): string[] {
  const achados: string[] = [];
  const visitar = (n: ReactTestRendererJSON | string) => {
    if (typeof n === "string") {
      achados.push(n);
      return;
    }
    for (const p of ["accessibilityLabel", "accessibilityHint", "placeholder"]) {
      const v = n.props[p];
      if (typeof v === "string") achados.push(v);
    }
    n.children?.forEach(visitar);
  };
  if (no) (Array.isArray(no) ? no : [no]).forEach(visitar);
  return achados;
}

/** Não rebenta (já montou) e não mostra números partidos. */
function semValoresPartidos() {
  const textos = textosVisiveis(screen.toJSON());
  expect(textos.length).toBeGreaterThan(0);
  expect(textos.filter((t) => /NaN|undefined|Infinity|null/.test(t))).toEqual([]);
}

const temEstadoVazio = () =>
  expect(screen.queryAllByTestId("estado-vazio").length).toBeGreaterThan(0);

describe("conta nova vazia", () => {
  it("Início diz que não há registos e como começar", async () => {
    await render(<EcraInicio />);
    semValoresPartidos();
    expect(
      screen.getByText("Ainda não registou nada neste mês. Toque em + para registar."),
    ).toBeTruthy();
  });

  it.each([
    ["Receitas", () => <EcraReceitas />],
    ["Despesas", () => <EcraDespesas />],
    ["Despesas fixas", () => <EcraDespesas abaInicial="fixas" pedidoDeAba="1" />],
    ["Análise", () => <EcraAnalise />],
    ["Veículo", () => <EcraVeiculo />],
    ["Veículo, abastecimentos", () => <EcraVeiculo abaInicial="cargas" pedidoDeAba="1" />],
    ["Veículo, despesas", () => <EcraVeiculo abaInicial="despesas" pedidoDeAba="1" />],
    ["Veículo, fixas", () => <EcraVeiculo abaInicial="fixas" pedidoDeAba="1" />],
    ["Veículo, km", () => <EcraVeiculo abaInicial="km" pedidoDeAba="1" />],
    ["Caixa de saída", () => <EcraCaixaDeSaida />],
  ])("%s mostra o estado vazio", async (_nome, ecra) => {
    await render(ecra());
    semValoresPartidos();
    temEstadoVazio();
  });

  it("Cartões sem contas diz onde as adicionar", async () => {
    await render(<EcraCartoes />);
    semValoresPartidos();
    expect(screen.getByText("Nenhuma conta ou cartão")).toBeTruthy();
    expect(screen.getByText("Adicione a primeira em Definições › Contas e cartões.")).toBeTruthy();
  });

  it("Cartões com um cartão e sem movimentos: Transações e Parcelas vazias", async () => {
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, contasCartoes: ["Visa"], tipoCartao: { Visa: "credit" } },
      carregado: true,
    });
    await render(<EcraCartoes />);
    semValoresPartidos();
    expect(screen.getByText(/Nada movimentado em/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Parcelas"));
    semValoresPartidos();
    expect(screen.getByText("Nenhuma compra em prestações")).toBeTruthy();
  });

  it("Planear: orçamento explica o próximo passo, metas e calendário vazios", async () => {
    await render(<EcraPlaneamento />);
    semValoresPartidos();
    expect(screen.getByText(/Defina um teto mensal por categoria/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Metas"));
    semValoresPartidos();
    expect(screen.getByText("Ainda não há fundos")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Calendário"));
    semValoresPartidos();
    expect(screen.getByText("Ainda não há eventos")).toBeTruthy();
  });

  it("Definições monta com zero contas", async () => {
    await render(<EcraDefinicoes />);
    semValoresPartidos();
    expect(screen.getByLabelText("Contas e cartões, 0 ativas")).toBeTruthy();
  });

  it("o menu Mais abre com as outras abas", async () => {
    const nomes = [
      "index",
      "receitas",
      "despesas",
      "cartoes",
      "planeamento",
      "analise",
      "veiculo",
      "definicoes",
    ];
    const props = {
      state: { index: 0, routes: nomes.map((name) => ({ key: `k-${name}`, name })) },
      descriptors: {},
      emitter: { emit: jest.fn(() => ({ defaultPrevented: false })) },
      navigateToTab: jest.fn(),
      insets: { top: 0, bottom: 34, left: 0, right: 0 },
    };
    // @ts-expect-error props mínimas de teste: só o que a barra lê
    await render(<BarraAbas {...props} />);
    await fireEvent.press(screen.getByHintText("Abre as outras abas"));
    semValoresPartidos();
    expect(screen.getByRole("header", { name: "Mais" })).toBeTruthy();
    expect(screen.getByText("Cartões")).toBeTruthy();
  });
});
