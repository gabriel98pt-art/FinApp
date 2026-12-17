// A escrita dos Fundos na app nativa (P7d): registar, apagar e contribuir. Os casos são os de
// `testes/casosFundosEscrita.ts` (conta fictícia, resultado esperado escrito à mão): o que o ecrã
// grava tem de ser IGUAL, byte a byte, ao que a web grava (`pages/FundosParidade.test.tsx`) e ao que
// os serviços dão sozinhos (`services/fundosEscrita.test.ts`), à parte a diferença marcada (o nome
// sem os espaços das pontas). Só o ponto de escrita e o servidor da soma são simulados: os serviços
// de fundos, o limite de espera, o pedido direto da contribuição e a lógica pura partilhada correm a
// sério.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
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
  CASOS_FUNDOS_ESCRITA,
  contaDoCasoFundos,
  ENTRADAS_DIRETAS_RECUSADAS,
  HOJE_FUNDOS,
  servidorDaConta,
  type CasoFundo,
} from "@partilhado/testes/casosFundosEscrita";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { MSG_PENDENTE, MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { MSG_SEM_SINCRONIZAR, limiteDaResposta } from "../registo/registarFaturas";
import {
  MSG_SEM_RESPOSTA_FUNDO,
  contribuirParaFundo,
  criarFundoNativo,
} from "../registo/registarFundos";
import { fixarRelogio } from "./dadosDeTeste";
import EcraPlaneamento from "./EcraPlaneamento";

let mockServidor = servidorDaConta();
let mockChaves = 0;
const mockPacotes: Record<string, unknown>[] = [];
const mockEscrita = { resposta: (): Promise<void> => Promise.resolve(), ligado: true };
const mockRede = { recusa: null as Error | null };
const mockTransacao = { erro: null as Error | null };
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    if (mockRede.recusa) throw mockRede.recusa;
  }),
  gravarValor: jest.fn((_uid: string, caminho: string, valor: unknown) => {
    mockPacotes.push({ [caminho]: valor });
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
jest.mock("firebase/database", () => ({
  onValue: jest.fn(),
  update: jest.fn(),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: `ID_${++mockChaves}` }),
  runTransaction: (r: { caminho: string }, f: (v: number | null) => number) => {
    if (mockTransacao.erro) return Promise.reject(mockTransacao.erro);
    return mockServidor.runTransaction(r.caminho, f);
  },
}));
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
// achar o que está dentro de cada uma, e guarda-se se arrastar para fechar pergunta «Descartar
// alterações?».
const alteracoes: Record<string, boolean | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      temAlteracoes?: boolean;
    }) => {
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
      temAlteracoes?: boolean;
    }) => {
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
      temAlteracoes?: boolean;
    }) => {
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

function carregar(extra: Record<string, unknown> = {}) {
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, ...extra }, carregado: true, erro: false });
  useReceitasStore.setState(lista([]));
  useDespesasStore.setState(lista([]));
  useDespesasFixasStore.setState(lista([]));
  useParcelasStore.setState(lista([]));
  useTransferenciasStore.setState(lista([]));
  useVeiculoStore.setState({
    dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    carregado: true,
    erro: false,
  });
  useFundosStore.setState(lista(contaDoCasoFundos().fundos));
  useMesVisivelStore.setState({ mes: HOJE_FUNDOS.slice(0, 7) });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
const limiteOriginal = limiteDaResposta.ms;
beforeEach(() => {
  jest.clearAllMocks();
  mockPacotes.length = 0;
  mockChaves = 0;
  mockServidor = servidorDaConta();
  mockEscrita.resposta = () => Promise.resolve();
  mockEscrita.ligado = true;
  mockRede.recusa = null;
  mockTransacao.erro = null;
  mockConfirmar.mockImplementation(async () => true);
  limiteDaResposta.ms = limiteOriginal;
});
afterEach(() => mockServidor.libertar());

const folha = (titulo: string) => within(screen.getByTestId(`folha:${titulo}`));
const indiceDoFundo = (id: string) => contaDoCasoFundos().fundos.findIndex((f) => f.id === id);
const nomeDoFundo = (id: string) => contaDoCasoFundos().fundos[indiceDoFundo(id)].nome;
const botoesContribuir = () => screen.getAllByRole("button", { name: "Contribuir" });

/** O campo de dinheiro recebe um dígito de cada vez (o teclado do telemóvel). */
async function digitar(rotulo: string, digitos: string) {
  await fireEvent.changeText(screen.getByLabelText(rotulo), "");
  for (const d of digitos) {
    const campo = screen.getByLabelText(rotulo);
    await fireEvent.changeText(campo, `${campo.props.value}${d}`);
  }
}

async function abrirMetas() {
  await render(<EcraPlaneamento />);
  await fireEvent.press(screen.getByRole("tab", { name: "Metas" }));
}

/** «Sem prazo» passa a hoje; para outro dia do mês abre-se o calendário e toca-se no dia. */
async function escolherPrazo(prazo: string) {
  await fireEvent.press(screen.getByLabelText("Prazo (opcional), sem prazo"));
  if (prazo === HOJE_FUNDOS) return;
  await fireEvent.press(screen.getByText("Escolher data"));
  await fireEvent.press(
    screen.getByRole("button", { name: `${Number(prazo.slice(8))} de julho de 2026` }),
  );
}

/** Faz no ecrã o que a pessoa faz. */
async function fazer(c: CasoFundo) {
  carregar();
  await abrirMetas();
  const op = c.operacao;

  if (op.tipo === "criar") {
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    expect(screen.getByRole("header", { name: "Novo fundo" })).toBeTruthy();
    if (op.digitos !== undefined) await digitar("Quanto quer juntar?", op.digitos);
    await fireEvent.changeText(screen.getByLabelText("Nome"), op.nome);
    if (op.prazo) await escolherPrazo(op.prazo);
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    return;
  }

  if (op.tipo === "apagar") {
    await fireEvent.press(
      screen.getAllByRole("button", { name: "Apagar fundo" })[indiceDoFundo(op.id)],
    );
    return;
  }

  const titulo = `Contribuir · ${nomeDoFundo(op.id)}`;
  for (const [i, digitos] of op.valores.entries()) {
    await fireEvent.press(botoesContribuir()[indiceDoFundo(op.id)]);
    expect(screen.getByRole("header", { name: titulo })).toBeTruthy();
    if (digitos !== "") await digitar("Quanto?", digitos);
    if (op.duploToque) mockServidor.travar();
    const submeter = folha(titulo).getByRole("button", { name: "Contribuir" });
    await fireEvent.press(submeter);
    if (op.duploToque) {
      await fireEvent.press(submeter);
      await act(async () => mockServidor.libertar());
    }
    if (i < op.valores.length - 1) {
      await waitFor(() => expect(screen.queryByTestId(`folha:${titulo}`)).toBeNull());
    }
  }
}

describe("EcraPlaneamento: a escrita dos Fundos dá os resultados da web, byte a byte, em cada caso", () => {
  it.each(CASOS_FUNDOS_ESCRITA.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      // A frase aparece na própria folha, que fica aberta com os dados; nada se grava.
      const frase = c.esperado.recusado;
      await waitFor(() => expect(screen.getByText(frase)).toBeTruthy());
      expect(mockPacotes).toEqual([]);
      expect(mockServidor.transacoes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      return;
    }
    if ("pacote" in c.esperado) {
      await waitFor(() => expect(mockPacotes.length).toBe(1));
      // A nativa dá sempre o esperado; a web é que pode diferir (`diferencaWeb`).
      expect(mockPacotes.map(canonico)).toEqual([canonico(c.esperado.pacote)]);
      // UM ponto de desfazer por operação.
      expect(mockSnapshot).toHaveBeenCalledTimes(1);
      return;
    }
    const { caminho, valorFinal, transacoes } = c.esperado.contribuicao;
    await waitFor(() => expect(mockServidor.transacoes.length).toBe(transacoes));
    // Dá tempo a uma segunda transação indevida (o duplo toque) de aparecer.
    await new Promise((r) => setTimeout(r, 30));
    expect(mockServidor.transacoes).toHaveLength(transacoes);
    expect(canonico({ caminho, valorFinal: mockServidor.valores[caminho] })).toBe(
      canonico({ caminho, valorFinal }),
    );
    // Contribuir NUNCA passa pela caixa de saída, e cada soma tem o seu ponto de desfazer.
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).toHaveBeenCalledTimes(transacoes);
  });
});

describe("os avisos de cada operação", () => {
  it.each([
    ["criar: 1 cêntimo, sem prazo", "Fundo criado"],
    ["apagar: Viagem", "Fundo apagado"],
    [
      "contribuir: primeira contribuição (1000,00)",
      "Contribuição de € 1.000,00 registada em Carro",
    ],
  ])("%s diz «%s»", async (nome, aviso) => {
    await fazer(CASOS_FUNDOS_ESCRITA.find((c) => c.nome.startsWith(nome))!);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalled());
    expect(mostrarToast).toHaveBeenLastCalledWith(aviso);
  });

  it("no modo discreto o aviso da contribuição não diz o valor", async () => {
    carregar({ modoDiscreto: true });
    await abrirMetas();
    await fireEvent.press(botoesContribuir()[0]);
    await digitar("Quanto?", "2500");
    await fireEvent.press(folha("Contribuir · Viagem").getByRole("button", { name: "Contribuir" }));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalled());
    expect(mostrarToast).toHaveBeenLastCalledWith("Contribuição registada em Viagem");
  });
});

describe("o ecrã dos fundos", () => {
  it("sem fundos diz como registar o primeiro", async () => {
    carregar();
    useFundosStore.setState(lista([]));
    await abrirMetas();
    expect(screen.getByText("Ainda não há fundos")).toBeTruthy();
    expect(screen.getByText("Toque em + para registar.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar fundo" })).toBeTruthy();
  });

  it("cada fundo tem «Contribuir» e «Apagar fundo»", async () => {
    carregar();
    await abrirMetas();
    expect(botoesContribuir()).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Apagar fundo" })).toHaveLength(2);
  });
});

describe("a folha de registar um fundo", () => {
  it("o prazo começa em «Sem prazo»; um toque mostra o seletor com hoje e «Tirar prazo» volta", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    const f = folha("Novo fundo");
    expect(f.getByText("Prazo (opcional)")).toBeTruthy();
    expect(f.queryByText("Tirar prazo")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Prazo (opcional), sem prazo"));
    expect(f.getByText("Tirar prazo")).toBeTruthy();
    expect(f.getByRole("button", { name: "Hoje", selected: true })).toBeTruthy();
    await fireEvent.press(f.getByText("Tirar prazo"));
    expect(screen.getByLabelText("Prazo (opcional), sem prazo")).toBeTruthy();
    expect(f.queryByText("Tirar prazo")).toBeNull();
  });

  it("sem prazo no fim grava sem a chave prazo, mesmo depois de o escolher e tirar", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Teste");
    await escolherPrazo(HOJE_FUNDOS);
    await fireEvent.press(folha("Novo fundo").getByText("Tirar prazo"));
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    await waitFor(() => expect(mockPacotes.length).toBe(1));
    expect(mockPacotes).toEqual([{ "fundos/ID_1": { nome: "Teste", alvo: 1000, atual: 0 } }]);
  });

  it("o nome tem no máximo 120 letras", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    expect(screen.getByLabelText("Nome").props.maxLength).toBe(120);
  });

  it("sem nome o erro fica por baixo do campo e sai ao escrever", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    expect(screen.getByLabelText("Nome").props.accessibilityHint).toBe("Nome obrigatório.");
    expect(screen.getAllByText("Nome obrigatório.")).toHaveLength(1);
    await fireEvent.changeText(screen.getByLabelText("Nome"), "V");
    expect(screen.queryByText("Nome obrigatório.")).toBeNull();
  });

  it("fechar com dados escritos pergunta «Descartar alterações?»; sem mexer, não", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    expect(alteracoes["Novo fundo"]).toBe(false);
    await fireEvent.changeText(screen.getByLabelText("Nome"), "A");
    expect(alteracoes["Novo fundo"]).toBe(true);
  });

  it("cada abertura recomeça em branco, também depois de criar um fundo", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Viagem ao Japão");
    await escolherPrazo(HOJE_FUNDOS);
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    await waitFor(() => expect(screen.queryByTestId("folha:Novo fundo")).toBeNull());
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    expect(screen.getByLabelText("Nome").props.value).toBe("");
    expect(screen.getByLabelText("Quanto quer juntar?").props.value).toBe("0,00");
    expect(screen.getByLabelText("Prazo (opcional), sem prazo")).toBeTruthy();
  });

  it("um segundo toque enquanto grava não grava outra vez", async () => {
    let acabar: () => void = () => {};
    mockEscrita.resposta = () => new Promise<void>((r) => (acabar = r));
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Teste");
    const criar = folha("Novo fundo").getByRole("button", { name: "Criar fundo" });
    await fireEvent.press(criar);
    await fireEvent.press(criar);
    await fireEvent.press(criar);
    expect(mockPacotes).toHaveLength(1);
    await act(async () => acabar());
  });

  it("sem sessão: avisa e não grava", async () => {
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Teste");
    await act(async () => useAuthStore.setState({ sessao: null }));
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(mockPacotes).toEqual([]);
  });

  it("se o servidor recusar dentro do limite, a folha fica aberta com a frase e deixa repetir", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Nome de teste recusado."));
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Teste");
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    await waitFor(() => expect(screen.getByText("Nome de teste recusado.")).toBeTruthy());
    expect(mockRegistarErro).toHaveBeenCalled();
    mockEscrita.resposta = () => Promise.resolve();
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    await waitFor(() => expect(mockPacotes.length).toBe(2));
  });

  it("sem rede: passa os 2 s, a folha diz que ficou guardado e o «Concluir» fecha", async () => {
    // O limite de espera é real (2 s): uma escrita que nunca responde passa-o.
    mockEscrita.resposta = () => new Promise<void>(() => {});
    mockEscrita.ligado = false;
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getByRole("button", { name: "Registar fundo" }));
    await digitar("Quanto quer juntar?", "1000");
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Teste");
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Criar fundo" }));
    await waitFor(() => expect(screen.getByText(MSG_PENDENTE)).toBeTruthy(), { timeout: 4000 });
    expect(mockPacotes).toHaveLength(1);
    await fireEvent.press(folha("Novo fundo").getByRole("button", { name: "Concluir" }));
    expect(screen.queryByTestId("folha:Novo fundo")).toBeNull();
  });
});

describe("apagar o fundo pergunta primeiro", () => {
  it("«Apagar o fundo Viagem?» com o vermelho; cancelar não grava nada", async () => {
    mockConfirmar.mockImplementation(async () => false);
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getAllByRole("button", { name: "Apagar fundo" })[0]);
    expect(mockConfirmar).toHaveBeenCalledWith("Apagar o fundo Viagem?", undefined);
    await act(async () => {});
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("já apagado noutro aparelho: diz que já não existe e não grava", async () => {
    carregar();
    await abrirMetas();
    let aceitar: (v: boolean) => void = () => {};
    mockConfirmar.mockImplementation(() => new Promise<boolean>((r) => (aceitar = r)));
    await fireEvent.press(screen.getAllByRole("button", { name: "Apagar fundo" })[0]);
    await act(async () => useFundosStore.setState(lista(contaDoCasoFundos().fundos.slice(1))));
    await act(async () => aceitar(true));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Este fundo já não existe."));
    expect(mockPacotes).toEqual([]);
  });

  it("o servidor recusa: o toast diz a frase", async () => {
    mockEscrita.resposta = () => Promise.reject(new Error("Recusado de teste."));
    carregar();
    await abrirMetas();
    await fireEvent.press(screen.getAllByRole("button", { name: "Apagar fundo" })[0]);
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Recusado de teste."));
  });
});

describe("contribuir só com rede, um pedido de cada vez", () => {
  const abrirContribuir = async (indice = 0, digitos = "2500") => {
    await fireEvent.press(botoesContribuir()[indice]);
    await digitar("Quanto?", digitos);
  };
  const submeter = (titulo = "Contribuir · Viagem") =>
    folha(titulo).getByRole("button", { name: "Contribuir" });

  it("sem rede: a frase fica na folha, nada é gravado, nem ponto de desfazer nem erro registado", async () => {
    mockRede.recusa = new Error(MSG_SEM_REDE);
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await fireEvent.press(submeter());
    await waitFor(() => expect(screen.getByText(MSG_SEM_REDE)).toBeTruthy());
    expect(mockServidor.transacoes).toEqual([]);
    expect(mockPacotes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
    expect(mockRegistarErro).not.toHaveBeenCalled();
    // A rede volta: o mesmo pedido, na mesma folha, segue.
    mockRede.recusa = null;
    await fireEvent.press(submeter());
    await waitFor(() => expect(mockServidor.valores["fundos/F1/atual"]).toBe(12500));
  });

  it("com envios por enviar: a frase de registos por enviar, sem gravar", async () => {
    mockRede.recusa = new Error("Ainda há registos por enviar. Tente de novo daqui a pouco.");
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await fireEvent.press(submeter());
    await waitFor(() =>
      expect(
        screen.getByText("Ainda há registos por enviar. Tente de novo daqui a pouco."),
      ).toBeTruthy(),
    );
    expect(mockServidor.transacoes).toEqual([]);
  });

  it("o fundo foi apagado noutro aparelho entretanto: avisa e não soma", async () => {
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await act(async () => useFundosStore.setState(lista(contaDoCasoFundos().fundos.slice(1))));
    await fireEvent.press(submeter());
    await waitFor(() => expect(screen.getByText("Este fundo já não existe.")).toBeTruthy());
    expect(mockServidor.transacoes).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("fundos que não sincronizaram: não soma", async () => {
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await act(async () => useFundosStore.setState({ erro: true }));
    await fireEvent.press(submeter());
    await waitFor(() => expect(screen.getByText(MSG_SEM_SINCRONIZAR)).toBeTruthy());
    expect(mockServidor.transacoes).toEqual([]);
  });

  it("a soma falha dentro do limite: a frase fica na folha e deixa repetir", async () => {
    mockTransacao.erro = new Error("Recusado de teste.");
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await fireEvent.press(submeter());
    await waitFor(() => expect(screen.getByText("Recusado de teste.")).toBeTruthy());
    expect(mockRegistarErro).toHaveBeenCalled();
    mockTransacao.erro = null;
    await fireEvent.press(submeter());
    await waitFor(() => expect(mockServidor.valores["fundos/F1/atual"]).toBe(12500));
  });

  it("sem resposta: diz-o, mantém TODOS os «Contribuir» desligados e fecha quando a resposta chega", async () => {
    limiteDaResposta.ms = 30;
    mockServidor.travar();
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await fireEvent.press(submeter());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_FUNDO));
    // A folha continua aberta e a gravar; nenhum outro «Contribuir» deixa pedir.
    expect(screen.getByTestId("folha:Contribuir · Viagem")).toBeTruthy();
    expect(submeter().props.accessibilityState).toMatchObject({ busy: true });
    const cartoes = screen.getAllByRole("button", { name: "Contribuir" });
    for (const b of cartoes.filter((x) => x !== submeter())) {
      expect(b.props.accessibilityState).toMatchObject({ disabled: true });
    }
    // O servidor responde: soma, aviso tardio e a folha fecha.
    await act(async () => mockServidor.libertar());
    await waitFor(() => expect(screen.queryByTestId("folha:Contribuir · Viagem")).toBeNull());
    expect(mostrarToast).toHaveBeenLastCalledWith("Contribuição de € 25,00 registada em Viagem");
    expect(mockServidor.valores["fundos/F1/atual"]).toBe(12500);
    for (const b of screen.getAllByRole("button", { name: "Contribuir" })) {
      expect(b.props.accessibilityState).toMatchObject({ disabled: false });
    }
  });

  it("sem resposta e depois um erro: o toast diz a frase e a folha volta a deixar repetir", async () => {
    limiteDaResposta.ms = 30;
    let falhar: (e: Error) => void = () => {};
    mockServidor.runTransaction = () => new Promise<void>((_ok, mal) => (falhar = mal));
    carregar();
    await abrirMetas();
    await abrirContribuir();
    await fireEvent.press(submeter());
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_FUNDO));
    await act(async () => falhar(new Error("Falhou de teste.")));
    await waitFor(() => expect(mostrarToast).toHaveBeenLastCalledWith("Falhou de teste."));
    await waitFor(() =>
      expect(submeter().props.accessibilityState).toMatchObject({ busy: undefined }),
    );
  });

  it("modo discreto: a folha de contribuir mostra o campo e nada mais com euros", async () => {
    carregar({ modoDiscreto: true });
    await abrirMetas();
    await fireEvent.press(botoesContribuir()[0]);
    expect(screen.getByLabelText("Quanto?")).toBeTruthy();
    expect(folha("Contribuir · Viagem").queryByText(/€/)).toBeNull();
  });
});

describe("entradas que o teclado nunca deixa escrever", () => {
  it.each(ENTRADAS_DIRETAS_RECUSADAS.map((e) => [e.nome, e] as const))(
    "%s: recusado, nada grava",
    async (_nome, e) => {
      carregar();
      if ("fundo" in e) {
        const r = await criarFundoNativo("A", e.fundo);
        expect(r).toEqual({ estado: "invalido", erro: e.recusado });
      } else {
        const r = await contribuirParaFundo("A", "F1", e.contribuicao);
        expect(r).toEqual({ estado: "recusado", erro: e.recusado });
      }
      expect(mockPacotes).toEqual([]);
      expect(mockServidor.transacoes).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
    },
  );

  it("um segundo pedido de contribuição com o primeiro por acabar é recusado, sem soma", async () => {
    carregar();
    mockServidor.travar();
    const primeiro = contribuirParaFundo("A", "F1", 100);
    // Dá a volta ao `exigirRede` para o primeiro ficar na soma.
    await act(async () => {});
    const segundo = await contribuirParaFundo("A", "F1", 100);
    expect(segundo).toEqual({
      estado: "recusado",
      erro: "Há uma contribuição em curso. Aguarde.",
    });
    mockServidor.libertar();
    await primeiro;
    expect(mockServidor.transacoes).toHaveLength(1);
  });
});
