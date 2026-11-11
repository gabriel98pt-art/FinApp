import { act, renderHook } from "@testing-library/react-native";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import { pilhaVazia } from "@partilhado/utils/planeamento/historico";
import { useHistorico } from "./useHistorico";

const mockDesfazer = jest.fn<Promise<void>, []>();
const mockRefazer = jest.fn<Promise<void>, []>();

function estado(parcial: Partial<ReturnType<typeof useHistoricoStore.getState>>) {
  useHistoricoStore.setState({
    uid: "A",
    pilha: pilhaVazia(),
    desfazer: mockDesfazer,
    refazer: mockRefazer,
    ...parcial,
  });
}

beforeEach(() => {
  mockDesfazer.mockReset().mockResolvedValue();
  mockRefazer.mockReset().mockResolvedValue();
});

describe("useHistorico", () => {
  it("sem histórico (pilha vazia) os dois ficam desativados", async () => {
    estado({});
    const { result } = await renderHook(() => useHistorico());
    expect(result.current.podeDesfazer).toBe(false);
    expect(result.current.podeRefazer).toBe(false);
  });

  it("sem conta ligada ficam desativados mesmo com pilha", async () => {
    estado({ uid: null, pilha: { pilha: ["a"], indice: 0 } });
    const { result } = await renderHook(() => useHistorico());
    expect(result.current.podeDesfazer).toBe(false);
  });

  it("com uma entrada fresca pode-se desfazer; a meio da pilha também se pode refazer", async () => {
    estado({ pilha: { pilha: ["a"], indice: 0 } });
    const { result, rerender } = await renderHook(() => useHistorico());
    expect(result.current.podeDesfazer).toBe(true);
    expect(result.current.podeRefazer).toBe(false);
    await act(async () =>
      useHistoricoStore.setState({ pilha: { pilha: ["a", "b", "c"], indice: 1 } }),
    );
    await rerender({});
    expect(result.current.podeDesfazer).toBe(true);
    expect(result.current.podeRefazer).toBe(true);
  });

  it("toque duplo: enquanto um passo grava, o segundo é ignorado e os botões ficam desativados", async () => {
    estado({ pilha: { pilha: ["a", "b"], indice: 1 } });
    let acabar: () => void = () => {};
    mockDesfazer.mockImplementation(() => new Promise<void>((r) => (acabar = r)));
    const { result } = await renderHook(() => useHistorico());
    let primeiro: Promise<void> = Promise.resolve();
    await act(async () => {
      primeiro = result.current.desfazer();
      void result.current.desfazer();
      void result.current.refazer();
    });
    expect(mockDesfazer).toHaveBeenCalledTimes(1);
    expect(mockRefazer).not.toHaveBeenCalled();
    expect(result.current.ocupado).toBe(true);
    expect(result.current.podeDesfazer).toBe(false);
    await act(async () => {
      acabar();
      await primeiro;
    });
    expect(result.current.ocupado).toBe(false);
    expect(result.current.podeDesfazer).toBe(true);
  });

  it("refazer chama o do store", async () => {
    estado({ pilha: { pilha: ["a", "b"], indice: 0 } });
    const { result } = await renderHook(() => useHistorico());
    await act(async () => result.current.refazer());
    expect(mockRefazer).toHaveBeenCalledTimes(1);
  });

  it("um erro do passo não deixa os botões presos", async () => {
    estado({ pilha: { pilha: ["a", "b"], indice: 1 } });
    mockDesfazer.mockRejectedValue(new Error("falhou"));
    const { result } = await renderHook(() => useHistorico());
    await act(async () => {
      await result.current.desfazer().catch(() => {});
    });
    expect(result.current.ocupado).toBe(false);
  });
});
