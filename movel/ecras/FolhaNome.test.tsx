// A folha do nome (lote A2). O fluxo completo ligado ao ecrã está em `EcraContaEscrita.test.tsx`;
// aqui só a folha, com o registo simulado.
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { guardarNome } from "../registo/registarConta";
import FolhaNome from "./conta/FolhaNome";

jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../registo/registarConta", () => ({ guardarNome: jest.fn() }));
jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const campo = () => screen.getByLabelText("Nome");
const guardar = () => screen.getByRole("button", { name: "Guardar" });

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, nome: "Ana" }, carregado: true, erro: false });
  jest
    .mocked(guardarNome)
    .mockImplementation(
      async (_uid, _nome, avisar) => (avisar?.("Nome guardado"), { estado: "pedido" }),
    );
});

describe("FolhaNome", () => {
  it("abre com o nome guardado, «Como quer ser chamado» e o «Guardar» desligado", async () => {
    await render(<FolhaNome aberta aoFechar={() => {}} />);
    expect(campo().props.value).toBe("Ana");
    expect(campo().props.placeholder).toBe("Como quer ser chamado");
    expect(guardar()).toBeDisabled();
    expect(screen.getByText("O nome é opcional.")).toBeTruthy();
  });

  it("guardar grava o texto, avisa e fecha a folha", async () => {
    const aoFechar = jest.fn();
    await render(<FolhaNome aberta aoFechar={aoFechar} />);
    await fireEvent.changeText(campo(), "Ana Silva");
    await fireEvent.press(guardar());
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
    expect(guardarNome).toHaveBeenCalledWith("A", "Ana Silva", expect.any(Function));
    expect(mostrarToast).toHaveBeenCalledWith("Nome guardado");
  });

  it("uma recusa mostra a frase, deixa a folha aberta e deixa repetir", async () => {
    jest.mocked(guardarNome).mockResolvedValueOnce({ estado: "recusado", erro: "Sem rede." });
    const aoFechar = jest.fn();
    await render(<FolhaNome aberta aoFechar={aoFechar} />);
    await fireEvent.changeText(campo(), "Bia");
    await fireEvent.press(guardar());
    await waitFor(() => expect(screen.getByText("Sem rede.")).toBeTruthy());
    expect(aoFechar).not.toHaveBeenCalled();
    await fireEvent.press(guardar());
    await waitFor(() => expect(aoFechar).toHaveBeenCalledTimes(1));
  });
});
