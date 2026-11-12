import { act, renderHook } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCaixaDeSaida } from "./useCaixaDeSaida";

const mockCaixa = {
  fila: [] as { id: string }[],
  quarentena: [] as { id: string }[],
  copias: [] as unknown[],
  lidasCopias: 0,
  avisos: new Set<() => void>(),
};
jest.mock("@partilhado/services/outbox", () => ({
  lerFila: (uid: string) => (uid === "A" ? mockCaixa.fila : []),
  lerQuarentena: (uid: string) => (uid === "A" ? mockCaixa.quarentena : []),
  lerCopiasBrutas: (uid: string) => {
    mockCaixa.lidasCopias++;
    return uid === "A" ? mockCaixa.copias : [];
  },
  aoMudarFila: (_uid: string, cb: () => void) => {
    mockCaixa.avisos.add(cb);
    return () => mockCaixa.avisos.delete(cb);
  },
}));

beforeEach(() => {
  mockCaixa.fila = [];
  mockCaixa.quarentena = [];
  mockCaixa.copias = [];
  mockCaixa.lidasCopias = 0;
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

  it("conta as cópias brutas e só as relê quando a fila avisa que mudou", async () => {
    mockCaixa.copias = [{}, {}];
    const { result, rerender } = await renderHook(() => useCaixaDeSaida());
    expect(result.current.copias).toBe(2);
    await rerender({});
    expect(mockCaixa.lidasCopias).toBe(1);
    mockCaixa.copias = [{}];
    await act(async () => mockCaixa.avisos.forEach((cb) => cb()));
    expect(result.current.copias).toBe(1);
    expect(mockCaixa.lidasCopias).toBe(2);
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
    expect(result.current).toEqual({ uid: "", pendentes: 0, quarentena: [], copias: 0 });
    expect(mockCaixa.avisos.size).toBe(0);
  });

  it("deixa de escutar ao sair do ecrã", async () => {
    const { unmount } = await renderHook(() => useCaixaDeSaida());
    expect(mockCaixa.avisos.size).toBe(1);
    await unmount();
    expect(mockCaixa.avisos.size).toBe(0);
  });
});
