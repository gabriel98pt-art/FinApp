import { act, fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { limparEspelhos } from "../sessao/espelhos";
import { useSyncEstadoStore } from "../sessao/syncEstado";
import { irPara } from "../navegacao/irPara";
import FaixaSync from "./FaixaSync";

const mockCaixa = { pendentes: 0, quarentena: [] as unknown[] };
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", ...mockCaixa }),
}));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));

describe("FaixaSync", () => {
  beforeEach(() => {
    mockCaixa.pendentes = 0;
    mockCaixa.quarentena = [];
    limparEspelhos();
    useSyncEstadoStore.setState({ ligado: true });
  });

  it("não aparece enquanto carrega nem quando está em dia", async () => {
    await render(<FaixaSync />);
    expect(screen.queryByRole("alert")).toBeNull();
    await act(async () => useCfgStore.setState({ carregado: true }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("erro de sincronização avisa e oferece tentar novamente", async () => {
    const tentarNovamente = jest.fn();
    useSyncEstadoStore.setState({ tentarNovamente });
    await render(<FaixaSync />);
    await act(async () => useCfgStore.setState({ carregado: true, erro: true }));
    expect(screen.getByText("Não foi possível sincronizar.")).toBeTruthy();
    await fireEvent.press(screen.getByText("Tentar novamente"));
    expect(tentarNovamente).toHaveBeenCalledTimes(1);
  });

  it("sem ligação avisa que os dados são os do último acesso, sem botão", async () => {
    await render(<FaixaSync />);
    await act(async () => useSyncEstadoStore.setState({ ligado: false }));
    expect(screen.getByText("Sem ligação. Os dados são os do último acesso.")).toBeTruthy();
    expect(screen.queryByText("Tentar novamente")).toBeNull();
  });

  describe("caixa de saída", () => {
    beforeEach(async () => {
      await act(async () => useCfgStore.setState({ carregado: true }));
    });

    it("mostra quantos registos faltam enviar e leva à Caixa de saída", async () => {
      mockCaixa.pendentes = 3;
      await render(<FaixaSync />);
      expect(screen.getByText("3 registos por enviar")).toBeTruthy();
      expect(screen.queryByText(/recusado/)).toBeNull();
      await fireEvent.press(screen.getByText("Ver"));
      expect(irPara).toHaveBeenCalledWith("caixa");
    });

    it("mostra o que o servidor recusou, no singular e no plural", async () => {
      mockCaixa.quarentena = [{}];
      const { rerender } = await render(<FaixaSync />);
      expect(screen.getByText("1 registo recusado pelo servidor")).toBeTruthy();
      mockCaixa.quarentena = [{}, {}];
      await rerender(<FaixaSync />);
      expect(screen.getByText("2 registos recusados pelo servidor")).toBeTruthy();
    });

    it("com tudo enviado e a sincronização em dia não aparece nada", async () => {
      await render(<FaixaSync />);
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("convive com o aviso de sincronização", async () => {
      mockCaixa.pendentes = 1;
      await render(<FaixaSync />);
      await act(async () => useSyncEstadoStore.setState({ ligado: false }));
      expect(screen.getByText("Sem ligação. Os dados são os do último acesso.")).toBeTruthy();
      expect(screen.getByText("1 registo por enviar")).toBeTruthy();
    });

    describe("vibração (P10)", () => {
      beforeEach(() => jest.mocked(Haptics.notificationAsync).mockClear());

      it("vibra o aviso quando a quarentena passa de 0 a 1 e outra vez quando sobe", async () => {
        const { rerender } = await render(<FaixaSync />);
        expect(Haptics.notificationAsync).not.toHaveBeenCalled();
        mockCaixa.quarentena = [{}];
        await rerender(<FaixaSync />);
        expect(Haptics.notificationAsync).toHaveBeenCalledTimes(1);
        expect(Haptics.notificationAsync).toHaveBeenCalledWith(
          Haptics.NotificationFeedbackType.Warning,
        );
        mockCaixa.quarentena = [{}, {}];
        await rerender(<FaixaSync />);
        expect(Haptics.notificationAsync).toHaveBeenCalledTimes(2);
      });

      it("ao montar com recusados antigos não vibra", async () => {
        mockCaixa.quarentena = [{}];
        await render(<FaixaSync />);
        expect(Haptics.notificationAsync).not.toHaveBeenCalled();
      });

      it("quando a quarentena desce, ou só sobem os pendentes, não vibra", async () => {
        mockCaixa.quarentena = [{}, {}];
        const { rerender } = await render(<FaixaSync />);
        mockCaixa.quarentena = [{}];
        await rerender(<FaixaSync />);
        mockCaixa.pendentes = 4;
        await rerender(<FaixaSync />);
        expect(Haptics.notificationAsync).not.toHaveBeenCalled();
      });
    });
  });
});
