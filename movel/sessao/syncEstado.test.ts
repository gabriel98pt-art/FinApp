import { renderHook } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { estadoSync, useContaPronta, useSyncEstadoStore } from "./syncEstado";

jest.mock("@partilhado/services/authService", () => ({ observarSessao: jest.fn() }));

describe("estadoSync", () => {
  it("erro manda sobre tudo", () => {
    expect(estadoSync("erro", false)).toBe("erro");
    expect(estadoSync("erro", true)).toBe("erro");
  });
  it("sem ligação avisa mesmo com os dados guardados carregados", () => {
    expect(estadoSync("carregados", false)).toBe("offline");
    expect(estadoSync("a-carregar", false)).toBe("offline");
  });
  it("com ligação: carregar ou em dia", () => {
    expect(estadoSync("a-carregar", true)).toBe("a-carregar");
    expect(estadoSync("carregados", true)).toBe("ok");
  });
});

describe("useContaPronta", () => {
  beforeEach(() => {
    useSyncEstadoStore.setState({ contaPreparada: null });
    useAuthStore.setState({ status: "carregando", sessao: null });
  });

  it("não está pronta enquanto a sessão carrega", async () => {
    const { result } = await renderHook(() => useContaPronta());
    expect(result.current).toBe(false);
  });

  it("sem sessão está pronta (mostra o login)", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    const { result } = await renderHook(() => useContaPronta());
    expect(result.current).toBe(true);
  });

  it("autenticado só fica pronta quando os espelhos desta conta foram verificados", async () => {
    useAuthStore.setState({ status: "autenticado", sessao: { uid: "B", email: null } });
    useSyncEstadoStore.setState({ contaPreparada: "A" });
    const { result, rerender } = await renderHook(() => useContaPronta());
    expect(result.current).toBe(false);
    useSyncEstadoStore.setState({ contaPreparada: "B" });
    await rerender({});
    expect(result.current).toBe(true);
  });
});
