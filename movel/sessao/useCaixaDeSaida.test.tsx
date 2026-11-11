import { act, renderHook } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCaixaDeSaida } from "./useCaixaDeSaida";

const mockCaixa = {
  fila: [] as { id: string }[],
  quarentena: [] as { id: string }[],
  avisos: new Set<() => void>(),
};
jest.mock("@partilhado/services/outbox", () => ({
  lerFila: (uid: string) => (uid === "A" ? mockCaixa.fila : []),
  lerQuarentena: (uid: string) => (uid === "A" ? mockCaixa.quarentena : []),
  aoMudarFila: (_uid: string, cb: () => void) => {
    mockCaixa.avisos.add(cb);
    return () => mockCaixa.avisos.delete(cb);
  },
}));

beforeEach(() => {
  mockCaixa.fila = [];
  mockCaixa.quarentena = [];
  mockCaixa.avisos.clear();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("useCaixaDeSaida", () => {
  it("conta os pacotes por enviar e dá a quarentena da conta com sessão", async () => {
    mockCaixa.fila = [{ id: "1" }, { id: "2" }];
    mockCaixa.quarentena = [{ id: "q" }];
    const { result } = await renderHook(() => useCaixaDeSaida());
    expect(result.current.uid).toBe("A");
    expect(result.current.pendentes).toBe(2);
    expect(result.current.quarentena).toEqual([{ id: "q" }]);
  });

  it("atualiza quando a fila avisa que mudou", async () => {
    const { result } = await renderHook(() => useCaixaDeSaida());
    expect(result.current.pendentes).toBe(0);
    mockCaixa.fila = [{ id: "1" }];
    await act(async () => mockCaixa.avisos.forEach((cb) => cb()));
    expect(result.current.pendentes).toBe(1);
  });

  it("sem sessão não mostra a caixa de ninguém e não escuta nada", async () => {
    mockCaixa.fila = [{ id: "1" }];
    useAuthStore.setState({ status: "deslogado", sessao: null });
    const { result } = await renderHook(() => useCaixaDeSaida());
    expect(result.current).toEqual({ uid: "", pendentes: 0, quarentena: [] });
    expect(mockCaixa.avisos.size).toBe(0);
  });

  it("deixa de escutar ao sair do ecrã", async () => {
    const { unmount } = await renderHook(() => useCaixaDeSaida());
    expect(mockCaixa.avisos.size).toBe(1);
    await unmount();
    expect(mockCaixa.avisos.size).toBe(0);
  });
});
