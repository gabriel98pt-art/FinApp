import { cartoesDaConta } from "@partilhado/utils/lancamentos/contagemCartoes";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { despesaRegistradaMes } from "@partilhado/utils/lancamentos/resumoMensal";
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

/** O total do mês que o Início mostra, com os dados que estiverem carregados. */
function totalPago() {
  const total = despesaRegistradaMes(
    useDespesasStore.getState().itens,
    useDespesasFixasStore.getState().itens,
    useVeiculoStore.getState().dados,
    useMesVisivelStore.getState().mes,
    mesAtual(),
    hojeIso(),
    useParcelasStore.getState().itens,
    undefined,
    cartoesDaConta(useCfgStore.getState().cfg, [], useReceitasStore.getState().itens),
  );
  return formatMoney(total, useCfgStore.getState().cfg.currency);
}

describe("EcraDespesas (Extrato)", () => {
  it("abre em Tudo com o quadro de resumo do fluxo, os 4 segmentos e o botão lupa compacto", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByRole("header", { name: "Extrato" })).toBeTruthy();
    expect(screen.getByRole("tab", { selected: true })).toHaveProp("accessibilityLabel", "Tudo");
    expect(screen.getByLabelText("Tudo")).toBeTruthy();
    expect(screen.getByLabelText("Despesas")).toBeTruthy();
    expect(screen.getByLabelText("Receitas")).toBeTruthy();
    expect(screen.getByLabelText("Fixas")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Procurar movimento" })).toBeTruthy();
    // A barra de pesquisa não ocupa uma linha inteira por omissão: só aparece ao tocar na lupa.
    expect(screen.queryByPlaceholderText("Procurar por descrição ou categoria")).toBeNull();
  });

  it("todos os 4 separadores mostram legenda no card do topo com textos próprios", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByText(/^\d+ movimentos?$/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Despesas"));
    // Há fixas por pagar na conta de exemplo: o sub diz quanto, à parte do total.
    expect(screen.getByText(/^A pagar: € /)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Receitas"));
    expect(screen.getByText(/^\d+ receitas? no mês$/)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(screen.getByText("Fixas do mês")).toBeTruthy();
    expect(screen.getByText(/^\d+ de \d+ pagas$/)).toBeTruthy();
    expect(screen.queryByText("Inclui fixas, parcelas e veículo")).toBeNull();
  });

  it("transações do veículo aparecem em Tudo e Despesas com «Carregamento» no elétrico e levam ao Veículo", async () => {
    const atual = useCfgStore.getState().cfg;
    useCfgStore.setState({ cfg: { ...atual, tipoVeiculo: "eletrico" } });
    useVeiculoStore.setState({
      dados: {
        cargas: [
          { id: "c1", data: "2026-07-12", kwh: 20, custo: 800, precoKwh: 40, local: "Ionity" },
        ],
        despesas: [
          {
            id: "dv1",
            data: "2026-07-11",
            descricao: "Lavagem carro",
            categoria: "Manutenção",
            valor: 1500,
          },
        ],
        despesasFixas: [],
        quilometragem: [],
      },
      carregado: true,
      erro: false,
    });
    await render(<EcraDespesas />);
    const linhaCarga = screen.getByLabelText(/^Ionity, .*Carregamento · 20 kWh/);
    expect(linhaCarga).toBeTruthy();
    expect(screen.getByLabelText(/^Lavagem carro, /)).toBeTruthy();
    await fireEvent.press(linhaCarga);
    expect(irPara).toHaveBeenCalledWith("veiculo", { aba: "cargas", pedido: expect.any(String) });

    await fireEvent.press(screen.getByLabelText("Despesas"));
    expect(screen.getByLabelText(/^Ionity, .*Carregamento · 20 kWh/)).toBeTruthy();
    // O rodapé «Total pago» soma o mesmo que o quadro, veículo incluído.
    expect(screen.getByText("Total pago")).toBeTruthy();
    expect(screen.getByText(totalPago())).toBeTruthy();
  });

  it("antes de os dados chegarem o quadro mostra formas e não um total a zero", async () => {
    useDespesasStore.setState({ carregado: false });
    await render(<EcraDespesas />);
    expect(screen.getByLabelText("A carregar Fluxo do mês…")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Despesas"));
    expect(screen.getByLabelText("A carregar Pago…")).toBeTruthy();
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
    // O rodapé é o total do quadro, sem os 150 do pagamento.
    expect(screen.getByText(totalPago())).toBeTruthy();
  });

  it("um pagamento de fatura é uma só linha: o lançamento dele não aparece outra vez", async () => {
    useDespesasStore.setState({
      itens: [
        ...useDespesasStore.getState().itens,
        {
          id: "pag1",
          data: "2026-07-12",
          descricao: "Saída para a fatura",
          categoria: "Cartão de Crédito",
          valor: 20000,
          origem: "fat",
          fatCartao: "cartao1",
          fatMes: "2026-07",
        },
      ],
    });
    const { cfg } = useCfgStore.getState();
    useCfgStore.setState({
      cfg: {
        ...cfg,
        tipoCartao: { ...cfg.tipoCartao, cartao1: "credit" },
        faturasPagas: {
          cartao1: {
            "2026-07": { pagamentos: [{ id: "pag1", data: "2026-07-12", valor: 20000 }] },
          },
        },
      },
    });
    await render(<EcraDespesas />);
    expect(screen.getAllByLabelText(/^Fatura .*200,00/)).toHaveLength(1);
    expect(screen.queryByLabelText(/^Saída para a fatura/)).toBeNull();
    await fireEvent.press(screen.getByLabelText("Despesas"));
    expect(screen.queryByLabelText(/^Saída para a fatura/)).toBeNull();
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

  it("na aba Tudo, tocar numa despesa ou receita abre o cartão único certo e a lupa abre a busca", async () => {
    await render(<EcraDespesas />);
    expect(screen.queryByLabelText("Registar")).toBeNull();
    expect(editarLancamento).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText(/^Mercado, /));
    expect(editarLancamento).toHaveBeenCalledWith("despesa", expect.any(String));
    await fireEvent.press(screen.getByLabelText(/^Projeto, /));
    expect(editarLancamento).toHaveBeenCalledWith("receita", expect.any(String));
    expect(excluirLancamento).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Procurar movimento" }));
    await fireEvent.changeText(
      screen.getByPlaceholderText("Procurar por descrição ou categoria"),
      "Mercado",
    );
    expect(screen.getByLabelText(/^Mercado, /)).toBeTruthy();
    expect(screen.queryByLabelText(/^Projeto, /)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Fechar pesquisa" }));
    expect(screen.getByLabelText(/^Projeto, /)).toBeTruthy();
    expect(screen.queryByPlaceholderText("Procurar por descrição ou categoria")).toBeNull();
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
          contaCartao: "Conta",
          pagoPorMes: {},
        },
      ],
    });
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(screen.getByLabelText(/^Netflix, .*débito direto.*, pago$/)).toBeTruthy();
  });

  it("uma fixa no cartão de crédito não passa a paga sozinha: espera pela fatura", async () => {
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
    expect(screen.getByLabelText(/^Netflix, .*débito direto.*, na fatura$/)).toBeTruthy();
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
          cartao: "Conta",
          autoDebit: true,
          diaVencimento: 10,
          pagoPorMes: {},
        },
      ],
    });
    await render(<EcraDespesas />);
    const linha = screen.getByLabelText(/^Frigorífico \(1\/3\), Casa · automático/);
    expect(linha).toBeTruthy();
    fireEvent.press(linha);
    expect(screen.queryByText("Editar")).toBeNull();
  });
});
