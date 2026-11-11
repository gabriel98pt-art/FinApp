import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { usePedidoRegistoStore } from "../navegacao/pedidoRegisto";
import { MSG_FOLHA_ABERTA, useAbrirRegistoPorLink } from "../navegacao/useAbrirRegistoPorLink";
import BotaoPerfil from "./BotaoPerfil";
import BottomSheet from "./BottomSheet";
import { haFolhaAberta } from "./folhasAbertas";

// A folha nativa não existe no jest: o substituto desenha só o conteúdo (o `BottomSheet` é o verdadeiro).
jest.mock("react-native-screens", () => {
  const { View } = jest.requireActual("react-native");
  return {
    ScreenStack: (p: { children: unknown }) => <View>{p.children as never}</View>,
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
  jest.clearAllMocks();
  usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome: "Ana", foto: "" } });
});

describe("folhas abertas de toda a app e o link do registo", () => {
  it("com a folha do perfil aberta o link não abre outra: avisa", async () => {
    await render(<BotaoPerfil />);
    expect(haFolhaAberta()).toBe(false);
    await fireEvent.press(screen.getByLabelText("Perfil de Ana"));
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
    await render(<BotaoPerfil />);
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
});
