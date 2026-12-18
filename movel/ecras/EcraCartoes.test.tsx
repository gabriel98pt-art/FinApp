import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { useCartoesVistaStore } from "@partilhado/stores/cartoesVistaStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CASOS_CARTOES,
  cfgCartoes,
  despesasCartoes,
  fixasCartoes,
  parcelasCartoes,
  receitasCartoes,
  transferenciasCartoes,
  veiculoCartoes,
} from "@partilhado/testes/casosCartoes";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { irPara } from "../navegacao/irPara";
import { escuro } from "../tema";
import {
  definirEscalaDeLetra,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "../componentes/escalaDeLetraDeTeste";
import { fixarRelogio } from "./dadosDeTeste";
import EcraCartoes from "./EcraCartoes";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota escuro (`escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));

// Prova de que o ecrã só lê: nenhuma gravação passa pelo ponto de entrada da caixa de saída.
jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta.
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; children: unknown }) => {
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

// O detalhe da conta usa PainelFlutuante: no jest mostra o conteúdo quando aberto.
jest.mock("../componentes/PainelFlutuante", () => ({
  ...jest.requireActual("../componentes/PainelFlutuante"),
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const eur = (c: number) => formatMoney(c, "EUR");
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

function carregarConta(mes: string) {
  useCfgStore.setState({ cfg: cfgCartoes, carregado: true });
  useReceitasStore.setState(lista(receitasCartoes));
  useDespesasStore.setState(lista(despesasCartoes));
  useDespesasFixasStore.setState(lista(fixasCartoes));
  useParcelasStore.setState(lista(parcelasCartoes));
  useTransferenciasStore.setState(lista(transferenciasCartoes));
  useVeiculoStore.setState({ dados: veiculoCartoes, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes });
  useCartoesVistaStore.setState({ contasEscondidas: false });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  carregarConta("2026-07");
});

describe("EcraCartoes: a lista em dois grupos", () => {
  it("mostra Contas e Cartões de crédito, cada conta no seu grupo, na ordem da conta", async () => {
    await render(<EcraCartoes />);
    expect(screen.getByRole("header", { name: "Contas" })).toBeTruthy();
    expect(screen.getByRole("header", { name: "Cartões de crédito" })).toBeTruthy();
    const ordem = screen
      .getAllByLabelText(/^(Conta D|Conta E|Visa A|Mastercard B|Amex Platinum), /)
      .map((e) => (e.props.accessibilityLabel as string).split(",")[0]);
    // Primeiro as contas, depois os cartões; dentro de cada grupo a ordem de `cfg.contasCartoes`.
    expect(ordem).toEqual(["Conta D", "Conta E", "Visa A", "Mastercard B", "Amex Platinum"]);
  });

  it("sem cartões de crédito o grupo não aparece", async () => {
    const soContas = cfgCartoes.contasCartoes.filter(
      (id) => cfgCartoes.tipoCartao[id] !== "credit",
    );
    useCfgStore.setState({ cfg: { ...cfgCartoes, contasCartoes: soContas } });
    await render(<EcraCartoes />);
    expect(screen.getByRole("header", { name: "Contas" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Cartões de crédito" })).toBeNull();
  });
});

describe("EcraCartoes: os números desenhados são os da conta fixa de casosCartoes", () => {
  for (const caso of CASOS_CARTOES) {
    describe(caso.mes, () => {
      for (const e of caso.contas) {
        it(e.nome, async () => {
          useMesVisivelStore.setState({ mes: caso.mes });
          await render(<EcraCartoes />);

          // ---- a linha da lista ----
          const linha = screen.getByLabelText(new RegExp(`^${escapar(e.nome)}, `));
          expect(within(linha).getByText(e.nome)).toBeTruthy();
          // Fatura do mês de hoje paga por inteiro: a lista já mostra a seguinte (valor e selo dela).
          const avancou = e.estado === "Pago" && caso.mes === "2026-07";
          if (e.sub === null) expect(within(linha).queryByText("Saldo de hoje")).toBeNull();
          else
            expect(
              within(linha).getByText(avancou ? e.sub.replace("Fatura", "Próxima fatura") : e.sub),
            ).toBeTruthy();
          if (!avancou) expect(within(linha).getByText(eur(e.valor))).toBeTruthy();
          if (e.estado !== null && !avancou) {
            expect(within(linha).getByText(e.estado === "Pago" ? "pago" : "a pagar")).toBeTruthy();
          }

          // ---- a folha da conta ----
          await fireEvent.press(linha);
          expect(screen.getByRole("header", { name: e.nome })).toBeTruthy();
          const linhaDe = (rotulo: string) =>
            screen.getByLabelText(new RegExp(`^${escapar(rotulo)}: `));
          // O cartão grande de cima diz o tipo.
          expect(
            screen.getByRole("header", { name: e.tipo === "credit" ? "Crédito" : "Conta" }),
          ).toBeTruthy();
          expect(
            within(linhaDe(`Despesas em ${caso.rotulo}`)).getByText(String(e.despesas)),
          ).toBeTruthy();
          expect(
            within(linhaDe(`Receitas em ${caso.rotulo}`)).getByText(String(e.receitas)),
          ).toBeTruthy();

          if (e.fatura === null) {
            expect(within(linhaDe("Saldo atual")).getByText(eur(e.valor))).toBeTruthy();
            expect(screen.queryByLabelText(/^Fatura de /)).toBeNull();
            return;
          }

          const f = e.fatura;
          expect(within(linhaDe(`Fatura de ${caso.rotulo}`)).getByText(eur(f.devido))).toBeTruthy();
          const seguinte = `Fatura de ${caso.rotuloSeguinte}${caso.emFormacao ? " (em formação)" : ""}`;
          expect(within(linhaDe(seguinte)).getByText(eur(f.seguinte))).toBeTruthy();

          expect(screen.getByText(`Compras de ${e.ciclo ?? caso.ciclo}`)).toBeTruthy();
          expect(screen.queryByText("Valor manual") !== null).toBe(f.manual);
          const selo = screen.getByLabelText(/^Estado da fatura: /);
          expect(within(selo).getByText(e.estado ?? "")).toBeTruthy();
          expect(within(linhaDe("Total")).getByText(eur(f.devido))).toBeTruthy();
          expect(within(linhaDe("Pago")).getByText(eur(f.pago))).toBeTruthy();
          expect(within(linhaDe("Falta pagar")).getByText(eur(f.falta))).toBeTruthy();

          const pagamentos = screen.queryAllByLabelText(/^\d\d\/\d\d, /);
          expect(pagamentos).toHaveLength(e.pagamentos.length);
          for (const [i, p] of e.pagamentos.entries()) {
            expect(within(pagamentos[i]).getByText(`${p.data} · ${p.de}`)).toBeTruthy();
            expect(within(pagamentos[i]).getByText(eur(p.valor))).toBeTruthy();
          }
        });
      }
    });
  }
});

describe("EcraCartoes: abrir e olhar não grava", () => {
  it("abrir, trocar de mês e abrir a folha não grava nada", async () => {
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByLabelText(/^Mastercard B, /));
    // A folha de um cartão de crédito e a de uma conta de débito.
    expect(screen.getByLabelText(/^Total: /)).toBeTruthy();
    for (const mes of ["2026-06", "2026-08", "2027-01"]) {
      await act(async () => useMesVisivelStore.setState({ mes }));
      await fireEvent.press(screen.getByLabelText(/^Conta D, /));
      await fireEvent.press(screen.getByLabelText(/^Visa A, /));
    }
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
  });

  it("cada folha oferece só o que a conta deixa fazer (a escrita está em EcraCartoesEscrita.test)", async () => {
    await render(<EcraCartoes />);
    const botoes = () => ({
      pagar: screen.queryByRole("button", { name: "Pagar" }) !== null,
      ajustarValor: screen.queryByRole("button", { name: "Ajustar valor" }) !== null,
      reabrir: screen.queryByRole("button", { name: "Reabrir" }) !== null,
      apagar: screen.queryAllByRole("button", { name: "Apagar pagamento" }).length,
      ajustarSaldo: screen.queryByRole("button", { name: "Ajustar saldo" }) !== null,
    });
    // Visa A: por pagar, sem pagamentos.
    await fireEvent.press(screen.getByLabelText(/^Visa A, /));
    expect(botoes()).toEqual({
      pagar: true,
      ajustarValor: true,
      reabrir: false,
      apagar: 0,
      ajustarSaldo: false,
    });
    // Mastercard B: pagamento parcial (40,00 de 110,00).
    await fireEvent.press(screen.getByLabelText(/^Mastercard B, /));
    expect(botoes()).toEqual({
      pagar: true,
      ajustarValor: true,
      reabrir: true,
      apagar: 1,
      ajustarSaldo: false,
    });
    // Amex C: paga por inteiro, em dois pagamentos: já não se paga.
    await fireEvent.press(screen.getByLabelText(/^Amex Platinum, /));
    expect(botoes()).toEqual({
      pagar: false,
      ajustarValor: true,
      reabrir: true,
      apagar: 2,
      ajustarSaldo: false,
    });
    // Conta de débito: só o saldo.
    await fireEvent.press(screen.getByLabelText(/^Conta D, /));
    expect(botoes()).toEqual({
      pagar: false,
      ajustarValor: false,
      reabrir: false,
      apagar: 0,
      ajustarSaldo: true,
    });
  });
});

describe("EcraCartoes: pagamentos e faturas fora do comum", () => {
  // Amex C, julho: fatura 80,00 (a compra dC1 de 80,00 em junho) e dois pagamentos, 50,00 e 30,00.
  const comPagamentos = (pagamentos: unknown[]) =>
    useCfgStore.setState({
      cfg: {
        ...cfgCartoes,
        faturasPagas: {
          ...cfgCartoes.faturasPagas,
          "Amex C": { "2026-07": { pagamentos } },
        } as never,
      },
    });
  const abrirC = async () => {
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByLabelText(/^Amex Platinum, /));
  };
  const linhaDe = (rotulo: string) => screen.getByLabelText(new RegExp(`^${escapar(rotulo)}: `));

  it("pagamento maior que o devido: Pago, falta 0,00 e o total pago como foi (105,00)", async () => {
    // 5000 + 3000 + 2500 = 10500 pago para 8000 devido.
    comPagamentos([
      { id: "p1", data: "2026-07-05", valor: 5000, de: "Conta D" },
      { id: "p2", data: "2026-07-12", valor: 3000, de: "Conta D" },
      { id: "p3", data: "2026-07-13", valor: 2500, de: "Conta D" },
    ]);
    await abrirC();
    expect(within(screen.getByLabelText(/^Estado da fatura: /)).getByText("Pago")).toBeTruthy();
    expect(within(linhaDe("Total")).getByText(eur(8000))).toBeTruthy();
    expect(within(linhaDe("Pago")).getByText(eur(10500))).toBeTruthy();
    expect(within(linhaDe("Falta pagar")).getByText(eur(0))).toBeTruthy();
    // A lista, com julho (o mês de hoje) pago, já mostra a fatura de agosto.
    expect(
      within(screen.getByLabelText(/^Amex Platinum, /)).getByText(/Próxima fatura/),
    ).toBeTruthy();
    expect(screen.queryAllByLabelText(/^\d\d\/\d\d, /)).toHaveLength(3);
  });

  it("devido negativo (mês só de créditos): A pagar, total negativo e falta 0,00", async () => {
    // A fatura acertada à mão em -20,00 e nenhum pagamento: o cartão ficou a crédito.
    useCfgStore.setState({
      cfg: { ...cfgCartoes, faturaManual: { "Amex C": { "2026-07": -2000 } }, faturasPagas: {} },
    });
    await abrirC();
    expect(within(screen.getByLabelText(/^Estado da fatura: /)).getByText("A pagar")).toBeTruthy();
    expect(within(linhaDe("Total")).getByText(eur(-2000))).toBeTruthy();
    expect(within(linhaDe("Pago")).getByText(eur(0))).toBeTruthy();
    expect(within(linhaDe("Falta pagar")).getByText(eur(0))).toBeTruthy();
    expect(screen.getByText("Valor manual")).toBeTruthy();
  });

  it("pagamento sem data (formato antigo): mostra só a conta, nunca uma barra solta", async () => {
    useCfgStore.setState({
      cfg: {
        ...cfgCartoes,
        faturasPagas: { "Amex C": { "2026-07": { payments: [{ val: 50, from: "Conta D" }] } } },
      } as never,
    });
    await abrirC();
    expect(screen.queryByText("/")).toBeNull();
    expect(screen.queryByText(/^\/ ·/)).toBeNull();
    const pagamento = screen.getByLabelText("Conta D, " + eur(5000));
    expect(within(pagamento).getByText("Conta D")).toBeTruthy();
    expect(within(linhaDe("Pago")).getByText(eur(5000))).toBeTruthy();
  });

  it("o campo «de» mostra o nome ATUAL da conta renomeada", async () => {
    useCfgStore.setState({
      cfg: {
        ...cfgCartoes,
        instituicoes: [
          ...cfgCartoes.instituicoes,
          { id: "Conta D", nome: "Conta Principal", metodos: [{ id: "Conta D", tipo: "debito" }] },
        ],
      },
    });
    await abrirC();
    expect(screen.getByText("05/07 · Conta Principal")).toBeTruthy();
    expect(screen.getByText("12/07 · Conta Principal")).toBeTruthy();
    expect(screen.queryByText(/Conta D$/)).toBeNull();
  });
});

describe("EcraCartoes: abas Transações e Parcelas (P5b)", () => {
  it("por baixo da lista abre em Transações e o outro separador mostra as Parcelas", async () => {
    await render(<EcraCartoes />);
    const abas = screen.getByLabelText("Transações e parcelas");
    expect(within(abas).getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Transações",
    );
    expect(screen.getByRole("header", { name: "Transações" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Parcelas" })).toBeNull();
    await fireEvent.press(within(abas).getByRole("tab", { name: "Parcelas" }));
    expect(screen.getByRole("header", { name: "Parcelas" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: "Transações" })).toBeNull();
    expect(screen.getByLabelText(/^Telemóvel, /)).toBeTruthy();
  });

  it("um pedido de aba (Últimos movimentos do Início) abre em Parcelas e repete-se", async () => {
    const { rerender } = await render(<EcraCartoes abaInicial="parcelas" pedidoDeAba="1" />);
    expect(screen.getByRole("header", { name: "Parcelas" })).toBeTruthy();
    const abas = screen.getByLabelText("Transações e parcelas");
    await fireEvent.press(within(abas).getByRole("tab", { name: "Transações" }));
    expect(screen.queryByRole("header", { name: "Parcelas" })).toBeNull();
    await rerender(<EcraCartoes abaInicial="parcelas" pedidoDeAba="2" />);
    expect(screen.getByRole("header", { name: "Parcelas" })).toBeTruthy();
  });

  it("sem contas nem cartões não há abas", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, contasCartoes: [], tipoCartao: {} } });
    await render(<EcraCartoes />);
    expect(screen.queryByLabelText("Transações e parcelas")).toBeNull();
  });

  it("o botão «Ver em Parcelas» do detalhe de uma parcela do extrato troca de separador", async () => {
    useMesVisivelStore.setState({ mes: "2026-06" });
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByLabelText(/^Telemóvel \(1\/3\), /));
    await fireEvent.press(screen.getByRole("button", { name: "Ver em Parcelas" }));
    expect(screen.getByRole("header", { name: "Parcelas" })).toBeTruthy();
  });
});

describe("EcraCartoes: estados do ecrã", () => {
  it("sem contas nem cartões diz que não há nenhum", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, contasCartoes: [], tipoCartao: {} } });
    await render(<EcraCartoes />);
    expect(screen.getByText("Nenhuma conta ou cartão")).toBeTruthy();
  });

  it("sem contas, Adicionar conta abre a folha Contas e cartões", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, contasCartoes: [], tipoCartao: {} } });
    await render(<EcraCartoes />);
    expect(screen.queryByRole("header", { name: "Contas e cartões" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Adicionar conta" }));
    expect(screen.getByRole("header", { name: "Contas e cartões" })).toBeTruthy();
  });

  it("um domínio que não sincronizou levanta o aviso, e os números continuam", async () => {
    useDespesasStore.setState({ erro: true });
    await render(<EcraCartoes />);
    expect(screen.getAllByText("Alguns dados não sincronizaram").length).toBeGreaterThan(0);
    expect(screen.getByLabelText(/^Visa A, /)).toBeTruthy();
  });

  it("sem erro de sincronização não há aviso", async () => {
    await render(<EcraCartoes />);
    expect(screen.queryByText(/não sincronizaram/)).toBeNull();
  });

  it("Esconder recolhe a lista e diz quantas estão escondidas; Mostrar traz-a de volta", async () => {
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Esconder cartões e contas" }));
    expect(screen.queryByLabelText(/^Visa A, /)).toBeNull();
    expect(screen.getByRole("header", { name: "Cartões e contas · 5 escondidos" })).toBeTruthy();
    expect(useCartoesVistaStore.getState().contasEscondidas).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Mostrar cartões e contas" }));
    expect(screen.getByLabelText(/^Visa A, /)).toBeTruthy();
  });

  it("o modo discreto esconde os valores na lista e na folha, e deixa as contagens", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, modoDiscreto: true } });
    await render(<EcraCartoes />);
    expect(screen.queryByText(/€/)).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Mastercard B, /));
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.getByLabelText(/^Despesas em julho 2026: /)).toBeTruthy();
    expect(within(screen.getByLabelText(/^Despesas em julho 2026: /)).getByText("1")).toBeTruthy();
    expect(screen.getByLabelText(/^Total: .*valor oculto$/)).toBeTruthy();
  });

  it("um saldo negativo numa conta de débito fica a vermelho (o tema de teste é o escuro)", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, saldosIniciais: { "Conta E": -500 } } });
    await render(<EcraCartoes />);
    expect(within(screen.getByLabelText(/^Conta E, /)).getByText(eur(-500))).toHaveStyle({
      color: escuro.vermelho,
    });
  });

  it("«Importar» abre o ecrã de importar extrato (P6a)", async () => {
    await render(<EcraCartoes />);
    expect(irPara).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "Importar" }));
    expect(irPara).toHaveBeenCalledWith("importar");
  });
});

describe("EcraCartoes: a linha da lista com letra muito grande (P13a)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const conta = CASOS_CARTOES.find((c) => c.mes === "2026-07")!.contas.find(
    (c) => c.nome === "Conta D",
  )!;
  const linhaDe = () => screen.getByLabelText(/^Conta D, /);
  // Text do nome > View do nome > contentor do nome e do valor.
  const contentor = () => within(linhaDe()).getByText(conta.nome).parent?.parent;
  const paiDoValor = () => within(linhaDe()).getByText(eur(conta.valor)).parent;

  it("com letra normal o nome e o valor ficam lado a lado, numa só linha cada", async () => {
    await render(<EcraCartoes />);
    expect(contentor()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    expect(within(linhaDe()).getByText(conta.nome).props.numberOfLines).toBe(1);
    expect(within(linhaDe()).queryByText("Saldo de hoje")).toBeNull();
    expect(within(linhaDe()).getByText(eur(conta.valor)).props.numberOfLines).toBe(1);
    expect(paiDoValor()).toHaveStyle({ alignItems: "flex-end" });
  });

  it("com letra muito grande o valor passa para baixo do nome, com o texto inteiro", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await render(<EcraCartoes />);
    expect(contentor()).not.toHaveStyle({ flexDirection: "row" });
    expect(within(linhaDe()).getByText(conta.nome).props.numberOfLines).toBeUndefined();
    expect(within(linhaDe()).queryByText("Saldo de hoje")).toBeNull();
    expect(within(linhaDe()).getByText(eur(conta.valor)).props.numberOfLines).toBeUndefined();
    expect(paiDoValor()).toHaveStyle({ alignItems: "flex-start" });
  });
});

describe("EcraCartoes: painel flutuante e voltar direto", () => {
  it("tocar em Pagar fatura no cartão em foco abre sem voltar à conta; por Ver detalhes mantém o voltar", async () => {
    await render(<EcraCartoes />);

    // Direto pelo cartão em destaque: abre Pagar fatura sem botão de voltar ao detalhe.
    await fireEvent.press(screen.getByRole("button", { name: "Pagar fatura de Visa A" }));
    expect(screen.getByRole("header", { name: "Pagar fatura" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voltar à conta" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Fechar Pagar fatura" }));
    expect(screen.queryByRole("header", { name: "Pagar fatura" })).toBeNull();

    // Via Ver detalhes -> Pagar: mantém a seta de voltar à conta.
    await fireEvent.press(screen.getByRole("button", { name: "Ver detalhes de Visa A" }));
    expect(screen.getByRole("header", { name: "Visa A" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Pagar" }));
    expect(screen.getByRole("header", { name: "Pagar fatura" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Voltar à conta" }));
    expect(screen.getByRole("header", { name: "Visa A" })).toBeTruthy();
  });
});
