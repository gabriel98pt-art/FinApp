// O espelho dos agendados: o que o banco devolve entra na store (só o que tem a forma certa), os
// avisos do sistema acertam-se a cada mudança da lista e desligar larga tudo.
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { registrarErro } from "@partilhado/services/erroService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { ouvirToques, prepararAvisos, reconciliarAvisos } from "../agendadas/avisos";
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import { iniciarAgendadas } from "./registarAgendadas";

type Sucesso = (snap: { val: () => unknown }) => void;
const mockOuvinte: { sucesso?: Sucesso; erro?: (e: Error) => void; parado: boolean } = {
  parado: false,
};
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: null } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  push: () => ({ key: "NOVO" }),
  onValue: (_r: unknown, sucesso: Sucesso, erro: (e: Error) => void) => {
    mockOuvinte.sucesso = sucesso;
    mockOuvinte.erro = erro;
    mockOuvinte.parado = false;
    return () => {
      mockOuvinte.parado = true;
    };
  },
}));
jest.mock("../agendadas/avisos", () => ({
  prepararAvisos: jest.fn(async () => {}),
  pedirLicencaSePorDecidir: jest.fn(async () => {}),
  reconciliarAvisos: jest.fn(async () => {}),
  ouvirToques: jest.fn(() => jest.fn()),
}));

const bom = {
  tipo: "despesa",
  descricao: "Renda",
  valor: 85000,
  data: "2026-12-20",
  etiqueta: "Casa",
  conta: "",
  criadoEm: 1,
};

beforeEach(() => {
  jest.clearAllMocks();
  useAgendadasStore.setState({ itens: [], carregado: false, erro: false });
  useCfgStore.setState({ cfg: { ...CONFIG_PADRAO, currency: "EUR" } });
});

describe("iniciarAgendadas", () => {
  it("o toque num aviso pede os Lembretes, e desligar deixa de ouvir", () => {
    usePedidoLembretesStore.getState().limpar();
    const parar = iniciarAgendadas("A");
    const [aoTocar] = (ouvirToques as jest.Mock).mock.calls[0];
    const desligar = (ouvirToques as jest.Mock).mock.results[0].value;
    aoTocar();
    expect(usePedidoLembretesStore.getState().pedido).toEqual({ rota: null });
    parar();
    expect(desligar).toHaveBeenCalled();
    usePedidoLembretesStore.getState().limpar();
  });

  it("prepara os avisos e acerta-os já com o que está guardado no telemóvel", () => {
    const parar = iniciarAgendadas("A");
    expect(prepararAvisos).toHaveBeenCalledTimes(1);
    expect(reconciliarAvisos).toHaveBeenCalledTimes(1);
    parar();
  });

  it("o que o banco devolve entra na store e cada mudança da lista acerta os avisos", () => {
    const parar = iniciarAgendadas("A");
    (reconciliarAvisos as jest.Mock).mockClear();
    mockOuvinte.sucesso!({ val: () => ({ g1: bom, mau: { tipo: "despesa", valor: 1.5 } }) });
    const estado = useAgendadasStore.getState();
    expect(estado.itens.map((a) => a.id)).toEqual(["g1"]);
    expect(estado.carregado).toBe(true);
    expect(reconciliarAvisos).toHaveBeenCalledTimes(1);
    expect((reconciliarAvisos as jest.Mock).mock.calls[0][0]).toBe(estado.itens);
    expect((reconciliarAvisos as jest.Mock).mock.calls[0][1]).toBe("EUR");
    parar();
  });

  it("um erro do banco fica registado e marca a store, sem lançar", () => {
    const parar = iniciarAgendadas("A");
    mockOuvinte.erro!(new Error("permission_denied"));
    expect(useAgendadasStore.getState().erro).toBe(true);
    expect(registrarErro).toHaveBeenCalledWith(
      "A",
      expect.objectContaining({ mensagem: expect.stringContaining("permission_denied") }),
    );
    parar();
  });

  it("desligar larga o ouvinte do banco e deixa de acertar os avisos", () => {
    const parar = iniciarAgendadas("A");
    parar();
    expect(mockOuvinte.parado).toBe(true);
    (reconciliarAvisos as jest.Mock).mockClear();
    useAgendadasStore.setState({ itens: [] });
    expect(reconciliarAvisos).not.toHaveBeenCalled();
  });
});
