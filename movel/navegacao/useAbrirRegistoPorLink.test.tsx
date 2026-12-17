import { act, renderHook } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { PedidoRegisto } from "./linkRegisto";
import { usePedidoRegistoStore } from "./pedidoRegisto";
import {
  MSG_FOLHA_ABERTA,
  MSG_VEICULO_DESLIGADO,
  useAbrirRegistoPorLink,
} from "./useAbrirRegistoPorLink";

jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

beforeEach(() => {
  jest.clearAllMocks();
  usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: true } });
});

const chega = (pedido: PedidoRegisto) =>
  act(async () => usePedidoRegistoStore.getState().guardar(pedido, Date.now()));

describe("useAbrirRegistoPorLink", () => {
  it("abre o pedido que chega, uma só vez", async () => {
    const abrir = jest.fn();
    const { rerender } = await renderHook(() => useAbrirRegistoPorLink(false, abrir));
    await chega({ tipo: "despesa", valor: 300 });
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir).toHaveBeenCalledWith({ tipo: "despesa", valor: 300 });
    await rerender({});
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it("abre o que já esperava quando o hook aparece (arranque a frio, login)", async () => {
    usePedidoRegistoStore.getState().guardar({ tipo: "receita" }, Date.now());
    const abrir = jest.fn();
    await renderHook(() => useAbrirRegistoPorLink(false, abrir));
    expect(abrir).toHaveBeenCalledWith({ tipo: "receita" });
  });

  // `ocupado` é a folha aberta ou um leque da barra (o do «+» ou o do «Mais»): o véu tapa o ecrã.
  it("com uma folha ou um leque aberto recusa e avisa, sem abrir nem guardar para depois", async () => {
    const abrir = jest.fn();
    const { rerender } = await renderHook(
      ({ ocupado }: { ocupado: boolean }) => useAbrirRegistoPorLink(ocupado, abrir),
      { initialProps: { ocupado: true } },
    );
    await chega({ tipo: "despesa" });
    expect(abrir).not.toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledWith(MSG_FOLHA_ABERTA);
    await rerender({ ocupado: false });
    expect(abrir).not.toHaveBeenCalled();
  });

  it("os tipos do veículo precisam do módulo ligado", async () => {
    useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, showVeiculo: false } });
    const abrir = jest.fn();
    await renderHook(() => useAbrirRegistoPorLink(false, abrir));
    await chega({ tipo: "carga" });
    await chega({ tipo: "despesaVeiculo" });
    expect(abrir).not.toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledTimes(2);
    expect(mostrarToast).toHaveBeenCalledWith(MSG_VEICULO_DESLIGADO);
    await chega({ tipo: "despesa" });
    expect(abrir).toHaveBeenCalledTimes(1);
  });
});
