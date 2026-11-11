import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { criarDespesa, removerDespesa } from "@partilhado/services/lancamentosService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { CaixaDeSaida, DESCRICAO_TESTE } from "./CaixaDeSaida";

const mockFila = { n: 0, quarentena: 0, avisos: new Set<() => void>() };
jest.mock("@partilhado/services/outbox", () => ({
  contarPendentes: () => mockFila.n,
  lerQuarentena: () => new Array(mockFila.quarentena).fill(null),
  aoMudarFila: (_uid: string, cb: () => void) => {
    mockFila.avisos.add(cb);
    return () => {
      mockFila.avisos.delete(cb);
    };
  },
}));
jest.mock("@partilhado/services/lancamentosService", () => ({
  criarDespesa: jest.fn(async () => "k1"),
  removerDespesa: jest.fn(async () => {}),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
// Com caixa de saída (nativa) o aviso final espera até ao limite; aqui só interessa que é chamado.
const mockGravarComLimite = jest.fn(async (_uid: string, escrita: Promise<unknown>) => {
  await escrita;
});
jest.mock("@partilhado/services/gravarComLimite", () => ({
  gravarComLimite: (...a: [string, Promise<unknown>]) => mockGravarComLimite(...a),
}));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
const variante = (v: string) => {
  jest.requireMock("expo-constants").default.expoConfig.extra = { variante: v };
};

describe("CaixaDeSaida (ecrã de prova)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockFila.n = 0;
    mockFila.quarentena = 0;
    useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
    useDespesasStore.setState({ itens: [], carregado: true });
    variante("production");
  });

  it("mostra quantos pacotes esperam e quantos estão em quarentena, e acompanha a fila", async () => {
    mockFila.n = 2;
    mockFila.quarentena = 1;
    await render(<CaixaDeSaida />);
    expect(screen.getByText("Por enviar")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
    expect(screen.getByText("1")).toBeTruthy();
    mockFila.n = 0;
    await act(async () => mockFila.avisos.forEach((cb) => cb()));
    expect(screen.getByText("0")).toBeTruthy();
  });

  it("fora da variante development não há botões de gravar", async () => {
    await render(<CaixaDeSaida />);
    expect(screen.queryByText("Gravar despesa de teste")).toBeNull();
  });

  it("na variante development grava a despesa de teste pelo serviço, com limite de espera", async () => {
    variante("development");
    await render(<CaixaDeSaida />);
    await fireEvent.press(screen.getByText("Gravar despesa de teste"));
    await waitFor(() => expect(criarDespesa).toHaveBeenCalledTimes(1));
    expect(criarDespesa).toHaveBeenCalledWith(
      "A",
      expect.objectContaining({ descricao: DESCRICAO_TESTE, valor: 1 }),
    );
    expect(mockGravarComLimite).toHaveBeenCalled();
  });

  it("apagar remove só as despesas de teste", async () => {
    variante("development");
    useDespesasStore.setState({
      itens: [
        { id: "t1", descricao: DESCRICAO_TESTE, valor: 1, data: "2026-11-11", categoria: "Outros" },
        { id: "d1", descricao: "Café", valor: 250, data: "2026-11-11", categoria: "Outros" },
      ],
      carregado: true,
    });
    await render(<CaixaDeSaida />);
    await fireEvent.press(screen.getByText("Apagar despesas de teste"));
    await waitFor(() => expect(removerDespesa).toHaveBeenCalledTimes(1));
    expect(removerDespesa).toHaveBeenCalledWith("A", "t1");
  });
});
