import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraReceitas from "./EcraReceitas";

// O sistema avisa que a folha saiu de vez; aqui captura-se a prop de cada folha pelo título.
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
jest.mock("../registo/acoesLancamento", () => ({
  editarLancamento: jest.fn(),
  excluirLancamento: jest.fn(),
}));

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  carregarContaExemplo();
});

describe("EcraReceitas", () => {
  it("mostra o quadro de resumo e as receitas do mês", async () => {
    await render(<EcraReceitas />);
    expect(screen.getByRole("header", { name: "Receitas" })).toBeTruthy();
    expect(screen.getByLabelText("€ 2.450,00")).toBeTruthy();
    expect(screen.getAllByText("Projeto").length).toBeGreaterThan(0);
    // No mês o rodapé Total repetiria o quadro: não aparece.
    expect(screen.queryByText("Total")).toBeNull();
  });

  it("tocar numa receita abre o menu e Editar e Apagar chamam as ações; não há «+» na lista", async () => {
    await render(<EcraReceitas />);
    expect(screen.queryByLabelText("Registar")).toBeNull();
    await fireEvent.press(screen.getAllByLabelText(/^Projeto, /)[0]);
    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    await act(async () => fechadas["Projeto"]?.());
    expect(editarLancamento).toHaveBeenCalledWith("receita", expect.any(String));

    await fireEvent.press(screen.getAllByLabelText(/^Projeto, /)[0]);
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    await act(async () => fechadas["Projeto"]?.());
    expect(excluirLancamento).toHaveBeenCalledWith("receita", expect.any(String));
  });

  it("um mês sem receitas diz-o, e o «vs» diz «Novo» ou «Sem dados» em vez de ∞", async () => {
    useMesVisivelStore.setState({ mes: "2026-01" });
    await render(<EcraReceitas />);
    expect(screen.getByText("Nenhuma receita em janeiro 2026")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Ver detalhes"));
    expect(screen.getByLabelText("vs dezembro: Sem dados")).toBeTruthy();
  });

  it("uma receita num mês sem história anterior é «Novo»", async () => {
    useReceitasStore.setState({
      itens: [{ id: "x", descricao: "A", valor: 100, data: "2026-07-02", fonte: "Salário" }],
    });
    await render(<EcraReceitas />);
    expect(screen.queryByLabelText("vs junho: Novo")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Ver detalhes"));
    expect(screen.getByLabelText("vs junho: Novo")).toBeTruthy();
  });

  it("mudar de mês no cabeçalho muda o ecrã", async () => {
    await render(<EcraReceitas />);
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    expect(screen.getByLabelText("€ 2.300,00")).toBeTruthy();
  });

  it("enquanto carrega mostra o esqueleto e com a sincronização caída avisa", async () => {
    useReceitasStore.setState({ itens: [], carregado: false, erro: false });
    const { rerender } = await render(<EcraReceitas />);
    expect(screen.getByLabelText("A carregar lançamentos…")).toBeTruthy();
    expect(screen.getByLabelText("A carregar Total do mês…")).toBeTruthy();
    await act(async () => useReceitasStore.setState({ carregado: true, erro: true }));
    await rerender(<EcraReceitas />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
  });
});
