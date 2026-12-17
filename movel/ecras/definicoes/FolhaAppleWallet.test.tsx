import { Linking } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { juntarARever, lerARever } from "../../atalho/filaAtalho";
import { usePedidoRegistoStore } from "../../navegacao/pedidoRegisto";
import FolhaAppleWallet, { pedidoDoItemARever } from "./FolhaAppleWallet";

const mockMemoria = new Map<string, string>();
jest.mock("@partilhado/services/plataformaOutbox", () => ({
  armazem: () => ({
    getItem: (k: string) => mockMemoria.get(k) ?? null,
    setItem: (k: string, v: string) => {
      mockMemoria.set(k, v);
    },
  }),
  aoRetomar: () => () => {},
}));

jest.mock("../../componentes/EcraSobreposto", () => ({
  ...jest.requireActual("../../componentes/EcraSobreposto"),
  __esModule: true,
  default: jest.requireActual("../folhaDeTeste").default,
}));

beforeEach(() => {
  mockMemoria.clear();
  usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "u1", email: null } });
  useCfgStore.setState({
    cfg: { ...CONFIG_PADRAO, contasCartoes: ["Conta à ordem", "Cartão principal"] },
    carregado: true,
    erro: false,
  });
});

describe("FolhaAppleWallet", () => {
  it("mostra os 5 passos, os cartões cadastrados e abre o app Atalhos", async () => {
    const abrirUrl = jest.spyOn(Linking, "openURL").mockResolvedValueOnce(undefined);
    await render(<FolhaAppleWallet aberta aoFechar={jest.fn()} />);

    expect(screen.getByText("Como configurar")).toBeTruthy();
    expect(screen.getByText("Abra o app Atalhos")).toBeTruthy();
    expect(screen.getByText("Cartão principal")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Abrir Atalhos" }));
    expect(abrirUrl).toHaveBeenCalledWith("shortcuts://");
  });

  it("mostra itens por rever, permite descartar ou abrir registo pré-preenchido", async () => {
    const store = {
      getItem: (k: string) => mockMemoria.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mockMemoria.set(k, v);
      },
    };
    juntarARever(store, "u1", [
      {
        nome: "compra1.json",
        motivo: "Cartão não reconhecido.",
        resumo: "Continente · 18,40 €",
        bruto: JSON.stringify({ valor: "18,40 €", comerciante: "Continente", cartao: "Outro" }),
        recebidoEm: 1000,
      },
      {
        nome: "compra2.json",
        motivo: "Valor em falta.",
        resumo: "Café",
        bruto: JSON.stringify({ valor: "", comerciante: "Café", cartao: "Cartão principal" }),
        recebidoEm: 2000,
      },
    ]);

    const aoFechar = jest.fn();
    const { rerender } = await render(<FolhaAppleWallet aberta aoFechar={aoFechar} />);

    expect(screen.getByText("Por rever (2)")).toBeTruthy();
    expect(screen.getByText("Continente · 18,40 €")).toBeTruthy();

    // Descarta o segundo item.
    const descartarBotoes = screen.getAllByRole("button", { name: "Descartar pagamento" });
    await fireEvent.press(descartarBotoes[1]);
    expect(lerARever(store, "u1")).toHaveLength(1);

    // Registar manualmente fecha a tela e, ao fechar, guarda o pedido pré-preenchido.
    await fireEvent.press(screen.getByRole("button", { name: "Registar manualmente" }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(lerARever(store, "u1")).toHaveLength(0);

    await rerender(<FolhaAppleWallet aberta={false} aoFechar={aoFechar} />);
    expect(usePedidoRegistoStore.getState().pedido).toEqual({
      tipo: "despesa",
      valor: 1840,
      descricao: "Continente",
    });
  });

  it("pedidoDoItemARever tolera JSON inválido sem rebentar", () => {
    expect(
      pedidoDoItemARever({
        nome: "x.json",
        motivo: "Ilegível",
        resumo: "x",
        bruto: "{quebrado",
        recebidoEm: 1,
      }),
    ).toEqual({ tipo: "despesa" });
  });
});
