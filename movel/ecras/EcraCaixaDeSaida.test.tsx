import { Share } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import {
  descartarDaQuarentena,
  reconectarAgora,
  recolocarDaQuarentena,
} from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { registrarErro } from "@partilhado/services/erroService";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { EcraCaixaDeSaida } from "./EcraCaixaDeSaida";

const mockCaixa = {
  fila: [] as unknown[],
  quarentena: [] as { id: string; criadoEm: number; patch: Record<string, unknown> }[],
  copias: [] as unknown[],
  avisos: new Set<() => void>(),
};
jest.mock("@partilhado/services/outbox", () => ({
  lerFila: () => mockCaixa.fila,
  lerQuarentena: () => mockCaixa.quarentena,
  lerCopiasBrutas: () => mockCaixa.copias,
  aoMudarFila: (_uid: string, cb: () => void) => {
    mockCaixa.avisos.add(cb);
    return () => mockCaixa.avisos.delete(cb);
  },
  reconectarAgora: jest.fn(async () => {}),
  recolocarDaQuarentena: jest.fn(async () => {}),
  descartarDaQuarentena: jest.fn(),
}));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));

const entrada = (id: string, patch: Record<string, unknown>) => ({
  id,
  criadoEm: new Date(2026, 6, 15, 9, 30).getTime(),
  patch,
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCaixa.fila = [];
  mockCaixa.quarentena = [];
  mockCaixa.copias = [];
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("EcraCaixaDeSaida", () => {
  it("vazia: diz que está tudo enviado", async () => {
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("Tudo enviado")).toBeTruthy();
    expect(screen.getByText("Não há registos à espera nem recusados.")).toBeTruthy();
    expect(screen.queryByText("Por enviar")).toBeNull();
    expect(screen.queryByText("Recusados pelo servidor")).toBeNull();
  });

  it("vazia, mas só com cópias ilegíveis: o título fica e a legenda diz que há dados para exportar", async () => {
    mockCaixa.copias = [{}];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("Tudo enviado")).toBeTruthy();
    expect(
      screen.getByText(
        "Nada à espera. Ficaram dados que não se conseguiram ler; pode exportá-los.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Não há registos à espera nem recusados.")).toBeNull();
  });

  it("com recusados e cópias, não aparece «Tudo enviado»", async () => {
    mockCaixa.copias = [{}];
    mockCaixa.quarentena = [
      entrada("q1", { "despesasCorrentes/k1": { descricao: "Café", valor: 250 } }),
    ];
    await render(<EcraCaixaDeSaida />);
    expect(screen.queryByText("Tudo enviado")).toBeNull();
    expect(screen.getByText("Recusados pelo servidor")).toBeTruthy();
  });

  it("mostra quantos registos faltam enviar e deixa tentar de novo", async () => {
    mockCaixa.fila = [{}, {}, {}];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("3 registos à espera de rede")).toBeTruthy();
    await fireEvent.press(screen.getByText("Tentar de novo"));
    expect(reconectarAgora).toHaveBeenCalledWith("A");
  });

  it("um só registo diz-se no singular", async () => {
    mockCaixa.fila = [{}];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("1 registo à espera de rede")).toBeTruthy();
  });

  it("a quarentena descreve cada registo recusado, com a hora", async () => {
    mockCaixa.quarentena = [
      entrada("q1", { "despesasCorrentes/k1": { descricao: "Café", valor: 250 } }),
    ];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("Recusados pelo servidor")).toBeTruthy();
    expect(screen.getByText("Despesa: Café (€ 2,50)")).toBeTruthy();
    expect(screen.getByText("15/07 às 09:30")).toBeTruthy();
  });

  it("tentar de novo numa recusada devolve-a à fila", async () => {
    mockCaixa.quarentena = [entrada("q1", { "receitas/r1": { descricao: "Salário", valor: 100 } })];
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Tentar de novo"));
    expect(recolocarDaQuarentena).toHaveBeenCalledWith("A", "q1");
  });

  it("descartar pede confirmação e só descarta se confirmar", async () => {
    mockCaixa.quarentena = [entrada("q1", { "receitas/r1": { valor: 100 } })];
    await render(<EcraCaixaDeSaida />);

    jest.mocked(confirmarAcao).mockResolvedValueOnce(false);
    await fireEvent.press(screen.getByText("Descartar"));
    await act(async () => {});
    expect(descartarDaQuarentena).not.toHaveBeenCalled();

    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText("Descartar"));
    await act(async () => {});
    expect(descartarDaQuarentena).toHaveBeenCalledWith("A", "q1");
    expect(jest.mocked(confirmarAcao).mock.calls[0][0]).toContain("Descartar este registo?");
    expect(jest.mocked(confirmarAcao).mock.calls[0][0]).toContain("o registo perde-se");
    expect(jest.mocked(confirmarAcao).mock.calls[0][1]).toEqual({
      verbo: "Descartar",
      perigo: true,
    });
  });

  it("uma falha ao tentar de novo avisa, não rebenta", async () => {
    mockCaixa.fila = [{}];
    jest.mocked(reconectarAgora).mockRejectedValueOnce(new Error("sem rede"));
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Tentar de novo"));
    await act(async () => {});
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível tentar de novo.");
  });

  it("não tem botão primário (o vermelho é só do Descartar)", async () => {
    mockCaixa.fila = [{}];
    mockCaixa.quarentena = [entrada("q1", { "receitas/r1": null })];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getAllByText("Tentar de novo")).toHaveLength(2);
    expect(screen.getAllByText("Descartar")).toHaveLength(1);
  });
});

describe("EcraCaixaDeSaida: Exportar", () => {
  const AGORA = Date.UTC(2026, 6, 17, 10, 0);
  const recusada = {
    id: "q1",
    criadoEm: Date.UTC(2026, 6, 15, 9, 30),
    patch: { "despesasCorrentes/k1": { descricao: "Café", valor: 250 } },
  };
  const copia = {
    chave: "finapp_outbox_conta-1",
    bruto: "{nao json",
    guardadoEm: Date.UTC(2026, 6, 14, 8, 0),
  };
  // O texto que sai, escrito à mão.
  const TEXTO = `{
  "app": "FinApp",
  "formato": 1,
  "exportadoEm": "2026-07-17T10:00:00.000Z",
  "quarentena": [
    {
      "criadoEm": "2026-07-15T09:30:00.000Z",
      "descricao": [
        "Despesa: Café (€ 2,50)"
      ],
      "patch": {
        "despesasCorrentes/k1": {
          "descricao": "Café",
          "valor": 250
        }
      }
    }
  ],
  "copiasBrutas": [
    {
      "origem": "fila",
      "guardadoEm": "2026-07-14T08:00:00.000Z",
      "bruto": "{nao json"
    }
  ]
}`;
  let partilhar: jest.SpiedFunction<typeof Share.share>;

  beforeEach(() => {
    useAuthStore.setState({
      status: "autenticado",
      sessao: { uid: "conta-1", email: "ana@exemplo.pt" },
    });
    jest.spyOn(Date, "now").mockReturnValue(AGORA);
    partilhar = jest
      .spyOn(Share, "share")
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    mockCaixa.quarentena = [recusada];
    mockCaixa.copias = [copia];
  });
  afterEach(() => jest.restoreAllMocks());

  it("não há botão quando não há quarentena nem cópias (a fila por enviar não conta)", async () => {
    mockCaixa.quarentena = [];
    mockCaixa.copias = [];
    mockCaixa.fila = [{}, {}];
    await render(<EcraCaixaDeSaida />);
    expect(screen.queryByText("Exportar")).toBeNull();
  });

  it("há botão só com a quarentena", async () => {
    mockCaixa.copias = [];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("Exportar")).toBeTruthy();
  });

  it("há botão só com cópias brutas", async () => {
    mockCaixa.quarentena = [];
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("Exportar")).toBeTruthy();
  });

  it("pergunta antes e só depois partilha o texto esperado", async () => {
    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});
    expect(confirmarAcao).toHaveBeenCalledTimes(1);
    const [mensagem, acao] = jest.mocked(confirmarAcao).mock.calls[0];
    expect(mensagem).toBe(
      "Exportar a caixa de saída?\nO texto inclui os valores e descrições destes registos. Partilhe só com quem vai ajudar a recuperá-los.",
    );
    expect(acao).toEqual({ verbo: "Exportar", perigo: false });
    expect(partilhar).toHaveBeenCalledTimes(1);
    expect(partilhar).toHaveBeenCalledWith({ message: TEXTO });
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("não exporta a fila por enviar nem muda nada na caixa", async () => {
    mockCaixa.fila = [{ id: "f1", criadoEm: 1, patch: { "receitas/r9": { valor: 987654 } } }];
    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});
    expect(partilhar.mock.calls[0][0].message).toBe(TEXTO);
    expect(partilhar.mock.calls[0][0].message).not.toContain("987654");
    expect(descartarDaQuarentena).not.toHaveBeenCalled();
    expect(recolocarDaQuarentena).not.toHaveBeenCalled();
    expect(reconectarAgora).not.toHaveBeenCalled();
    expect(mockCaixa.quarentena).toEqual([recusada]);
    expect(mockCaixa.copias).toEqual([copia]);
  });

  it("cancelar a pergunta não partilha nem avisa", async () => {
    jest.mocked(confirmarAcao).mockResolvedValueOnce(false);
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});
    expect(partilhar).not.toHaveBeenCalled();
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("fechar a folha de partilha sem enviar não é erro", async () => {
    partilhar.mockResolvedValueOnce({ action: Share.dismissedAction, activityType: undefined });
    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});
    expect(partilhar).toHaveBeenCalledTimes(1);
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("um erro avisa, vai para erros_app e nunca leva o texto exportado", async () => {
    partilhar.mockImplementationOnce(async ({ message }) => {
      throw new Error(`falhou com ${message}`);
    });
    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível exportar.");
    expect(registrarErro).toHaveBeenCalledTimes(1);
    const [uid, erro] = jest.mocked(registrarErro).mock.calls[0];
    expect(uid).toBe("conta-1");
    expect(erro.mensagem).toBe("Caixa de saída: exportar falhou (Error)");
    expect(JSON.stringify(erro)).not.toContain("Café");
    // O botão volta a estar livre para outra tentativa.
    jest.mocked(confirmarAcao).mockResolvedValueOnce(true);
    await fireEvent.press(screen.getByText("Exportar"));
    await act(async () => {});
    expect(partilhar).toHaveBeenCalledTimes(2);
  });

  it("um toque de cada vez: com a pergunta aberta, outro toque não faz nada", async () => {
    let responder: (ok: boolean) => void = () => {};
    jest
      .mocked(confirmarAcao)
      .mockImplementationOnce(() => new Promise<boolean>((r) => (responder = r)));
    await render(<EcraCaixaDeSaida />);
    await fireEvent.press(screen.getByText("Exportar"));
    await fireEvent.press(screen.getByRole("button", { name: /Exportar/ }));
    expect(confirmarAcao).toHaveBeenCalledTimes(1);
    await act(async () => responder(true));
    expect(partilhar).toHaveBeenCalledTimes(1);
  });
});
