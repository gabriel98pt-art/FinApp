// A folha Notificações (P9b) e, desde F5, o aviso de licença recusada com o atalho aos Ajustes.
import { Linking } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { lerLicenca } from "../../agendadas/avisos";
import FolhaNotificacoes from "./FolhaNotificacoes";

jest.mock("../../agendadas/avisos", () => ({ lerLicenca: jest.fn() }));
jest.mock("../../componentes/BottomSheet", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: { aberta: boolean; children: unknown }) =>
      p.aberta ? <View>{p.children as never}</View> : null,
  };
});
jest.mock("./useAlteracao", () => ({
  useAlteracao: () => ({ emCurso: false, alterar: jest.fn() }),
}));

const mockLer = lerLicenca as jest.Mock;
const AVISO = "Avisos no iPhone desligados";

beforeEach(() => jest.clearAllMocks());

describe("FolhaNotificacoes: avisos no iPhone", () => {
  it("licença recusada: diz que estão desligados e abre os Ajustes", async () => {
    mockLer.mockResolvedValue("recusada");
    const abrir = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    await render(<FolhaNotificacoes aberta aoFechar={jest.fn()} />);
    expect(await screen.findByText(AVISO)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Abrir Ajustes" }));
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it.each(["concedida", "por-decidir"])("licença %s: nada a avisar", async (estado) => {
    mockLer.mockResolvedValue(estado);
    await render(<FolhaNotificacoes aberta aoFechar={jest.fn()} />);
    await act(async () => {});
    expect(screen.queryByText(AVISO)).toBeNull();
    expect(screen.queryByRole("button", { name: "Abrir Ajustes" })).toBeNull();
  });

  it("não há interruptor novo: só os quatro tipos de sempre", async () => {
    mockLer.mockResolvedValue("recusada");
    await render(<FolhaNotificacoes aberta aoFechar={jest.fn()} />);
    await act(async () => {});
    expect(screen.getAllByRole("switch")).toHaveLength(4);
  });

  it("se a leitura da licença falhar, a folha abre na mesma sem o aviso", async () => {
    mockLer.mockRejectedValue(new Error("sem módulo"));
    await render(<FolhaNotificacoes aberta aoFechar={jest.fn()} />);
    await act(async () => {});
    expect(screen.getAllByRole("switch")).toHaveLength(4);
    expect(screen.queryByText(AVISO)).toBeNull();
  });
});
