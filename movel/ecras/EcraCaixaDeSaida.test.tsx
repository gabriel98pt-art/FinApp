import { act, fireEvent, render, screen } from "@testing-library/react-native";
import {
  descartarDaQuarentena,
  reconectarAgora,
  recolocarDaQuarentena,
} from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { EcraCaixaDeSaida } from "./EcraCaixaDeSaida";

const mockCaixa = {
  fila: [] as unknown[],
  quarentena: [] as { id: string; criadoEm: number; patch: Record<string, unknown> }[],
  avisos: new Set<() => void>(),
};
jest.mock("@partilhado/services/outbox", () => ({
  lerFila: () => mockCaixa.fila,
  lerQuarentena: () => mockCaixa.quarentena,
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
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
});

describe("EcraCaixaDeSaida", () => {
  it("vazia: diz que está tudo enviado", async () => {
    await render(<EcraCaixaDeSaida />);
    expect(screen.getByText("Tudo enviado")).toBeTruthy();
    expect(screen.queryByText("Por enviar")).toBeNull();
    expect(screen.queryByText("Recusados pelo servidor")).toBeNull();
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
