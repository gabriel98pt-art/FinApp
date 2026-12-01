import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { sair } from "@partilhado/services/authService";
import { sairDoGoogle } from "../conta/entrarSocial";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { ConfigConta } from "@partilhado/types";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { confirmarAcao } from "./ConfirmarAcao";
import { irPara } from "../navegacao/irPara";
import LayoutConta from "../app/(conta)/_layout";
import BotaoPerfil, {
  abrirApagarConta,
  abrirMinhaConta,
  FolhasDaConta,
  perguntaDeSair,
} from "./BotaoPerfil";

jest.mock("@partilhado/services/authService", () => ({
  sair: jest.fn(async () => {}),
  observarSessao: jest.fn(),
  mensagemDeErroAuth: () => "Não foi possível concluir. Tente de novo.",
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../conta/entrarSocial", () => ({
  ...jest.requireActual("../conta/entrarSocial"),
  sairDoGoogle: jest.fn(async () => {}),
}));
jest.mock("./ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
const mockPendentes = { n: 0 };
jest.mock("../sessao/useCaixaDeSaida", () => ({
  useCaixaDeSaida: () => ({ uid: "A", pendentes: mockPendentes.n, quarentena: [] }),
}));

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

let aoFicarFechada: (() => void) | undefined;
jest.mock("./BottomSheet", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: { aberta: boolean; children: unknown; aoFicarFechada?: () => void }) => {
      // Só a «Minha conta» tem `aoFicarFechada` (a folha da senha também usa a BottomSheet).
      if (p.aoFicarFechada) aoFicarFechada = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});

beforeEach(() => {
  jest.clearAllMocks();
  mockPendentes.n = 0;
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "ana@exemplo.pt" } });
  // Conta lida e com o cadastro feito: o layout da conta mostra a pilha.
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, nome: "Ana", foto: "", cadastroConcluido: true } as ConfigConta,
    carregado: true,
  });
});

describe("perguntaDeSair", () => {
  it("sem pacotes por enviar é só a pergunta", () => {
    expect(perguntaDeSair(0)).toBe("Sair da conta?");
  });
  it("com pacotes avisa quantos e que ficam guardados", () => {
    expect(perguntaDeSair(1)).toContain("1 registo por enviar");
    expect(perguntaDeSair(3)).toContain("3 registos por enviar");
    expect(perguntaDeSair(3)).toContain("Ficam guardados no telemóvel");
  });
});

describe("BotaoPerfil", () => {
  it("o botão diz o que faz, tem 44 de alvo e abre as Definições (não a folha)", async () => {
    await render(
      <>
        <BotaoPerfil />
        <FolhasDaConta />
      </>,
    );
    const botao = screen.getByLabelText("Definições e conta");
    expect(botao).toHaveStyle({ width: 44, height: 44 });
    expect(botao).toHaveProp("accessibilityHint", "Abre as definições e a sua conta");
    await fireEvent.press(botao);
    expect(irPara).toHaveBeenCalledWith("definicoes");
    expect(screen.queryByText("ana@exemplo.pt")).toBeNull();
  });

  it("a folha mostra o nome (no campo, para o mudar) e o e-mail", async () => {
    await render(
      <>
        <BotaoPerfil />
        <FolhasDaConta />
      </>,
    );
    await act(async () => abrirMinhaConta());
    expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
    expect(screen.getByDisplayValue("Ana")).toBeTruthy();
  });

  it("sair pergunta primeiro, só depois de a folha fechar, e sai se confirmar", async () => {
    jest.mocked(confirmarAcao).mockResolvedValue(true);
    await render(
      <>
        <BotaoPerfil />
        <FolhasDaConta />
      </>,
    );
    await act(async () => abrirMinhaConta());
    await fireEvent.press(screen.getByText("Sair"));
    expect(confirmarAcao).not.toHaveBeenCalled();
    await act(async () => aoFicarFechada?.());
    expect(confirmarAcao).toHaveBeenCalledWith("Sair da conta?", { verbo: "Sair", perigo: false });
    expect(sair).toHaveBeenCalledTimes(1);
    // O Google sai antes do Firebase: depois já não havia sessão para saber se a conta o tem.
    expect(jest.mocked(sairDoGoogle).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(sair).mock.invocationCallOrder[0],
    );
  });

  it("com pacotes por enviar a pergunta avisa, e cancelar não sai", async () => {
    mockPendentes.n = 2;
    jest.mocked(confirmarAcao).mockResolvedValue(false);
    await render(
      <>
        <BotaoPerfil />
        <FolhasDaConta />
      </>,
    );
    await act(async () => abrirMinhaConta());
    await fireEvent.press(screen.getByText("Sair"));
    await act(async () => aoFicarFechada?.());
    expect(jest.mocked(confirmarAcao).mock.calls[0][0]).toContain("2 registos por enviar");
    expect(sair).not.toHaveBeenCalled();
  });

  it("uma falha ao sair vai para o aviso", async () => {
    jest.mocked(confirmarAcao).mockResolvedValue(true);
    jest.mocked(sair).mockRejectedValueOnce(new Error("rede"));
    await render(
      <>
        <BotaoPerfil />
        <FolhasDaConta />
      </>,
    );
    await act(async () => abrirMinhaConta());
    await fireEvent.press(screen.getByText("Sair"));
    await act(async () => aoFicarFechada?.());
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível concluir. Tente de novo.");
  });

  it("as Definições abrem a mesma Minha conta e a mesma folha de apagar a conta", async () => {
    await render(
      <>
        <BotaoPerfil />
        <FolhasDaConta />
      </>,
    );
    expect(screen.queryByText("ana@exemplo.pt")).toBeNull();
    await act(async () => abrirMinhaConta());
    expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
    expect(screen.queryByLabelText("Senha para apagar a conta")).toBeNull();
    await act(async () => abrirApagarConta());
    expect(screen.getByLabelText("Senha para apagar a conta")).toBeTruthy();
  });

  it("as folhas abrem sem o avatar montado (nas Definições o topo mostra Voltar)", async () => {
    // Com o defeito as folhas viviam no avatar do cabeçalho: sem ele, a linha não abria nada.
    await render(<LayoutConta />);
    expect(screen.queryByLabelText("Definições e conta")).toBeNull();
    await act(async () => abrirMinhaConta());
    expect(screen.getByText("ana@exemplo.pt")).toBeTruthy();
  });
});
