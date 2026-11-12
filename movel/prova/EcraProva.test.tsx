import { render, screen, waitFor, fireEvent } from "@testing-library/react-native";
import { sair } from "@partilhado/services/authService";
import { ErroLeitorPdf } from "../pdf/erroLeitor";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { EcraProva } from "./EcraProva";

jest.mock("@partilhado/services/authService", () => ({
  sair: jest.fn(),
  observarSessao: jest.fn(),
  mensagemDeErroAuth: () => "Não foi possível concluir. Tente de novo.",
}));
// O toast real agenda um temporizador de 2,4 s que ficava pendente no fim do teste.
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
// O expo-router real não corre no jest (módulos ESM); só interessa o `router.push`.
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
const variante = (v: string) => {
  jest.requireMock("expo-constants").default.expoConfig.extra = { variante: v };
};
const mockLer = jest.fn();
jest.mock("../pdf/useLeitorPdf", () => ({
  useLeitorPdf: () => ({ vista: null, ler: mockLer, cancelar: jest.fn() }),
}));
jest.mock("../pdf/recursos", () => ({ base64DoExtratoTeste: async () => "JVBER" }));

describe("EcraProva", () => {
  beforeEach(() => {
    mockLer.mockReset();
    useCfgStore.setState({
      cfg: {
        ...CONFIG_PADRAO,
        contasCartoes: ["Visa"],
        tipoCartao: { Visa: "credit" },
        diaFechamentoFatura: {},
      },
      carregado: true,
    });
    // `cicloDaFatura(mes)` é o mês anterior: uma compra no cartão no mês passado cai na fatura de agora.
    const [ano, mes] = mesAtual().split("-").map(Number);
    const anterior =
      mes === 1 ? `${ano - 1}-12-15` : `${ano}-${String(mes - 1).padStart(2, "0")}-15`;
    useDespesasStore.setState({
      itens: [
        {
          id: "d1",
          descricao: "Compra",
          valor: 12345,
          data: anterior,
          categoria: "Outros",
          contaCartao: "Visa",
        },
      ],
      carregado: true,
    });
  });

  it("mostra hoje, o mês atual e a fatura do cartão", async () => {
    await render(<EcraProva />);
    expect(screen.getByText(hojeIso())).toBeTruthy();
    expect(screen.getAllByText(mesAtual()).length).toBeGreaterThan(0);
    expect(screen.getByText("Visa")).toBeTruthy();
    expect(screen.getByText(/123,45/)).toBeTruthy();
  });

  it("lista os dados reais lidos da conta, só em leitura", async () => {
    useReceitasStore.setState({
      itens: [
        { id: "r1", descricao: "Salário", valor: 1, data: `${mesAtual()}-01`, fonte: "S" },
        { id: "r2", descricao: "Antigo", valor: 1, data: "2020-01-01", fonte: "S" },
      ],
      carregado: true,
    });
    await render(<EcraProva />);
    expect(screen.getByText("Sincronização")).toBeTruthy();
    expect(screen.getByText(`Receitas de ${mesAtual()}`)).toBeTruthy();
    // Receitas do mês: 1 das 2; despesas do mês: 1; cartões de crédito: 1; passos para desfazer: 0.
    expect(screen.getByText("Passos para desfazer")).toBeTruthy();
    expect(screen.queryByText("Ler PDF de teste")).toBeTruthy();
  });

  it("sair chama o serviço e, se falhar, avisa em vez de calar", async () => {
    jest.mocked(sair).mockRejectedValueOnce(new Error("rede"));
    await render(<EcraProva />);
    await fireEvent.press(screen.getByText("Sair"));
    await waitFor(() =>
      expect(mostrarToast).toHaveBeenCalledWith("Não foi possível concluir. Tente de novo."),
    );
    expect(sair).toHaveBeenCalled();
  });

  it("lê o PDF e mostra as linhas do leitor ActivoBank", async () => {
    mockLer.mockResolvedValue([
      [
        { str: "SALDO INICIAL", transform: [0, 0, 0, 0, 46, 500] },
        { str: "190.14", transform: [0, 0, 0, 0, 528, 500] },
        { str: "3.02", transform: [0, 0, 0, 0, 56.7, 396] },
        { str: "340.00", transform: [0, 0, 0, 0, 356.3, 396] },
        { str: "530.14", transform: [0, 0, 0, 0, 528, 396] },
        { str: "TRF. P/O ALGUEM", transform: [0, 0, 0, 0, 114.5, 396.8] },
      ],
    ]);
    await render(<EcraProva />);
    await fireEvent.press(screen.getByText("Ler PDF de teste"));
    await waitFor(() => expect(screen.getByText("1 linhas")).toBeTruthy());
    expect(mockLer).toHaveBeenCalledWith("JVBER");
  });

  it("mostra o erro quando a leitura falha", async () => {
    mockLer.mockRejectedValue(new ErroLeitorPdf("arranque", "texto do PDF"));
    await render(<EcraProva />);
    await fireEvent.press(screen.getByText("Ler PDF de teste"));
    expect(await screen.findByText("ErroLeitorPdf_arranque")).toBeTruthy();
    expect(screen.queryByText(/texto do PDF/)).toBeNull();
  });

  it("o botão da vitrine só aparece na variante development e abre /vitrine", async () => {
    variante("production");
    await render(<EcraProva />);
    expect(screen.queryByText("Abrir vitrine")).toBeNull();
    variante("development");
    await render(<EcraProva />);
    await fireEvent.press(screen.getByText("Abrir vitrine"));
    expect(jest.requireMock("expo-router").router.push).toHaveBeenCalledWith("/vitrine");
    variante("");
  });
});
