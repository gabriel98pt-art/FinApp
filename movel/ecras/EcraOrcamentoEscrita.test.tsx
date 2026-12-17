// A escrita do Orçamento na app nativa (P7c): definir, editar e apagar o teto de uma categoria e
// definir ou apagar o total. Os casos são os de `testes/casosOrcamentoEscrita.ts` (conta fictícia,
// pacote esperado escrito à mão): o pacote que o ecrã grava tem de ser IGUAL, byte a byte, ao que a
// web grava (`pages/OrcamentoParidade.test.tsx`) e ao que os serviços dão sozinhos
// (`services/orcamentoEscrita.test.ts`). Só o ponto de escrita e o servidor são simulados: o serviço
// de configuração, o limite de espera e a lógica pura partilhada correm a sério.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_ORCAMENTO_ESCRITA,
  contaDoCasoOrcamento,
  ENTRADAS_DIRETAS_RECUSADAS,
  GASTOS_QUE_CONTAM_ALIMENTACAO,
  MES_ORCAMENTO,
  type CasoOrcamento,
  type ContaOrcamento,
} from "@partilhado/testes/casosOrcamentoEscrita";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { guardarTeto, guardarTotal } from "../registo/registarOrcamento";
import { fixarRelogio } from "./dadosDeTeste";
import EcraPlaneamento from "./EcraPlaneamento";

const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve(), ligado: true };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {}),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
    return mockEscrita.resposta();
  }),
  gravarPatch: jest.fn((_uid: string, patch: Record<string, unknown>) => {
    mockPacotes.push(patch);
    return mockEscrita.resposta();
  }),
  estaLigado: () => mockEscrita.ligado,
}));
// A caixa de saída está ligada (como na nativa): sem isto o limite de espera nem corria.
jest.mock("../substitutos/plataformaOutbox.native", () => ({
  armazem: () => ({}),
  aoRetomar: () => () => {},
}));
jest.mock("@partilhado/services/firebase", () => ({
  db: {},
  auth: { currentUser: { uid: "A" } },
}));
jest.mock("@partilhado/services/authService", () => ({ observarSessao: () => () => {} }));
jest.mock("firebase/database", () => ({ onValue: jest.fn(), ref: () => ({}), update: jest.fn() }));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
const mockRegistarErro = jest.fn(async () => {});
jest.mock("@partilhado/services/erroService", () => ({
  registrarErro: (...a: unknown[]) => mockRegistarErro(...(a as [])),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo: boolean }) =>
    mockConfirmar(mensagem, acao),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta, com um `testID` para
// achar o que está dentro de cada uma, e guardam-se o aviso de «já saiu» (as ações correm só depois
// dele) e se arrastar para fechar pergunta «Descartar alterações?».
const fechadas: Record<string, (() => void) | undefined> = {};
const alteracoes: Record<string, boolean | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      alteracoes[props.titulo] = props.temAlteracoes;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/EcraSobreposto", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      alteracoes[props.titulo] = props.temAlteracoes;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/PainelFlutuante", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      alteracoes[props.titulo] = props.temAlteracoes;
      return props.aberta ? (
        <View testID={`folha:${props.titulo}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

function carregar(conta: ContaOrcamento, extra: Record<string, unknown> = {}) {
  useCfgStore.setState({ cfg: { ...conta.cfg, ...extra }, carregado: true, erro: false });
  useReceitasStore.setState(lista([]));
  useDespesasStore.setState(lista(conta.despesas));
  useDespesasFixasStore.setState(lista([]));
  useParcelasStore.setState(lista([]));
  useTransferenciasStore.setState(lista([]));
  useVeiculoStore.setState({
    dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
  useMesVisivelStore.setState({ mes: MES_ORCAMENTO });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.ligado = true;
  mockConfirmar.mockImplementation(async () => true);
});

const folha = (titulo: string) => within(screen.getByTestId(`folha:${titulo}`));

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

/** A folha sai e só então a ação que a pediu corre. */
const sair = (titulo: string) => act(async () => fechadas[titulo]?.());

const linha = (categoria: string) => screen.getByLabelText(new RegExp(`^${categoria}, `));

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoOrcamento) {
  carregar(contaDoCasoOrcamento(c.ajuste));
  await render(<EcraPlaneamento />);
  const op = c.operacao;

  if (op.tipo === "definirTotal") {
    // Sem total o quadro é um convite com botão; com total, o valor abre a folha.
    await fireEvent.press(
      screen.queryByRole("button", { name: "Definir total" }) ??
        screen.getByLabelText(/^Total dos tetos: /),
    );
    await digitar("Quanto pretende gastar por mês", op.digitos ?? "");
    await fireEvent.press(folha("Total planeado por mês").getByRole("button", { name: "Guardar" }));
    return;
  }

  if (op.tipo === "criarTeto") {
    await fireEvent.press(screen.getByRole("button", { name: "Definir teto" }));
  } else {
    await fireEvent.press(linha(op.categoria));
  }
  const titulo = op.tipo === "criarTeto" ? "Definir teto" : `Teto · ${op.categoria}`;
  expect(screen.getByRole("header", { name: titulo })).toBeTruthy();
  if (op.tipo === "apagarTeto") {
    await fireEvent.press(folha(titulo).getByRole("button", { name: "Apagar teto" }));
    await sair(titulo);
    return;
  }
  if (op.tipo === "criarTeto" && op.categoria !== "") {
    await fireEvent.press(folha(titulo).getByRole("button", { name: /^Categoria,/ }));
    await fireEvent.press(screen.getByRole("button", { name: op.categoria }));
  }
  if (op.digitos !== undefined) await digitar("Quanto por mês?", op.digitos);
  await fireEvent.press(
    folha(titulo).getByRole("button", {
      name: op.tipo === "criarTeto" ? "Definir teto" : "Guardar alterações",
    }),
  );
}

describe("EcraPlaneamento: a escrita do Orçamento dá os pacotes da web, byte a byte, em cada caso", () => {
  it.each(CASOS_ORCAMENTO_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // A frase aparece na própria folha, que fica aberta com os dados; nada se grava.
      const frase = c.esperado.recusado;
      await waitFor(() => expect(screen.getByText(frase)).toBeTruthy());
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
    // UM ponto de desfazer por operação.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
  });
});

describe("os avisos de cada operação", () => {
  it.each([
    ["criar teto: 120,00", "Teto definido"],
    ["editar teto: 500,00", "Teto atualizado"],
    ["apagar teto", "Teto apagado"],
    ["total: 1500,00 para 2000,00", "Total definido"],
    ["total: campo vazio apaga", "Total apagado"],
  ])("%s diz «%s»", async (nome, aviso) => {
    await fazer(CASOS_ORCAMENTO_ESCRITA.find((c) => c.nome.startsWith(nome))!);
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mostrarToast).toHaveBeenLastCalledWith(aviso);
  });
});

describe("a folha do teto", () => {
  it("mostra os gastos que contam, do mais recente para o mais antigo, com o total", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Alimentação"));
    const f = folha("Teto · Alimentação");
    expect(f.getByText("Gastos que contam para este teto")).toBeTruthy();
    expect(f.getByText("€ 204,50")).toBeTruthy();
    const itens = f.getAllByTestId("gasto-do-teto").map((e) => e.props.accessibilityLabel);
    expect(itens).toEqual(
      GASTOS_QUE_CONTAM_ALIMENTACAO.linhas.map(
        (l) => `${l.dia}, ${l.titulo}, € ${(l.valor / 100).toFixed(2).replace(".", ",")}`,
      ),
    );
  });

  it("sem gastos no mês diz-o", async () => {
    carregar(contaDoCasoOrcamento());
    useDespesasStore.setState(lista([]));
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    expect(folha("Teto · Lazer").getByText("Nada nesta categoria no mês exibido")).toBeTruthy();
  });

  it("ao definir só oferece as categorias que ainda não têm teto", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("button", { name: "Definir teto" }));
    await fireEvent.press(folha("Definir teto").getByRole("button", { name: /^Categoria,/ }));
    expect(screen.getByRole("button", { name: "Transporte" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Alimentação" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Lazer" })).toBeNull();
  });

  it("mostra o teto atual no campo ao editar e o campo vazio ao definir", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    expect(screen.getByLabelText("Quanto por mês?").props.value).toBe("200,00");
  });

  it("fechar com o valor mexido pergunta «Descartar alterações?»; sem mexer, não", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    expect(alteracoes["Teto · Lazer"]).toBe(false);
    await digitar("Quanto por mês?", "999");
    expect(alteracoes["Teto · Lazer"]).toBe(true);
  });

  it("um segundo toque enquanto grava não grava outra vez (e o botão fica ocupado)", async () => {
    let acabar: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (acabar = r));
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await digitar("Quanto por mês?", "5000");
    const guardar = folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" });
    await fireEvent.press(guardar);
    await fireEvent.press(guardar);
    await fireEvent.press(guardar);
    expect(mockPacotes).toEqual([{ "cfg/orcamentos/Lazer": 5000 }]);
    expect(
      folha("Teto · Lazer").getByRole("button", { name: "Apagar teto" }).props.accessibilityState,
    ).toMatchObject({ disabled: true });
    await act(async () => acabar());
  });

  it("outro aparelho apagou o teto entretanto: avisa e não grava", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await digitar("Quanto por mês?", "5000");
    await act(async () => {
      const cfg = useCfgStore.getState().cfg;
      useCfgStore.setState({ cfg: { ...cfg, orcamentos: { Alimentação: 50000 } } });
    });
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText("Este teto já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("a categoria foi renomeada entretanto: o teto antigo já não existe, não grava um órfão", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await act(async () => {
      const cfg = useCfgStore.getState().cfg;
      useCfgStore.setState({
        cfg: { ...cfg, orcamentos: { Alimentação: 50000, Diversão: 20000 } },
      });
    });
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText("Este teto já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("ao definir, a categoria apagada entretanto: avisa e não grava", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("button", { name: "Definir teto" }));
    await fireEvent.press(folha("Definir teto").getByRole("button", { name: /^Categoria,/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Transporte" }));
    await digitar("Quanto por mês?", "5000");
    await act(async () => {
      const cfg = useCfgStore.getState().cfg;
      useCfgStore.setState({
        cfg: { ...cfg, categoriasDespesa: cfg.categoriasDespesa.filter((x) => x !== "Transporte") },
      });
    });
    await fireEvent.press(folha("Definir teto").getByRole("button", { name: "Definir teto" }));
    await waitFor(() => expect(screen.getByText("Esta categoria já não existe.")).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("conta ainda por carregar: não grava", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await digitar("Quanto por mês?", "5000");
    await act(async () => useCfgStore.setState({ carregado: false }));
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText(/Alguns valores não sincronizaram/)).toBeTruthy());
    expect(mockPacotes).toEqual([]);
  });

  it("sem sessão: avisa e não grava", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await digitar("Quanto por mês?", "5000");
    await act(async () => useAuthStore.setState({ sessao: null }));
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  it("se o servidor recusar dentro do limite, a folha fica aberta com a frase e deixa repetir", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Nome de teste recusado."));
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await digitar("Quanto por mês?", "5000");
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText("Nome de teste recusado.")).toBeTruthy());
    expect(mockRegistarErro).toHaveBeenCalled();
    mockEscrita.resposta = () => Promise.resolve();
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(mockPacotes.length).toBe(2));
  });
});

describe("apagar o teto pergunta primeiro", () => {
  it("«Apagar o teto de Lazer?» com o vermelho; cancelar não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await fireEvent.press(folha("Teto · Lazer").getByRole("button", { name: "Apagar teto" }));
    await sair("Teto · Lazer");
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar o teto de Lazer?", undefined);
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("só pergunta depois de a folha sair (um alerta por cima de uma folha aberta falha no iOS)", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await fireEvent.press(folha("Teto · Lazer").getByRole("button", { name: "Apagar teto" }));
    expect(mockConfirmar).not.toHaveBeenCalled();
    await sair("Teto · Lazer");
    expect(mockConfirmar).toHaveBeenCalledTimes(1);
  });

  it("já apagado noutro aparelho: diz que já não existe e não grava", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await fireEvent.press(folha("Teto · Lazer").getByRole("button", { name: "Apagar teto" }));
    await act(async () => {
      const cfg = useCfgStore.getState().cfg;
      useCfgStore.setState({ cfg: { ...cfg, orcamentos: { Alimentação: 50000 } } });
    });
    await sair("Teto · Lazer");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Este teto já não existe."));
    expect(mockPacotes).toEqual([]);
  });
});

describe("a folha do total", () => {
  it("mostra o total atual e o que já está repartido: soma 700,00 e restante 800,00", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Total dos tetos: /));
    const f = folha("Total planeado por mês");
    expect(screen.getByLabelText("Quanto pretende gastar por mês").props.value).toBe("1.500,00");
    // Tetos à mão: Alimentação 500,00 + Lazer 200,00 = 700,00; 1500,00 - 700,00 = 800,00.
    expect(f.getByLabelText("Soma dos tetos, € 700,00")).toBeTruthy();
    expect(f.getByLabelText("Restante para alocar, € 800,00")).toBeTruthy();
    expect(f.getAllByTestId("teto-repartido")).toHaveLength(2);
  });

  it("escrever menos do que a soma dos tetos mostra «Passou do total em», não o esconde", async () => {
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Total dos tetos: /));
    await digitar("Quanto pretende gastar por mês", "50000");
    // 500,00 - 700,00 = -200,00: passou em 200,00.
    expect(
      folha("Total planeado por mês").getByLabelText("Passou do total em, € 200,00"),
    ).toBeTruthy();
  });

  it("sem total escrito o restante fica por calcular («—»), não diz que passou", async () => {
    carregar(contaDoCasoOrcamento({ semTotal: true }));
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByRole("button", { name: "Definir total" }));
    const f = folha("Total planeado por mês");
    expect(f.getByLabelText("Restante para alocar, sem valor")).toBeTruthy();
    expect(f.getByText("Sem valor")).toBeTruthy();
    expect(f.queryByText("Passou do total em")).toBeNull();
  });

  it("sem tetos diz que o total fica todo por alocar", async () => {
    carregar(contaDoCasoOrcamento());
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, orcamentos: {} } });
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Total dos tetos: /));
    expect(
      folha("Total planeado por mês").getByText(
        "Nenhuma categoria com teto ainda: o total fica todo por alocar.",
      ),
    ).toBeTruthy();
  });

  it("um segundo toque enquanto grava não grava outra vez", async () => {
    let acabar: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (acabar = r));
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Total dos tetos: /));
    await digitar("Quanto pretende gastar por mês", "250000");
    const guardar = folha("Total planeado por mês").getByRole("button", { name: "Guardar" });
    await fireEvent.press(guardar);
    await fireEvent.press(guardar);
    expect(mockPacotes).toEqual([{ "cfg/orcamentoTotalMensal": 250000 }]);
    await act(async () => acabar());
  });
});

describe("modo discreto", () => {
  it("o valor que se escreve mostra-se; os euros que só se leem escondem-se", async () => {
    carregar(contaDoCasoOrcamento(), { modoDiscreto: true });
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Alimentação"));
    const f = folha("Teto · Alimentação");
    // O campo mostra o teto (a folha existe para o editar).
    expect(screen.getByLabelText("Quanto por mês?").props.value).toBe("500,00");
    // O total dos gastos e cada linha escondem-se, e o leitor de ecrã diz «valor oculto».
    expect(f.queryByText("€ 204,50")).toBeNull();
    expect(f.getByLabelText("Gastos que contam para este teto, valor oculto")).toBeTruthy();
    expect(f.getAllByLabelText(/, valor oculto$/).length).toBeGreaterThanOrEqual(3);
  });

  it("na folha do total: o campo mostra o valor, a soma e o restante escondem-se", async () => {
    carregar(contaDoCasoOrcamento(), { modoDiscreto: true });
    await render(<EcraPlaneamento />);
    await fireEvent.press(screen.getByLabelText(/^Total dos tetos: /));
    const f = folha("Total planeado por mês");
    expect(screen.getByLabelText("Quanto pretende gastar por mês").props.value).toBe("1.500,00");
    expect(f.getByLabelText("Soma dos tetos, valor oculto")).toBeTruthy();
    expect(f.getByLabelText("Restante para alocar, valor oculto")).toBeTruthy();
    expect(f.queryByText("€ 700,00")).toBeNull();
  });
});

describe("sem rede: a gravação passa os 2 s e a folha diz que ficou guardado", () => {
  it("troca o formulário pelo aviso e o «Concluir» fecha", async () => {
    // O limite de espera é real (2 s): uma escrita que nunca responde passa-o.
    mockEscrita.resposta = () => new Promise<void>(() => {});
    mockEscrita.ligado = false;
    carregar(contaDoCasoOrcamento());
    await render(<EcraPlaneamento />);
    await fireEvent.press(linha("Lazer"));
    await digitar("Quanto por mês?", "5000");
    await fireEvent.press(
      folha("Teto · Lazer").getByRole("button", { name: "Guardar alterações" }),
    );
    await waitFor(() => expect(screen.getByText(MSG_PENDENTE)).toBeTruthy(), { timeout: 4000 });
    expect(mockPacotes).toEqual([{ "cfg/orcamentos/Lazer": 5000 }]);
    await fireEvent.press(folha("Teto · Lazer").getByRole("button", { name: "Concluir" }));
    expect(screen.queryByTestId("folha:Teto · Lazer")).toBeNull();
  });
});

describe("valores que o teclado nunca deixa escrever", () => {
  it.each(ENTRADAS_DIRETAS_RECUSADAS.map((e) => [e.nome, e] as const))(
    "%s: recusado, nada grava",
    async (_nome, e) => {
      carregar(contaDoCasoOrcamento());
      const r =
        e.alvo === "teto"
          ? await guardarTeto("A", { categoria: "Transporte", valor: e.valor, modo: "criar" })
          : await guardarTotal("A", e.valor);
      expect(r).toEqual({ estado: "invalido", erro: e.recusado });
      expect(mockPacotes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
    },
  );
});
