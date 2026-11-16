// Registar a receita da semana TVDE nas finanças e desfazer o lançamento na app nativa (P8f, dinheiro).
// A prova principal é a mesma conta fictícia e os mesmos pacotes escritos à mão de
// `testes/casosTvdeLancamento.ts`, lidos também pela web (`pages/TvdeLancamentoParidade.test.tsx`) e
// pela lógica e serviços (`services/tvdeLancamento.test.ts`): o pacote que chega ao `update` da raiz
// da conta é, byte a byte, o mesmo, e NADA vai pela caixa de saída. Só o ponto de escrita e o
// servidor são simulados: os serviços do TVDE, o limite de espera de 15 s e a lógica pura partilhada
// correm a sério. Mais o que é só da nativa: o menu, a pergunta (também no modo discreto), a nota da
// folha, um pedido de cada vez, o «sem resposta», a recusa do servidor e a sessão.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_TVDE_LANCAMENTO,
  cfgContaTvdeLancamento,
  contaTvdeLancamento,
  type CasoTvdeLancamento,
} from "@partilhado/testes/casosTvdeLancamento";
import { veiculoTvdeEscrita } from "@partilhado/testes/casosTvdeEscrita";
import { canonico } from "@partilhado/testes/casosParcelasEscrita";
import { MSG_SEM_REDE } from "@partilhado/utils/dados/erroDados";
import { rotuloDaSemana } from "@partilhado/utils/tvde-e-veiculo/tvde";
import { registrarErro } from "@partilhado/services/erroService";
import { fixarRelogio } from "./dadosDeTeste";
import { esquecerFolhas } from "./folhaDeTeste";
import { limiteDaResposta } from "../registo/registarFaturas";
import { lancarReceitaComPergunta } from "../registo/acoesTvde";
import EcraTvde from "./EcraTvde";

const escritas: { caminho: string; patch: Record<string, unknown> }[] = [];
const viaCaixa: unknown[] = [];
const mockServidor = {
  contador: 0,
  resposta: (): Promise<void> => Promise.resolve(),
  /** Corre dentro do `exigirRede`, que é onde a conta pode mudar (a rede demora). */
  aoPedirRede: undefined as undefined | (() => void | Promise<void>),
};
jest.mock("@partilhado/services/outbox", () => ({
  exigirRede: jest.fn(async () => {
    await mockServidor.aoPedirRede?.();
  }),
  // Nada disto pode ir pela caixa: se for, o teste vê-o.
  gravarPatch: jest.fn((...args: unknown[]) => {
    viaCaixa.push(args);
    return Promise.resolve();
  }),
  gravarValor: jest.fn((...args: unknown[]) => {
    viaCaixa.push(args);
    return Promise.resolve();
  }),
  estaLigado: () => true,
}));
// A caixa de saída está ligada (como na nativa).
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
  // O `push` do Firebase com ids que se contam desde 1, pela ordem em que o serviço os pede.
  push: () => ({ key: `ID_${++mockServidor.contador}` }),
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  update: jest.fn((r: { caminho: string }, patch: Record<string, unknown>) => {
    escritas.push({ caminho: r.caminho, patch });
    return mockServidor.resposta();
  }),
}));
const mockSnapshot = jest.fn();
jest.mock("@partilhado/stores/historicoStore", () => ({
  snapshotHistorico: () => mockSnapshot(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
const mockConfirmar = jest.fn<Promise<boolean>, [string, { verbo: string; perigo?: boolean }?]>(
  async () => true,
);
jest.mock("../componentes/ConfirmarAcao", () => ({
  confirmarAcao: (mensagem: string, acao?: { verbo: string; perigo?: boolean }) =>
    mockConfirmar(mensagem, acao),
}));
jest.mock("expo-router", () => ({
  router: { navigate: jest.fn(), push: jest.fn(), back: jest.fn(), replace: jest.fn() },
  useFocusEffect: (efeito: () => void | (() => void)) =>
    jest.requireActual("react").useEffect(efeito, [efeito]),
  Redirect: () => null,
}));
// A folha nativa é do sistema: aqui mostra o conteúdo quando aberta e chama `aoFicarFechada` ao sair.
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const INICIO = "2026-03-02";
const TITULO = (n: number) => `Semana ${n} · ${rotuloDaSemana(INICIO, n)}`;
const SEM_RESPOSTA = "Sem resposta do servidor. Confira a semana antes de registar outra vez.";

function carregar(c: Partial<CasoTvdeLancamento> = {}) {
  const dados = contaTvdeLancamento(c);
  useCfgStore.setState({
    cfg: cfgContaTvdeLancamento(c.cfgConta),
    carregado: true,
    erro: false,
  });
  useTvdeStore.setState({ dados, carregado: true, erro: false });
  useVeiculoStore.setState({ dados: veiculoTvdeEscrita(), carregado: true, erro: false });
  useReceitasStore.setState({
    itens: c.semReceitaNaLista
      ? []
      : [{ id: "recA", descricao: "TVDE", valor: 5000, data: "2026-07-01", fonte: "TVDE" }],
    carregado: true,
    erro: false,
  });
  useMesVisivelStore.setState({ mes: "2026-07" });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  return dados;
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  escritas.length = 0;
  viaCaixa.length = 0;
  mockServidor.contador = 0;
  mockServidor.resposta = () => Promise.resolve();
  mockServidor.aoPedirRede = undefined;
  mockConfirmar.mockImplementation(async () => true);
  esquecerFolhas();
});
afterEach(() => {
  limiteDaResposta.ms = 15_000;
});

const folha = (titulo: string) => within(screen.getByLabelText(`Folha ${titulo}`));

/** Toca na linha da semana e escolhe uma ação do menu; a ação corre quando o menu acaba de sair. */
async function menuDaSemana(n: number, acao: string) {
  await fireEvent.press(screen.getByLabelText(new RegExp(`^Semana ${n} · `)));
  await fireEvent.press(folha(TITULO(n)).getByRole("button", { name: acao }));
}

/** Faz no ecrã o que a pessoa faz. Uma semana que o menu não oferece (já registada, ou que não
 *  existe) pede-se pela função do menu, que é o que ele chamaria. */
async function fazer(c: CasoTvdeLancamento) {
  carregar(c);
  mockServidor.aoPedirRede = c.entretanto
    ? () => {
        useTvdeStore.setState({ dados: c.entretanto!(useTvdeStore.getState().dados) });
      }
    : undefined;
  await render(<EcraTvde />);
  const op = c.operacao;
  if (op.tipo === "desfazer") return menuDaSemana(op.n, "Desfazer lançamento");
  if (op.n !== 16) return act(async () => void (await lancarReceitaComPergunta(op.n)));
  return menuDaSemana(op.n, "Registar receita");
}

describe("EcraTvde: registar e desfazer a receita dá os pacotes da web, byte a byte, em cada caso", () => {
  it.each(CASOS_TVDE_LANCAMENTO.map((c) => [c.nome, c] as const))("%s", async (_nome, c) => {
    await fazer(c);
    if ("recusado" in c.esperado) {
      const frase = c.esperado.recusado;
      await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(frase));
      expect(escritas).toEqual([]);
      expect(viaCaixa).toEqual([]);
      expect(mockSnapshot).not.toHaveBeenCalled();
      if (c.semPergunta || !c.pergunta) expect(mockConfirmar).not.toHaveBeenCalled();
      else
        expect(mockConfirmar).toHaveBeenCalledWith(c.pergunta, {
          verbo: "Registar",
          perigo: false,
        });
      return;
    }
    await waitFor(() => expect(escritas).toHaveLength(1));
    // UMA escrita, direta na raiz da conta, e nada pela caixa de saída.
    expect(escritas[0].caminho).toBe("users/A/fin_v5");
    expect(escritas.map((e) => canonico(e.patch))).toEqual([canonico(c.esperado.pacote)]);
    expect(viaCaixa).toEqual([]);
    // UM ponto de desfazer por operação.
    expect(mockSnapshot).toHaveBeenCalledTimes(1);
    if (c.pergunta)
      expect(mockConfirmar).toHaveBeenCalledWith(c.pergunta, { verbo: "Registar", perigo: false });
    else expect(mockConfirmar).not.toHaveBeenCalled();
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(c.aviso));
  });
});

describe("o menu da linha", () => {
  it("uma semana sem lançamento oferece Registar receita; uma registada, Desfazer lançamento", async () => {
    carregar();
    await render(<EcraTvde />);
    await fireEvent.press(screen.getByLabelText(/^Semana 16 · /));
    expect(folha(TITULO(16)).getByRole("button", { name: "Registar receita" })).toBeTruthy();
    expect(folha(TITULO(16)).queryByRole("button", { name: "Desfazer lançamento" })).toBeNull();
    await fireEvent.press(folha(TITULO(16)).getByRole("button", { name: "Editar" }));
    await fireEvent.press(screen.getByLabelText(/^Semana 17 · /));
    expect(folha(TITULO(17)).getByRole("button", { name: "Desfazer lançamento" })).toBeTruthy();
    expect(folha(TITULO(17)).queryByRole("button", { name: "Registar receita" })).toBeNull();
  });

  it("a pergunta mostra o valor também no modo discreto (foi pedida); o aviso de sucesso não leva valor", async () => {
    carregar({ cfgConta: { modoDiscreto: true } });
    await render(<EcraTvde />);
    // A lista esconde os euros.
    expect(screen.queryByText(/191,20/)).toBeNull();
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(escritas).toHaveLength(1));
    expect(mockConfirmar.mock.calls[0][0]).toContain("€ 191,20");
    expect(mostrarToast).toHaveBeenCalledWith("Receita registada nas finanças");
    expect((mostrarToast as jest.Mock).mock.calls.every(([t]: [string]) => !/\d/.test(t))).toBe(
      true,
    );
  });

  it("cancelar a pergunta não pede rede nem grava", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => false);
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(mockConfirmar).toHaveBeenCalled());
    expect(escritas).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });
});

describe("a folha da semana", () => {
  const NOTA = "A receita já registada não muda: desfaça e registe de novo.";

  it("editar uma semana já registada nas finanças avisa que a receita registada não muda", async () => {
    carregar();
    await render(<EcraTvde />);
    await menuDaSemana(17, "Editar");
    expect(folha(TITULO(17)).getByText(NOTA)).toBeTruthy();
  });

  it("uma semana ainda sem lançamento e uma semana nova não levam a nota", async () => {
    carregar();
    await render(<EcraTvde />);
    await menuDaSemana(16, "Editar");
    expect(screen.queryByText(NOTA)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Fechar " + TITULO(16) }));
    await fireEvent.press(screen.getByRole("button", { name: "Registar semana" }));
    expect(screen.queryByText(NOTA)).toBeNull();
  });
});

describe("sem rede, sem sincronizar e sem sessão", () => {
  it("sem rede a frase passa tal e qual, não vai para erros_app e nada fica registado", async () => {
    carregar();
    const { exigirRede } = jest.requireMock("@partilhado/services/outbox");
    exigirRede.mockImplementationOnce(async () => {
      throw new Error(MSG_SEM_REDE);
    });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(escritas).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("sem rede ao desfazer: recusa e nenhum ponto de desfazer novo", async () => {
    carregar();
    const { exigirRede } = jest.requireMock("@partilhado/services/outbox");
    exigirRede.mockImplementationOnce(async () => {
      throw new Error(MSG_SEM_REDE);
    });
    await render(<EcraTvde />);
    await menuDaSemana(17, "Desfazer lançamento");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_REDE));
    expect(escritas).toEqual([]);
    expect(mockSnapshot).not.toHaveBeenCalled();
  });

  it("com o TVDE por sincronizar, registar e desfazer dizem que falta sincronizar e não perguntam", async () => {
    carregar();
    useTvdeStore.setState({ carregado: false });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
      ),
    );
    expect(mockConfirmar).not.toHaveBeenCalled();
    expect(escritas).toEqual([]);
  });

  it("se perder a sincronização durante a pergunta, a escrita não segue", async () => {
    carregar();
    mockConfirmar.mockImplementation(async () => {
      useTvdeStore.setState({ erro: true });
      return true;
    });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith(
        "Alguns valores não sincronizaram. Tente de novo daqui a pouco.",
      ),
    );
    expect(escritas).toEqual([]);
  });

  it("sem sessão diz que a sessão terminou", async () => {
    carregar();
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar."),
    );
    expect(escritas).toEqual([]);
  });
});

describe("o servidor", () => {
  it("uma recusa dentro do limite mostra a frase, vai para erros_app e deixa repetir", async () => {
    carregar();
    mockServidor.resposta = () => Promise.reject(new Error("Dados inválidos."));
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Dados inválidos."));
    expect(registrarErro).toHaveBeenCalledTimes(1);
    expect(mostrarToast).not.toHaveBeenCalledWith("Receita registada nas finanças");
    // Pode repetir: a segunda tentativa chega ao servidor.
    mockServidor.resposta = () => Promise.resolve();
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(escritas).toHaveLength(2));
  });

  it("sem resposta em 15 s: o aviso, fica ocupado até chegar a resposta e só depois aceita outro pedido", async () => {
    carregar();
    limiteDaResposta.ms = 30;
    let aceitar: () => void = () => {};
    mockServidor.resposta = () =>
      new Promise<void>((resolver) => {
        aceitar = resolver;
      });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(SEM_RESPOSTA));
    expect(escritas).toHaveLength(1);
    // Outro pedido (desfazer a 17) enquanto a resposta não chega: não segue.
    await menuDaSemana(17, "Desfazer lançamento");
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Há um pedido de receita em curso. Aguarde."),
    );
    expect(escritas).toHaveLength(1);
    // A resposta chega tarde e foi aceite: o aviso de sucesso diz-se na mesma.
    await act(async () => aceitar());
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Receita registada nas finanças"),
    );
    // Agora aceita outro pedido.
    mockServidor.resposta = () => Promise.resolve();
    await menuDaSemana(17, "Desfazer lançamento");
    await waitFor(() => expect(escritas).toHaveLength(2));
  });

  it("sem resposta e depois recusada: a frase diz-se e deixa repetir", async () => {
    carregar();
    limiteDaResposta.ms = 30;
    let recusar: (e: Error) => void = () => {};
    mockServidor.resposta = () =>
      new Promise<void>((_aceitar, rejeitar) => {
        recusar = rejeitar;
      });
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith(SEM_RESPOSTA));
    await act(async () => recusar(new Error("Dados inválidos.")));
    await waitFor(() => expect(mostrarToast).toHaveBeenCalledWith("Dados inválidos."));
    mockServidor.resposta = () => Promise.resolve();
    await menuDaSemana(16, "Registar receita");
    await waitFor(() => expect(escritas).toHaveLength(2));
  });

  it("um segundo pedido logo a seguir não grava outra vez", async () => {
    carregar();
    await render(<EcraTvde />);
    await menuDaSemana(16, "Registar receita");
    await menuDaSemana(17, "Desfazer lançamento");
    await waitFor(() => expect(escritas.length).toBeGreaterThanOrEqual(1));
    // O primeiro registou a 16; o segundo só segue se o primeiro já tiver acabado (nunca em paralelo).
    expect(new Set(escritas.map((e) => canonico(e.patch))).size).toBe(escritas.length);
  });
});
