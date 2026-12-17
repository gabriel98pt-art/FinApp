import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraDespesas from "./EcraDespesas";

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

describe("EcraDespesas", () => {
  it("abre em Correntes com o quadro de resumo e o rodapé", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByRole("header", { name: "Despesas" })).toBeTruthy();
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Correntes",
    );
    expect(screen.getByText("Inclui fixas, parcelas e veículo")).toBeTruthy();
    expect(screen.getByText("Dia a dia")).toBeTruthy();
  });

  it("antes de os dados chegarem o quadro mostra formas e não um total a zero", async () => {
    useDespesasStore.setState({ carregado: false });
    await render(<EcraDespesas />);
    expect(screen.getByLabelText("A carregar Total do mês…")).toBeTruthy();
    expect(screen.queryByText("Inclui fixas, parcelas e veículo")).toBeNull();
  });

  it("abre já em Fixas quando o «Ver em Despesas» do extrato o pede", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Fixas");
  });

  it("com o ecrã já aberto, um pedido novo volta a pôr a aba Fixas, mesmo que a pessoa a tenha trocado", async () => {
    const { rerender } = await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByLabelText("Correntes"));
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Correntes",
    );
    // O mesmo pedido outra vez não mexe na escolha da pessoa.
    await rerender(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Correntes",
    );
    // Um pedido novo (outro toque no «Ver em Despesas») volta a pô-la em Fixas.
    await rerender(<EcraDespesas abaInicial="fixas" pedidoDeAba="2" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Fixas");
  });

  it("o pagamento da fatura aparece na lista mas não conta nos totais", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByLabelText(/^Pagamento da fatura, /)).toBeTruthy();
    // 280 + 95 + 120 + 80 = 575: sem os 150 do pagamento.
    expect(screen.getByText("€ 575,00")).toBeTruthy();
  });

  it("a categoria que passou o teto fica marcada no quadro", async () => {
    await render(<EcraDespesas />);
    // As linhas secundárias ficam no verso de «Ver detalhes» e aparecem com os mesmos valores.
    expect(screen.queryByText("Alimentação · estourou o teto")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Ver detalhes"));
    expect(screen.getByText("Alimentação · estourou o teto")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Voltar ao resumo"));
    expect(screen.queryByText("Alimentação · estourou o teto")).toBeNull();
  });

  it("tocar numa despesa corrente abre o menu com Editar e Apagar, sem «+» na lista", async () => {
    await render(<EcraDespesas />);
    expect(screen.queryByLabelText("Registar")).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Mercado, /));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
    expect(editarLancamento).not.toHaveBeenCalled();
  });

  it("Editar e Apagar chamam as ações com o tipo e o id, depois de o menu sair", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText(/^Mercado, /));
    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    expect(editarLancamento).not.toHaveBeenCalled();
    await act(async () => fechadas["Mercado"]?.());
    expect(editarLancamento).toHaveBeenCalledWith("despesa", expect.any(String));

    await fireEvent.press(screen.getByLabelText(/^Mercado, /));
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    await act(async () => fechadas["Mercado"]?.());
    expect(excluirLancamento).toHaveBeenCalledWith("despesa", expect.any(String));
  });

  it("a aba Fixas mostra cada fixa com o estado pago ou a pagar; a linha abre as ações", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    // O cabeçalho da aba tem o «+» de registar, como a web.
    expect(screen.getByRole("header", { name: "Despesas fixas" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Registar despesa fixa" })).toBeTruthy();
    expect(screen.getByLabelText(/^Renda, .*pago$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Ginásio, .*a pagar$/)).toBeTruthy();
    expect(screen.getByText("Pago")).toBeTruthy();
    // Desde 28/11/2026 a linha é um botão que abre o menu (ver `EcraDespesasFixasEscrita.test.tsx`).
    expect(screen.getByRole("button", { name: /^Ginásio, / })).toBeTruthy();
  });

  it("uma fixa em débito direto mostra o selo e diz-o ao leitor de ecrã", async () => {
    useDespesasFixasStore.setState({
      itens: [
        {
          id: "f1",
          descricao: "Netflix",
          valor: 1200,
          categoria: "Lazer",
          diaVencimento: 3,
          autoDebit: true,
          contaCartao: "Visa",
          pagoPorMes: {},
        },
      ],
    });
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(screen.getByLabelText(/^Netflix, .*débito direto.*, pago$/)).toBeTruthy();
  });

  it("sem fixas diz que nenhuma foi criada", async () => {
    useDespesasFixasStore.setState({ itens: [] });
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(screen.getByText("Nenhuma despesa fixa ainda")).toBeTruthy();
  });

  it("com fixas mas nenhuma neste mês, diz-o", async () => {
    useMesVisivelStore.setState({ mes: "2026-07" });
    useDespesasFixasStore.setState({
      itens: [
        {
          id: "f1",
          descricao: "Velha",
          valor: 100,
          categoria: "Casa",
          fim: "2026-01",
          pagoPorMes: {},
        },
      ],
    });
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(screen.getByText("Nenhuma despesa fixa em julho 2026")).toBeTruthy();
  });

  it("a ordem está na linha do título da lista, antes da lista", async () => {
    await render(<EcraDespesas />);
    const cab = screen.getByText("Movimentos").parent?.parent;
    expect(cab).toBeTruthy();
    expect(within(cab!).getByLabelText(/^Ordenar por/)).toBeTruthy();
  });

  it("parcela em débito direto já cobrada aparece como linha só de leitura", async () => {
    useParcelasStore.setState({
      itens: [
        {
          id: "pd",
          descricao: "Frigorífico",
          total: 30000,
          numParcelas: 3,
          primeiroMes: "2026-07",
          categoria: "Casa",
          cartao: "Visa",
          autoDebit: true,
          diaVencimento: 10,
          pagoPorMes: {},
        },
      ],
    });
    await render(<EcraDespesas />);
    const linha = screen.getByLabelText(/^Frigorífico \(1\/3\), Casa · Débito direto/);
    expect(linha).toBeTruthy();
    fireEvent.press(linha);
    expect(screen.queryByText("Editar")).toBeNull();
  });
});
