// Teste-guarda do PT-BR (fase 2): com o idioma em Português (Brasil), nenhum texto FIXO dos ecrãs
// principais pode ficar em português de Portugal, e nenhum DADO da pessoa pode ser alterado.
// «Texto em PT-PT» é qualquer texto que `adaptarPtBr` ainda mudaria: usa as listas do próprio
// adaptador, por isso uma palavra nova no adaptador passa a ser vigiada aqui sem mexer no teste.
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { ReactTestRendererJSON } from "react-test-renderer";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { VEICULO_VAZIO } from "@partilhado/constants/veiculoPadrao";
import type { DespesaCorrente } from "@partilhado/types";
import RegistoRapido from "../componentes/RegistoRapido";
import { carregarContaExemplo, fixarRelogio } from "../ecras/dadosDeTeste";
import EcraCartoes from "../ecras/EcraCartoes";
import EcraDefinicoes from "../ecras/EcraDefinicoes";
import EcraDespesas from "../ecras/EcraDespesas";
import EcraInicio from "../ecras/EcraInicio";
import { EcraLogin } from "../ecras/EcraLogin";
import EcraPlaneamento from "../ecras/EcraPlaneamento";
import EcraAnalise from "../ecras/EcraAnalise";
import EcraReceitas from "../ecras/EcraReceitas";
import EcraVeiculo from "../ecras/EcraVeiculo";
import { adaptarPtBr } from "./adaptarPtBr";
import { useIdiomaStore } from "./idioma";
import { useTemaEscolhidoStore } from "../temaEscolhido";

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
// A folha nativa é do sistema: aqui só se mostra o conteúdo, e o título passa pelo mesmo adaptador
// do componente a sério (`tituloFixo`).
jest.mock("../componentes/BottomSheet", () => {
  const { View } = jest.requireActual("react-native");
  const Texto = jest.requireActual("../componentes/Texto").default;
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      tituloFixo?: boolean;
      children: unknown;
    }) =>
      props.aberta ? (
        <View>
          <Texto literal={!props.tituloFixo} accessibilityRole="header">
            {props.titulo}
          </Texto>
          {props.children as never}
        </View>
      ) : null,
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  useTemaEscolhidoStore.setState({ tema: "anel-claro" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  carregarContaExemplo();
  // A conta de exemplo tem uma parcela «Telemóvel»: é um dado, por isso troca-se por um nome neutro.
  useParcelasStore.setState((e) => ({
    itens: e.itens.map((p) => ({ ...p, descricao: "Compra a prestações" })),
  }));
  useIdiomaStore.setState({ preferencia: "pt-BR" });
});
afterEach(() => useIdiomaStore.setState({ preferencia: "pt-PT" }));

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

/** Os que o adaptador ainda mudaria: ficaram em PT-PT. */
function aindaEmPtPt(): string[] {
  return textosVisiveis(screen.toJSON()).filter((t) => adaptarPtBr(t) !== t);
}

describe("guarda PT-BR: nenhum texto fixo fica em PT-PT", () => {
  it.each([
    ["Início", () => <EcraInicio />],
    ["Despesas", () => <EcraDespesas />],
    ["Despesas fixas", () => <EcraDespesas abaInicial="fixas" pedidoDeAba="1" />],
    ["Receitas", () => <EcraReceitas />],
    ["Cartões", () => <EcraCartoes />],
    ["Planear", () => <EcraPlaneamento />],
    ["Análise", () => <EcraAnalise />],
    ["Veículo", () => <EcraVeiculo />],
    ["Definições", () => <EcraDefinicoes />],
    ["folha de despesa", () => <RegistoRapido aberta tipo="despesa" aoFechar={() => {}} />],
    ["folha de receita", () => <RegistoRapido aberta tipo="receita" aoFechar={() => {}} />],
    ["folha de abastecimento", () => <RegistoRapido aberta tipo="carga" aoFechar={() => {}} />],
    [
      "folha de despesa do veículo",
      () => <RegistoRapido aberta tipo="despesaVeiculo" aoFechar={() => {}} />,
    ],
  ])("%s", async (_nome, ecra) => {
    await render(ecra());
    expect(aindaEmPtPt()).toEqual([]);
  });

  it("Login (início, entrar e criar conta)", async () => {
    await render(<EcraLogin />);
    expect(aindaEmPtPt()).toEqual([]);
    await fireEvent.press(screen.getByText("Continuar com e-mail"));
    expect(aindaEmPtPt()).toEqual([]);
    await fireEvent.press(screen.getByText("Criar conta"));
    expect(aindaEmPtPt()).toEqual([]);
  });
});

describe("guarda PT-BR: dados da pessoa saem intactos", () => {
  const despesa = (parcial: Partial<DespesaCorrente>): DespesaCorrente => ({
    id: "x1",
    descricao: "Registo civil",
    valor: 4500,
    data: "2026-07-05",
    categoria: "Telemóvel",
    contaCartao: "Ficheiro de impostos",
    nota: "Guardar o ecrã",
    ...parcial,
  });

  beforeEach(() => {
    useCfgStore.setState({
      cfg: {
        ...CONFIG_PADRAO,
        categoriasDespesa: ["Telemóvel", "Registo"],
        contasCartoes: ["Ficheiro de impostos"],
        tipoCartao: { "Ficheiro de impostos": "debit" },
      },
    });
    useMesVisivelStore.setState({ mes: "2026-07" });
    useDespesasStore.setState({ itens: [despesa({})], carregado: true });
    useReceitasStore.setState({ itens: [], carregado: true });
    useVeiculoStore.setState({ dados: VEICULO_VAZIO, carregado: true });
  });

  it("a lista de despesas mostra descrição, categoria e conta como foram escritas", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByText("Registo civil")).toBeTruthy();
    const todos = textosVisiveis(screen.toJSON()).join("\n");
    expect(todos).toContain("Telemóvel");
    expect(todos).not.toContain("Celular");
    expect(todos).not.toContain("Registro civil");
  });

  it("a folha de edição mantém descrição, nota e opções de categoria e conta", async () => {
    await render(<RegistoRapido aberta tipo="despesa" editandoId="x1" aoFechar={() => {}} />);
    expect(screen.getByDisplayValue("Registo civil")).toBeTruthy();
    const todos = textosVisiveis(screen.toJSON()).join("\n");
    expect(todos).toContain("Telemóvel");
    expect(todos).toContain("Ficheiro de impostos");
    expect(todos).not.toContain("Arquivo de impostos");
  });

  it("os cartões e contas mostram o nome da conta como foi escrito", async () => {
    await render(<EcraCartoes />);
    expect(textosVisiveis(screen.toJSON()).join("\n")).toContain("Ficheiro de impostos");
  });
});
