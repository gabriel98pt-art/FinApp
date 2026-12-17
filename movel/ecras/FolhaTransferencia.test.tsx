import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { editarTransferencia, registarTransferencia } from "../registo/registarTransferencias";
import { fixarRelogio } from "./dadosDeTeste";
import FolhaTransferencia from "./FolhaTransferencia";

jest.mock("../registo/registarTransferencias", () => ({
  registarTransferencia: jest.fn(),
  editarTransferencia: jest.fn(),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
let aoFicarFechada: (() => void) | undefined;
let temAlteracoes: boolean | undefined;
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      if (props.titulo.includes("transferência")) {
        aoFicarFechada = props.aoFicarFechada;
        temAlteracoes = props.temAlteracoes;
      }
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/EcraSobreposto", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      if (props.titulo.includes("transferência")) {
        aoFicarFechada = props.aoFicarFechada;
        temAlteracoes = props.temAlteracoes;
      }
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("../componentes/PainelFlutuante", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
      temAlteracoes?: boolean;
    }) => {
      if (props.titulo.includes("transferência")) {
        aoFicarFechada = props.aoFicarFechada;
        temAlteracoes = props.temAlteracoes;
      }
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

const registar = registarTransferencia as jest.Mock;
const editar = editarTransferencia as jest.Mock;

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: null } });
  useCfgStore.setState({
    cfg: { ...useCfgStore.getState().cfg, contasCartoes: ["Conta D", "Conta E"] },
    carregado: true,
    erro: false,
  });
  useTransferenciasStore.setState({
    itens: [
      {
        id: "t1",
        data: "2026-07-12",
        de: "Conta E",
        para: "Conta D",
        valor: 2500,
        descricao: "Renda",
        nota: "Julho",
      },
    ],
    carregado: true,
    erro: false,
  });
});

const montar = async (editandoId: string | null) => {
  const aoFechar = jest.fn();
  const aoPedirApagar = jest.fn();
  await render(
    <FolhaTransferencia
      aberta
      editandoId={editandoId}
      aoFechar={aoFechar}
      aoPedirApagar={aoPedirApagar}
    />,
  );
  return { aoFechar, aoPedirApagar };
};

describe("FolhaTransferencia", () => {
  it("criar: grava os campos tal como estão e fecha com o aviso", async () => {
    registar.mockImplementation(async (_u, _e, avisar: (m: string) => void) => {
      avisar("Transferência registada");
      return { estado: "pedido" };
    });
    const { aoFechar } = await montar(null);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    expect(registar).toHaveBeenCalledWith(
      "A",
      { valor: null, data: "2026-07-15", de: "", para: "", descricao: "" },
      expect.any(Function),
    );
    expect(mostrarToast).toHaveBeenCalledWith("Transferência registada");
    expect(aoFechar).toHaveBeenCalledTimes(1);
  });

  it("editar: abre com a descrição e a nota juntas e grava pelo id", async () => {
    editar.mockResolvedValue({ estado: "pedido" });
    await montar("t1");
    expect(screen.getByRole("header", { name: "Editar transferência" })).toBeTruthy();
    expect(screen.getByLabelText("Descrição (opcional)").props.value).toBe("Renda — Julho");
    await fireEvent.press(screen.getByRole("button", { name: "Guardar alterações" }));
    expect(editar).toHaveBeenCalledWith(
      "A",
      "t1",
      {
        valor: 2500,
        data: "2026-07-12",
        de: "Conta E",
        para: "Conta D",
        descricao: "Renda — Julho",
        descricaoDeAbertura: "Renda — Julho",
      },
      expect.any(Function),
    );
  });

  it("uma recusa fica na folha, com a frase, e deixa repetir", async () => {
    registar.mockResolvedValue({ estado: "invalido", erro: "Valor inválido." });
    await montar(null);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    expect(screen.getByText("Valor inválido.")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Registar transferência" }).props.accessibilityState
        .disabled,
    ).toBe(false);
  });

  it("«Guardado no telemóvel»: a folha troca o formulário por «Concluir»", async () => {
    registar.mockImplementation(async (_u, _e, avisar: (m: string) => void) => {
      avisar("Guardado no telemóvel. Será enviado quando houver rede.");
      return { estado: "pedido" };
    });
    await montar(null);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    expect(screen.getByText(/Guardado no telemóvel/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Concluir" })).toBeTruthy();
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("«Apagar transferência» fecha a folha e só pede ao ecrã depois de ela sair", async () => {
    const { aoFechar, aoPedirApagar } = await montar("t1");
    await fireEvent.press(screen.getByRole("button", { name: "Apagar transferência" }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    expect(aoPedirApagar).not.toHaveBeenCalled();
    await act(async () => aoFicarFechada?.());
    expect(aoPedirApagar).toHaveBeenCalledWith("t1");
    // Só uma vez: a saída seguinte já não pede nada.
    await act(async () => aoFicarFechada?.());
    expect(aoPedirApagar).toHaveBeenCalledTimes(1);
  });

  it("criar nunca oferece apagar; só avisa «Descartar alterações?» depois de mexer", async () => {
    await montar(null);
    expect(screen.queryByRole("button", { name: "Apagar transferência" })).toBeNull();
    expect(temAlteracoes).toBe(false);
    await fireEvent.changeText(screen.getByLabelText("Descrição (opcional)"), "x");
    expect(temAlteracoes).toBe(true);
  });

  it("sem sessão diz que a sessão terminou", async () => {
    useAuthStore.setState({ status: "deslogado", sessao: null });
    await montar(null);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    expect(mostrarToast).toHaveBeenCalledWith("A sessão terminou. Entre de novo para guardar.");
    expect(registar).not.toHaveBeenCalled();
  });
});
