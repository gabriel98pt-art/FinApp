import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { limparEspelhos } from "../sessao/espelhos";
import { useSyncEstadoStore } from "../sessao/syncEstado";
import FaixaSync from "./FaixaSync";

describe("FaixaSync", () => {
  beforeEach(() => {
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
});
