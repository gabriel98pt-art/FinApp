import { act, render, renderHook } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { usePedidoRegistoStore } from "../navegacao/pedidoRegisto";
import { MSG_FOLHA_ABERTA, useAbrirRegistoPorLink } from "../navegacao/useAbrirRegistoPorLink";
import FolhaSenha from "../ecras/conta/FolhaSenha";
import BottomSheet, { TEMPO_MAXIMO_DA_SAIDA_MS } from "./BottomSheet";
import { haFolhaAberta } from "./folhasAbertas";

// A folha nativa não existe no jest: o substituto desenha só o conteúdo (o `BottomSheet` é o verdadeiro).
// O ScreenStack guarda o `onFinishTransitioning` da última pilha: é o aviso que o sistema dá quando a
// animação de sair acaba (os testes de baixo decidem se ele chega ou se perde).
const mockPilhas: { onFinishTransitioning?: () => void }[] = [];
jest.mock("react-native-screens", () => {
  const { View } = jest.requireActual("react-native");
  return {
    ScreenStack: (p: { children: unknown; onFinishTransitioning?: () => void }) => {
      mockPilhas.push(p);
      return <View>{p.children as never}</View>;
    },
    Screen: () => <View />,
    ScreenStackItem: (p: { children?: unknown }) => <View>{p.children as never}</View>,
  };
});
jest.mock("@partilhado/services/authService", () => ({
  sair: jest.fn(async () => {}),
  observarSessao: jest.fn(),
  mensagemDeErroAuth: () => "Não foi possível concluir. Tente de novo.",
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: 0, quarentena: [] }),
}));

beforeEach(() => {
  mockPilhas.length = 0;
  jest.clearAllMocks();
  usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome: "Ana", foto: "" } });
});

describe("folhas abertas de toda a app e o link do registo", () => {
  it("com a folha do perfil aberta o link não abre outra: avisa", async () => {
    const { rerender } = await render(<FolhaSenha aberta={false} aoFechar={() => {}} />);
    expect(haFolhaAberta()).toBe(false);
    await rerender(<FolhaSenha aberta aoFechar={() => {}} />);
    expect(haFolhaAberta()).toBe(true);

    const abrir = jest.fn();
    await renderHook(() => useAbrirRegistoPorLink(false, abrir));
    await act(async () =>
      usePedidoRegistoStore.getState().guardar({ tipo: "despesa" }, Date.now()),
    );
    expect(abrir).not.toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledWith(MSG_FOLHA_ABERTA);
  });

  it("sem nenhuma folha aberta o link abre", async () => {
    await render(<FolhaSenha aberta={false} aoFechar={() => {}} />);
    const abrir = jest.fn();
    await renderHook(() => useAbrirRegistoPorLink(false, abrir));
    await act(async () =>
      usePedidoRegistoStore.getState().guardar({ tipo: "despesa" }, Date.now()),
    );
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it("a folha desmontada com ela aberta deixa de contar", async () => {
    const { unmount } = await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="T">
        {null}
      </BottomSheet>,
    );
    expect(haFolhaAberta()).toBe(true);
    await unmount();
    expect(haFolhaAberta()).toBe(false);
  });

  it("duas folhas contam por duas: só deixa de haver quando ambas saem", async () => {
    const a = await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="A">
        {null}
      </BottomSheet>,
    );
    const b = await render(
      <BottomSheet aberta aoFechar={() => {}} titulo="B">
        {null}
      </BottomSheet>,
    );
    await a.unmount();
    expect(haFolhaAberta()).toBe(true);
    await b.unmount();
    expect(haFolhaAberta()).toBe(false);
  });

  it("fechar e reabrir não acumula", async () => {
    const jsx = (aberta: boolean) => (
      <BottomSheet aberta={aberta} aoFechar={() => {}} titulo="T">
        {null}
      </BottomSheet>
    );
    const { rerender, unmount } = await render(jsx(true));
    await rerender(jsx(false));
    await rerender(jsx(true));
    await unmount();
    expect(haFolhaAberta()).toBe(false);
  });
  describe("saída animada da folha", () => {
    const folha = (aberta: boolean, aoFicarFechada?: () => void) => (
      <BottomSheet aberta={aberta} aoFechar={() => {}} titulo="T" aoFicarFechada={aoFicarFechada}>
        {null}
      </BottomSheet>
    );

    // O relógio falso do jest apaga o `setTimeout` neste ambiente (jest-expo), por isso só se
    // interceta o temporizador de segurança da folha: quem o dispara é o teste.
    const pendentes = new Map<number, () => void>();
    let contador = 0;
    const disparar = () => {
      for (const [id, fn] of [...pendentes]) {
        pendentes.delete(id);
        fn();
      }
    };
    const setReal = globalThis.setTimeout;
    const clearReal = globalThis.clearTimeout;
    beforeEach(() => {
      pendentes.clear();
      globalThis.setTimeout = ((fn: () => void, ms?: number, ...resto: unknown[]) => {
        if (ms !== TEMPO_MAXIMO_DA_SAIDA_MS) return setReal(fn, ms, ...resto);
        contador += 1;
        pendentes.set(contador, fn);
        return contador;
      }) as never;
      globalThis.clearTimeout = ((id?: number) => {
        if (typeof id === "number" && pendentes.delete(id)) return;
        clearReal(id);
      }) as never;
    });
    afterEach(() => {
      globalThis.setTimeout = setReal;
      globalThis.clearTimeout = clearReal;
    });

    it("fechada pelo pai, continua a contar durante a saída e deixa de contar quando o sistema avisa", async () => {
      const { rerender, unmount } = await render(folha(true));
      await rerender(folha(false));
      expect(haFolhaAberta()).toBe(true);
      await act(async () => mockPilhas.at(-1)?.onFinishTransitioning?.());
      expect(haFolhaAberta()).toBe(false);
      await unmount();
    });

    it("se o aviso do sistema se perder, o contador baixa passado o tempo máximo", async () => {
      const aoFicarFechada = jest.fn();
      const { rerender, unmount } = await render(folha(true, aoFicarFechada));
      await rerender(folha(false, aoFicarFechada));
      expect(pendentes.size).toBe(1);
      expect(haFolhaAberta()).toBe(true);
      await act(async () => disparar());
      expect(haFolhaAberta()).toBe(false);
      expect(aoFicarFechada).toHaveBeenCalledTimes(1);
      // E o link volta a abrir.
      const abrir = jest.fn();
      await renderHook(() => useAbrirRegistoPorLink(false, abrir));
      await act(async () =>
        usePedidoRegistoStore.getState().guardar({ tipo: "despesa" }, Date.now()),
      );
      expect(abrir).toHaveBeenCalledTimes(1);
      await unmount();
    });

    it("aviso do sistema e temporizador não avisam duas vezes", async () => {
      const aoFicarFechada = jest.fn();
      const { rerender, unmount } = await render(folha(true, aoFicarFechada));
      await rerender(folha(false, aoFicarFechada));
      await act(async () => mockPilhas.at(-1)?.onFinishTransitioning?.());
      // O aviso do sistema já desmontou a pilha: o temporizador foi cancelado, e mesmo que corresse
      // não avisava outra vez.
      expect(pendentes.size).toBe(0);
      await act(async () => disparar());
      expect(aoFicarFechada).toHaveBeenCalledTimes(1);
      expect(haFolhaAberta()).toBe(false);
      await unmount();
    });

    it("reabrir a meio da saída espera pelo fim dela (o temporizador mantém-se) e a folha continua a contar", async () => {
      const aoFicarFechada = jest.fn();
      const { rerender, unmount } = await render(folha(true, aoFicarFechada));
      await rerender(folha(false, aoFicarFechada));
      expect(pendentes.size).toBe(1);
      await rerender(folha(true, aoFicarFechada));
      // A saída ainda corre: o mesmo ecrã não volta já (o iOS recusava), por isso o temporizador fica.
      expect(pendentes.size).toBe(1);
      expect(haFolhaAberta()).toBe(true);
      await act(async () => disparar());
      // Acabou a saída: a folha entra de novo e conta como aberta.
      expect(pendentes.size).toBe(0);
      expect(haFolhaAberta()).toBe(true);
      expect(aoFicarFechada).not.toHaveBeenCalled();
      await unmount();
      expect(haFolhaAberta()).toBe(false);
    });
  });
});
