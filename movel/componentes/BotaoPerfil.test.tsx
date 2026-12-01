import { fireEvent, render, screen } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { ConfigConta } from "@partilhado/types";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { irPara } from "../navegacao/irPara";
import LayoutConta from "../app/(conta)/_layout";
import BotaoPerfil from "./BotaoPerfil";

jest.mock("@partilhado/services/authService", () => ({
  sair: jest.fn(async () => {}),
  observarSessao: jest.fn(),
  mensagemDeErroAuth: () => "Não foi possível concluir. Tente de novo.",
}));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));

// O layout da conta sem a pilha de ecrãs nem o fundo: só interessa o que ele monta à volta deles.
jest.mock("expo-router", () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return { Stack, Redirect: () => null, router: {}, usePathname: () => "/" };
});
jest.mock("../componentes/FundoMesh", () => () => null);
jest.mock("../sessao/syncEstado", () => ({
  useContaPronta: () => true,
  useSyncEstadoStore: (ler: (s: { ligado: boolean; ligacaoConfirmada: boolean }) => unknown) =>
    ler({ ligado: true, ligacaoConfirmada: true }),
}));
jest.mock("../sessao/modoDemo", () => ({
  ...jest.requireActual("../sessao/modoDemo"),
  rotaDeArranque: () => null,
}));

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
  // Conta lida e com o cadastro feito: o layout da conta mostra a pilha.
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, nome: "Ana", foto: "", cadastroConcluido: true } as ConfigConta,
    carregado: true,
  });
});

describe("BotaoPerfil", () => {
  it("o botão diz o que faz, tem 44 de alvo e abre as Definições (a conta abre-se de lá)", async () => {
    await render(<BotaoPerfil />);
    const botao = screen.getByLabelText("Definições e conta");
    expect(botao).toHaveStyle({ width: 44, height: 44 });
    expect(botao).toHaveProp("accessibilityHint", "Abre as definições e a sua conta");
    await fireEvent.press(botao);
    expect(irPara).toHaveBeenCalledWith("definicoes");
    expect(irPara).not.toHaveBeenCalledWith("conta");
    expect(screen.queryByText("ana@exemplo.pt")).toBeNull();
  });

  it("o layout da conta já não monta folhas da conta nem o avatar (a Minha conta é um ecrã)", async () => {
    await render(<LayoutConta />);
    expect(screen.queryByLabelText("Definições e conta")).toBeNull();
    expect(screen.queryByText("ana@exemplo.pt")).toBeNull();
    expect(screen.queryByLabelText("Senha para apagar a conta")).toBeNull();
  });
});
