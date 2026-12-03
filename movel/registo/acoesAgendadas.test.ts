import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import type { Agendada } from "../agendadas/agendadas";
import { usePedidoAgendadaStore } from "../agendadas/pedidoAgendada";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { abrirAgendada, apagarDoSino, confirmarDoSino, descartarDoSino } from "./acoesAgendadas";
import { confirmarAgendada, removerAgendada } from "./registarAgendadas";

jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn() }));
jest.mock("./registarAgendadas", () => ({
  confirmarAgendada: jest.fn(),
  removerAgendada: jest.fn(),
}));

const agendada: Agendada = {
  id: "g1",
  tipo: "despesa",
  descricao: "Renda",
  valor: 85000,
  data: "2026-12-03",
  etiqueta: "Casa",
  conta: "",
  criadoEm: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, contasCartoes: [] } });
  usePedidoAgendadaStore.setState({ pedido: null });
});

describe("acoes dos agendados no sino", () => {
  it("Confirmar grava e não devolve erro", async () => {
    (confirmarAgendada as jest.Mock).mockResolvedValue({ estado: "pedido" });
    await expect(confirmarDoSino(agendada)).resolves.toBeNull();
    expect(confirmarAgendada).toHaveBeenCalledWith("A", agendada, expect.anything());
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("Confirmar que não dá devolve o porquê (o sino abre Editar e confirmar) e não avisa", async () => {
    (confirmarAgendada as jest.Mock).mockResolvedValue({ estado: "invalido", erro: "Sem cartão" });
    await expect(confirmarDoSino(agendada)).resolves.toBe("Sem cartão");
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("recusa do servidor e gravação guardada no telemóvel avisam pelo toast", async () => {
    (confirmarAgendada as jest.Mock).mockResolvedValueOnce({
      estado: "recusado",
      erro: "Recusado",
    });
    await confirmarDoSino(agendada);
    expect(mostrarToast).toHaveBeenLastCalledWith("Recusado");
    (confirmarAgendada as jest.Mock).mockResolvedValueOnce({ estado: "guardado" });
    await confirmarDoSino(agendada);
    expect(mostrarToast).toHaveBeenLastCalledWith(MSG_PENDENTE);
  });

  it("sem sessão nada se grava e o toque não fica calado", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await expect(confirmarDoSino(agendada)).resolves.toBeNull();
    await descartarDoSino(agendada);
    expect(confirmarAgendada).not.toHaveBeenCalled();
    expect(removerAgendada).not.toHaveBeenCalled();
    expect(mostrarToast).toHaveBeenCalledTimes(2);
  });

  it("Não aconteceu descarta sem perguntar, com o aviso «Descartado»", async () => {
    (removerAgendada as jest.Mock).mockResolvedValue({ estado: "pedido" });
    await descartarDoSino(agendada);
    expect(confirmarAcao).not.toHaveBeenCalled();
    expect(removerAgendada).toHaveBeenCalledWith("A", "g1", "Descartado");
  });

  it("Apagar pergunta antes; sem confirmação nada se apaga", async () => {
    (removerAgendada as jest.Mock).mockResolvedValue({ estado: "pedido" });
    (confirmarAcao as jest.Mock).mockResolvedValueOnce(false);
    await apagarDoSino(agendada);
    expect(removerAgendada).not.toHaveBeenCalled();
    (confirmarAcao as jest.Mock).mockResolvedValueOnce(true);
    await apagarDoSino(agendada);
    expect(removerAgendada).toHaveBeenCalledWith("A", "g1", "Agendado apagado");
  });

  it("abrir deixa o pedido para a barra de abas", () => {
    abrirAgendada(agendada, "confirmar", "porquê");
    expect(usePedidoAgendadaStore.getState().pedido).toEqual({
      agendada,
      modo: "confirmar",
      aviso: "porquê",
    });
    usePedidoAgendadaStore.getState().fechar();
    expect(usePedidoAgendadaStore.getState().pedido).toBeNull();
  });
});
