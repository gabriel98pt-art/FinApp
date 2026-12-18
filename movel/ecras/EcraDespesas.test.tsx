import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { useDespesasFixasStore, useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { irPara } from "../navegacao/irPara";
import { editarLancamento, excluirLancamento } from "../registo/acoesLancamento";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraDespesas from "./EcraDespesas";

jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));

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

describe("EcraDespesas (Extrato)", () => {
  it("abre em Tudo com o quadro de resumo do fluxo e os 4 segmentos", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByRole("header", { name: "Extrato" })).toBeTruthy();
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Tudo");
    expect(screen.getByLabelText("Tudo")).toBeTruthy();
    expect(screen.getByLabelText("Despesas")).toBeTruthy();
    expect(screen.getByLabelText("Receitas")).toBeTruthy();
    expect(screen.getByLabelText("Fixas")).toBeTruthy();
    expect(screen.getByLabelText("Procurar movimento")).toBeTruthy();
  });

  it("antes de os dados chegarem o quadro mostra formas e não um total a zero", async () => {
    useDespesasStore.setState({ carregado: false });
    await render(<EcraDespesas />);
    expect(screen.getByLabelText("A carregar Fluxo do mês…")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Despesas"));
    expect(screen.getByLabelText("A carregar Total do mês…")).toBeTruthy();
    expect(screen.queryByText("Inclui fixas, parcelas e veículo")).toBeNull();
  });

  it("abre já em Fixas quando o «Ver em Despesas» do extrato o pede", async () => {
    await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Fixas");
  });

  it("com o ecrã já aberto, um pedido novo volta a pôr a aba Fixas, mesmo que a pessoa a tenha trocado", async () => {
    const { rerender } = await render(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    await fireEvent.press(screen.getByLabelText("Despesas"));
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Despesas",
    );
    // O mesmo pedido outra vez não mexe na escolha da pessoa.
    await rerender(<EcraDespesas abaInicial="fixas" pedidoDeAba="1" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Despesas",
    );
    // Um pedido novo (outro toque no «Ver em Despesas») volta a pô-la em Fixas.
    await rerender(<EcraDespesas abaInicial="fixas" pedidoDeAba="2" />);
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Fixas");
  });

  it("o pagamento da fatura aparece na aba Despesas mas não conta nos totais", async () => {
    await render(<EcraDespesas abaInicial="despesas" />);
    expect(screen.getByLabelText(/^Pagamento da fatura, /)).toBeTruthy();
    // 280 + 95 + 120 + 80 = 575: sem os 150 do pagamento.
    expect(screen.getByText("€ 575,00")).toBeTruthy();
  });

  it("a categoria que passou o teto fica marcada no quadro de Despesas", async () => {
    await render(<EcraDespesas abaInicial="despesas" />);
    // As linhas secundárias ficam no verso de «Ver detalhes» e aparecem com os mesmos valores.
    expect(screen.queryByText("Alimentação · estourou o teto")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Ver detalhes"));
    expect(screen.getByText("Alimentação · estourou o teto")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Voltar ao resumo"));
    expect(screen.queryByText("Alimentação · estourou o teto")).toBeNull();
  });

  it("na aba Tudo, tocar numa despesa ou receita abre o cartão único certo e a busca filtra", async () => {
    await render(<EcraDespesas />);
    expect(screen.queryByLabelText("Registar")).toBeNull();
    expect(editarLancamento).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText(/^Mercado, /));
    expect(editarLancamento).toHaveBeenCalledWith("despesa", expect.any(String));
    await fireEvent.press(screen.getByLabelText(/^Projeto, /));
    expect(editarLancamento).toHaveBeenCalledWith("receita", expect.any(String));
    expect(excluirLancamento).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText("Procurar movimento"), "Mercado");
    expect(screen.getByLabelText(/^Mercado, /)).toBeTruthy();
    expect(screen.queryByLabelText(/^Projeto, /)).toBeNull();
    await fireEvent.press(screen.getByLabelText("Limpar pesquisa"));
    expect(screen.getByLabelText(/^Projeto, /)).toBeTruthy();
  });

  it("o botão Importar navega para a importação de extrato", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByRole("button", { name: "Importar extrato" }));
    expect(irPara).toHaveBeenCalledWith("importar");
  });

  it("a aba Receitas lista só receitas e abre edição de receita", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Receitas"));
    expect(screen.getByLabelText(/^Projeto, /)).toBeTruthy();
    expect(screen.queryByLabelText(/^Mercado, /)).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Projeto, /));
    expect(editarLancamento).toHaveBeenCalledWith("receita", expect.any(String));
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
