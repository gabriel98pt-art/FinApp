import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { fixarRelogio } from "./dadosDeTeste";
import SecaoTransferencias from "./SecaoTransferencias";

// O menu de cada linha é uma folha: a ação só corre depois de ela sair.
const fechadas: Record<string, (() => void) | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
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
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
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
    }) => {
      fechadas[props.titulo] = props.aoFicarFechada;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  useCfgStore.setState({
    cfg: {
      ...useCfgStore.getState().cfg,
      contasCartoes: ["Conta D", "Conta E"],
      modoDiscreto: false,
      currency: "EUR",
    },
    carregado: true,
    erro: false,
  });
  useMesVisivelStore.setState({ mes: "2026-07" });
  useTransferenciasStore.setState({
    itens: [
      { id: "a", data: "2026-07-10", de: "Conta D", para: "Conta E", valor: 15000 },
      {
        id: "b",
        data: "2026-07-12",
        de: "Conta E",
        para: "Conta D",
        valor: 2500,
        descricao: "Renda",
        nota: "Julho",
      },
      { id: "c", data: "2026-08-01", de: "Conta D", para: "Conta E", valor: 1 },
    ],
    carregado: true,
    erro: false,
  });
});

const props = () => ({ aoNova: jest.fn(), aoEditar: jest.fn(), aoApagar: jest.fn() });

describe("SecaoTransferencias", () => {
  it("lista só as do mês, a mais recente primeiro, com descrição, nota e dia", async () => {
    await render(<SecaoTransferencias {...props()} />);
    expect(screen.getByRole("header", { name: "Transferências entre contas" })).toBeTruthy();
    expect(screen.getByLabelText("Conta E ⇄ Conta D, € 25,00")).toBeTruthy();
    expect(screen.getByLabelText("Conta D ⇄ Conta E, € 150,00")).toBeTruthy();
    expect(screen.getByText("Renda · Julho · 12/07")).toBeTruthy();
    // A de agosto fica de fora.
    expect(screen.queryByLabelText("Conta D ⇄ Conta E, € 0,01")).toBeNull();
  });

  it("o «+» chama aoNova", async () => {
    const p = props();
    await render(<SecaoTransferencias {...p} />);
    await fireEvent.press(screen.getByRole("button", { name: "Registar transferência" }));
    expect(p.aoNova).toHaveBeenCalledTimes(1);
  });

  it("Editar e Apagar do menu correm só depois de a folha do menu sair", async () => {
    const p = props();
    await render(<SecaoTransferencias {...p} />);
    await fireEvent.press(screen.getByLabelText("Conta D ⇄ Conta E, € 150,00"));
    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    expect(p.aoEditar).not.toHaveBeenCalled();
    await act(async () => fechadas["Conta D ⇄ Conta E"]?.());
    expect(p.aoEditar).toHaveBeenCalledWith("a");

    await fireEvent.press(screen.getByLabelText("Conta D ⇄ Conta E, € 150,00"));
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    await act(async () => fechadas["Conta D ⇄ Conta E"]?.());
    expect(p.aoApagar).toHaveBeenCalledWith("a");
  });

  it("vazio e com erro de sincronização", async () => {
    useTransferenciasStore.setState({ itens: [], erro: true });
    await render(<SecaoTransferencias {...props()} />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    expect(screen.queryByText("Toque em + para registar.")).toBeNull();
  });

  it("vazio sem erro diz o mês e aponta para o «+»", async () => {
    useTransferenciasStore.setState({ itens: [] });
    await render(<SecaoTransferencias {...props()} />);
    expect(screen.getByText("Nenhuma transferência em julho 2026")).toBeTruthy();
    expect(screen.getByText("Toque em + para registar.")).toBeTruthy();
  });

  it("modo discreto: valores ••••", async () => {
    useCfgStore.setState({ cfg: { ...useCfgStore.getState().cfg, modoDiscreto: true } });
    await render(<SecaoTransferencias {...props()} />);
    expect(screen.getByLabelText("Conta D ⇄ Conta E, ••••")).toBeTruthy();
  });
});
