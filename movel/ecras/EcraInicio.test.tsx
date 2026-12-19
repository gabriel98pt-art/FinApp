import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import { irPara } from "../navegacao/irPara";
import { editarLancamento } from "../registo/acoesLancamento";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraInicio from "./EcraInicio";

jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));

// Aqui captura-se o fechar de cada folha/painel pelo título para testar os cartões do ecrã.
const fecharFolha: Record<string, (() => void) | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFechar: () => void;
    }) => {
      fecharFolha[props.titulo] = props.aoFechar;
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
      aoFechar: () => void;
    }) => {
      fecharFolha[props.titulo] = props.aoFechar;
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
      aoFechar: () => void;
    }) => {
      fecharFolha[props.titulo] = props.aoFechar;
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

/** Uma conta sem nenhum movimento (as fixas, as parcelas e o veículo também contam no resumo). */
function esvaziarTudo() {
  useReceitasStore.setState({ itens: [] });
  useDespesasStore.setState({ itens: [] });
  useDespesasFixasStore.setState({ itens: [] });
  useParcelasStore.setState({ itens: [] });
  useVeiculoStore.setState({
    dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
  });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  carregarContaExemplo();
});

describe("EcraInicio", () => {
  it("mostra as cinco partes: aviso, resultado, a pagar, categorias e últimos movimentos", async () => {
    await render(<EcraInicio />);
    expect(screen.getByText("Resultado do mês")).toBeTruthy();
    expect(screen.getByText("Próximos vencimentos")).toBeTruthy();
    expect(screen.getByText("Categorias")).toBeTruthy();
    expect(screen.getByText("Últimos movimentos")).toBeTruthy();
    expect(screen.getByLabelText(/categorias acima do limite/)).toBeTruthy();
    // O «A pagar: X» é do Extrato; o Início não o repete no resultado do mês.
    expect(screen.queryByText(/^A pagar: /)).toBeNull();
  });

  it("A pagar: o detalhe começa com maiúscula (o util partilhado devolve-o em minúscula)", async () => {
    await render(<EcraInicio />);
    expect(screen.getAllByText(/^(Parcela \d|Vencimento do cartão)/).length).toBeGreaterThan(0);
    expect(screen.queryAllByText(/^(parcela \d|vencimento do cartão)/)).toHaveLength(0);
  });

  it("o título da página fica só para o leitor de ecrã", async () => {
    await render(<EcraInicio />);
    expect(screen.getByRole("header", { name: "Início" })).toBeTruthy();
  });

  it("os totais do resultado e o aviso levam aos ecrãs certos", async () => {
    await render(<EcraInicio />);
    await fireEvent.press(screen.getByLabelText(/^Receitas: /));
    expect(irPara).toHaveBeenCalledWith("despesas", {
      aba: "receitas",
      pedido: expect.any(String),
    });
    await fireEvent.press(screen.getByLabelText(/^Pago: /));
    expect(irPara).toHaveBeenCalledWith("despesas", {
      aba: "despesas",
      pedido: expect.any(String),
    });
    await fireEvent.press(screen.getByLabelText(/categorias acima do limite/));
    expect(irPara).toHaveBeenCalledWith("planeamento");
    const verTodos = screen.getAllByText("Ver todos");
    await fireEvent.press(verTodos[0]);
    // Como a web: o Ver todos de Próximos vencimentos abre o Calendário.
    expect(irPara).toHaveBeenCalledWith("planeamento", {
      aba: "calendario",
      pedido: expect.any(String),
    });
    await fireEvent.press(verTodos[1]);
    expect(irPara).toHaveBeenCalledWith("despesas");
  });

  it("o atalho de Veículo aparece ligado e desaparece quando desligado", async () => {
    useCfgStore.setState({ cfg: { ...cfgExemplo, showVeiculo: true } });
    await render(<EcraInicio />);
    const veiculo = screen.getByRole("button", { name: /^Veículo, / });
    await fireEvent.press(veiculo);
    expect(irPara).toHaveBeenCalledWith("veiculo");

    useCfgStore.setState({ cfg: { ...cfgExemplo, showVeiculo: false } });
    await render(<EcraInicio />);
    expect(screen.queryByRole("button", { name: /^Veículo, / })).toBeNull();
  });

  it("A pagar: cada linha abre o ecrã onde o item se gere", async () => {
    await render(<EcraInicio />);
    await fireEvent.press(screen.getAllByRole("button", { name: /, Parcela \d/ })[0]);
    expect(irPara).toHaveBeenLastCalledWith("cartoes", {
      aba: "parcelas",
      pedido: expect.any(String),
    });
    await fireEvent.press(screen.getAllByRole("button", { name: /, Despesa fixa · / })[0]);
    expect(irPara).toHaveBeenLastCalledWith("despesas", {
      aba: "fixas",
      pedido: expect.any(String),
    });
    await fireEvent.press(screen.getAllByRole("button", { name: /, Vencimento do cartão/ })[0]);
    expect(irPara).toHaveBeenLastCalledWith("cartoes", undefined);
  });

  it("despesa e receita abrem a edição direto ao toque", async () => {
    await render(<EcraInicio />);
    const despesa = screen.getByRole("button", { name: /^Jantar, / });
    await fireEvent.press(despesa);
    expect(editarLancamento).toHaveBeenCalledWith("despesa", expect.any(String));

    const receita = screen.getByRole("button", { name: /^Projeto, / });
    await fireEvent.press(receita);
    expect(editarLancamento).toHaveBeenCalledWith("receita", expect.any(String));
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Apagar" })).toBeNull();
  });

  it("segue o mês do seletor", async () => {
    await render(<EcraInicio />);
    // 2450 de receitas − 1110 pagos (a compra e a conta fixa no Visa esperam pela fatura).
    expect(screen.getByLabelText("€ 1.340,00")).toBeTruthy();
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    expect(screen.queryByLabelText("€ 1.340,00")).toBeNull();
    expect(screen.getByLabelText(`Receitas: € 2.300,00`)).toBeTruthy();
  });

  it("sem movimento nenhum diz que ainda não há nada neste mês", async () => {
    esvaziarTudo();
    await render(<EcraInicio />);
    expect(screen.getByText("Ainda não registou nada neste mês")).toBeTruthy();
    // No lugar do cartão a zeros, não por cima dele.
    expect(screen.queryByText("Resultado do mês")).toBeNull();
  });

  it("se um domínio não sincronizou avisa em vez de dizer que não há nada", async () => {
    esvaziarTudo();
    useReceitasStore.setState({ erro: true });
    await render(<EcraInicio />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    expect(screen.queryByText("Ainda não registou nada neste mês")).toBeNull();
  });

  it("modo discreto: nenhum valor aparece, nem o resultado nem as listas", async () => {
    useCfgStore.setState({ cfg: { ...cfgExemplo, modoDiscreto: true } });
    await render(<EcraInicio />);
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.getByLabelText("Valor oculto")).toBeTruthy();
    expect(screen.getByLabelText(/^Receitas: valor oculto/)).toBeTruthy();
  });

  it("«Ver todas» abre a folha com as categorias todas", async () => {
    await render(<EcraInicio />);
    await fireEvent.press(screen.getByText("Ver todas"));
    expect(screen.getAllByText("Alimentação").length).toBeGreaterThan(1);
    expect(screen.getByText("Despesas por categoria")).toBeTruthy();
  });

  it("não grava nada: só lê", async () => {
    const antes = JSON.stringify(useDespesasStore.getState().itens);
    await render(<EcraInicio />);
    expect(JSON.stringify(useDespesasStore.getState().itens)).toBe(antes);
  });
  it("«Perguntar ao Copiloto» abre a folha; a conversa sobrevive a fechá-la", async () => {
    await render(<EcraInicio />);
    expect(screen.queryByRole("header", { name: "Copiloto" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Perguntar ao Copiloto" }));
    expect(screen.getByRole("header", { name: "Copiloto" })).toBeTruthy();

    await fireEvent.changeText(screen.getByLabelText("Pergunta ao Copiloto"), "qual meu saldo?");
    await fireEvent.press(screen.getByRole("button", { name: "Perguntar" }));
    expect(screen.getAllByTestId(/^resposta-/)).toHaveLength(1);

    await act(async () => fecharFolha["Copiloto"]?.());
    expect(screen.queryByRole("header", { name: "Copiloto" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Perguntar ao Copiloto" }));
    expect(screen.getAllByTestId(/^resposta-/)).toHaveLength(1);
  });

  it("um domínio por sincronizar avisa também dentro da folha do Copiloto", async () => {
    useDespesasStore.setState({ erro: true });
    await render(<EcraInicio />);
    await fireEvent.press(screen.getByRole("button", { name: "Perguntar ao Copiloto" }));
    expect(screen.getAllByText("Alguns dados não sincronizaram")).toHaveLength(1);
    expect(
      screen.getByText("Alguns dados não sincronizaram. Os números podem estar incompletos."),
    ).toBeTruthy();
  });
});
