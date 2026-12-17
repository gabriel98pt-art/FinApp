import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useUiStore } from "@partilhado/stores/uiStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { cfgCartoes } from "@partilhado/testes/casosCartoes";
import {
  CASOS_EXTRATO,
  CASOS_FILTRO_EXTRATO,
  despesasExtrato,
  fixasExtrato,
  parcelasExtrato,
  receitasExtrato,
  transferenciasExtrato,
  veiculoExtrato,
  type CasoMesExtrato,
} from "@partilhado/testes/casosExtrato";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import type { DespesaCorrente } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { fixarRelogio } from "./dadosDeTeste";
import SecaoTransacoes, { rotuloDoPeriodo } from "./SecaoTransacoes";
import { opcaoDeConta } from "../prova/opcaoDeConta";

// Prova de que o ecrã só lê: nenhuma gravação passa pelo ponto de entrada da caixa de saída.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn(async () => false) }));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta e guarda-se o aviso de
// «já saiu» (o menu das linhas só corre a ação depois dele).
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

const eur = (c: number) => formatMoney(c, "EUR");
const lista = <T,>(itens: T[]) => ({ itens, carregado: true, erro: false });

function carregar(mes: string) {
  useCfgStore.setState({ cfg: cfgCartoes, carregado: true });
  useReceitasStore.setState(lista(receitasExtrato));
  useDespesasStore.setState(lista(despesasExtrato));
  useDespesasFixasStore.setState(lista(fixasExtrato));
  useParcelasStore.setState(lista(parcelasExtrato));
  useTransferenciasStore.setState(lista(transferenciasExtrato));
  useVeiculoStore.setState({ dados: veiculoExtrato, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes });
  useAuthStore.setState({ status: "autenticado", sessao: { uid: "A", email: "a@exemplo.pt" } });
  useUiStore.setState({ registroAberto: false, editandoId: null });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  carregar("2026-07");
});

/** As linhas do extrato (botões com a dica «Abre as ações» ou «Abre o detalhe»), pela ordem. */
const linhas = () =>
  screen
    .queryAllByRole("button")
    .filter(
      (b) =>
        /^Abre as/.test(b.props.accessibilityHint ?? "") ||
        b.props.accessibilityHint === "Abre o detalhe",
    );
const rotulos = () => linhas().map((l) => l.props.accessibilityLabel as string);

const rotuloLinha = (l: CasoMesExtrato["dias"][number]["linhas"][number]) =>
  `${l.titulo}, ${l.detalhe}, ${l.entrada ? "+" : ""}${eur(l.valor)}`;

describe("SecaoTransacoes: os números desenhados são os da conta fixa de casosExtrato", () => {
  for (const caso of CASOS_EXTRATO) {
    it(caso.mes, async () => {
      useMesVisivelStore.setState({ mes: caso.mes });
      await render(<SecaoTransacoes />);

      // Título fixo, sem contagem; a contagem do caso vê-se pelas linhas.
      expect(screen.getByRole("header", { name: "Transações" })).toBeTruthy();
      expect(rotulos()).toHaveLength(caso.contagem);
      // As linhas todas, pela ordem do extrato.
      expect(rotulos()).toEqual(caso.dias.flatMap((d) => d.linhas.map(rotuloLinha)));

      // Os blocos de um dia: o rótulo, o total (só com 2 ou mais) e as linhas de cada um.
      const dias = screen
        .getAllByRole("header")
        .filter((h) => caso.dias.some((d) => d.rotulo === h.props.children));
      expect(dias.map((h) => h.props.children)).toEqual(caso.dias.map((d) => d.rotulo));
      for (const [i, esperado] of caso.dias.entries()) {
        const cabecalho = dias[i].parent!;
        const textos = within(cabecalho).queryAllByText(/./);
        const total = textos.length === 2 ? textos[1].props.children : null;
        expect(total).toBe(
          esperado.total === null
            ? null
            : `${esperado.total < 0 ? "−" : "+"}${eur(Math.abs(esperado.total))}`,
        );
        const doDia = within(cabecalho.parent!)
          .queryAllByRole("button")
          .map((b) => b.props.accessibilityLabel);
        expect(doDia).toEqual(esperado.linhas.map(rotuloLinha));
      }
    });
  }
});

describe("SecaoTransacoes: filtros", () => {
  const escolher = async (seletor: string, opcao: string) => {
    await fireEvent.press(screen.getByLabelText(new RegExp(`^${seletor}, `)));
    await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta(opcao) }));
  };

  for (const c of CASOS_FILTRO_EXTRATO) {
    it(c.nome, async () => {
      useMesVisivelStore.setState({ mes: c.mes });
      await render(<SecaoTransacoes />);
      if (c.busca !== undefined) {
        await fireEvent.changeText(screen.getByLabelText("Pesquisar transações"), c.busca);
      }
      if (c.categoria !== undefined || c.conta !== undefined || c.de !== undefined) {
        await fireEvent.press(screen.getByLabelText(/^Filtrar transações/));
      }
      if (c.categoria !== undefined) await escolher("Categoria", c.categoria);
      if (c.conta !== undefined) await escolher("Conta/cartão", c.conta);
      if (c.de !== undefined) await escolher("De", `${c.de.slice(8)}/${c.de.slice(5, 7)}`);
      if (c.ate !== undefined) await escolher("Até", `${c.ate.slice(8)}/${c.ate.slice(5, 7)}`);

      expect(rotulos().map((r) => r.split(", ")[0])).toEqual(c.titulos);
      if (c.titulos.length === 0) {
        expect(screen.getByText("Nenhuma transação com esse filtro")).toBeTruthy();
      } else {
        expect(screen.getByRole("header", { name: "Transações" })).toBeTruthy();
      }
    });
  }

  it("o botão do painel conta os filtros em uso, e Limpar tudo desfaz todos", async () => {
    await render(<SecaoTransacoes />);
    expect(screen.queryByText("Limpar tudo")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Filtrar transações"));
    await fireEvent.press(screen.getByLabelText(/^Categoria, /));
    await fireEvent.press(screen.getByRole("button", { name: "Receita" }));
    await fireEvent.press(screen.getByLabelText(/^Conta\/cartão, /));
    await fireEvent.press(screen.getByRole("button", { name: opcaoDeConta("Conta D") }));
    expect(screen.getByLabelText("Filtrar transações, 2 ativos")).toBeTruthy();
    expect(rotulos()).toHaveLength(2);
    await fireEvent.press(screen.getByRole("button", { name: "Limpar tudo" }));
    expect(screen.getByLabelText("Filtrar transações")).toBeTruthy();
    expect(rotulos()).toHaveLength(15);
  });

  it("com o painel fechado os filtros em uso viram pílulas, e o X de cada uma tira só esse", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText("Filtrar transações"));
    await fireEvent.press(screen.getByLabelText(/^Categoria, /));
    await fireEvent.press(screen.getByRole("button", { name: "Receita" }));
    await fireEvent.press(screen.getByLabelText(/^Até, /));
    await fireEvent.press(screen.getByRole("button", { name: "10/07" }));
    // Com o painel aberto não há pílulas: os próprios seletores dizem o que está escolhido.
    expect(screen.queryByLabelText("Tirar o filtro Receita")).toBeNull();
    await fireEvent.press(screen.getByLabelText("Filtrar transações, 2 ativos"));
    expect(screen.getByLabelText("Tirar o filtro Até 10/07")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Tirar o filtro Receita"));
    expect(screen.queryByLabelText("Tirar o filtro Receita")).toBeNull();
    expect(screen.getByLabelText("Filtrar transações, 1 ativos")).toBeTruthy();
  });

  it("o período numa pílula", () => {
    expect(rotuloDoPeriodo("2026-07-03", "2026-07-10")).toBe("03/07 – 10/07");
    expect(rotuloDoPeriodo("2026-07-03", "")).toBe("Desde 03/07");
    expect(rotuloDoPeriodo("", "2026-07-10")).toBe("Até 10/07");
  });

  it("o período só vale no mês mostrado: trocar de mês deixa de o aplicar", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText("Filtrar transações"));
    await fireEvent.press(screen.getByLabelText(/^Até, /));
    await fireEvent.press(screen.getByRole("button", { name: "02/07" }));
    expect(rotulos()).toHaveLength(2);
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    expect(rotulos()).toHaveLength(13);
  });

  it("as opções do período respeitam o outro limite (De não passa de Até)", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText("Filtrar transações"));
    await fireEvent.press(screen.getByLabelText(/^Até, /));
    await fireEvent.press(screen.getByRole("button", { name: "05/07" }));
    await fireEvent.press(screen.getByLabelText(/^De, /));
    expect(screen.queryByRole("button", { name: "06/07" })).toBeNull();
    expect(screen.getByRole("button", { name: "05/07" })).toBeTruthy();
  });
});

describe("SecaoTransacoes: tocar numa linha", () => {
  it("receita e despesa abrem Editar e Apagar; Editar abre a folha de edição", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText(/^Jantar, /));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    await act(async () => fechadas["Jantar"]?.());
    expect(useUiStore.getState()).toMatchObject({
      registroAberto: true,
      registroTipo: "despesa",
    });
    const id = useUiStore.getState().editandoId;
    expect(despesasExtrato.find((d) => d.id === id)?.descricao).toBe("Jantar");
  });

  it("uma receita edita-se como receita", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText(/^Cashback, /));
    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    await act(async () => fechadas["Cashback"]?.());
    expect(useUiStore.getState()).toMatchObject({ registroAberto: true, registroTipo: "receita" });
  });

  it("Apagar pede confirmação e, se a pessoa cancela, não grava nada", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText(/^Jantar, /));
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    await act(async () => fechadas["Jantar"]?.());
    expect(confirmarAcao).toHaveBeenCalledWith("Apagar Jantar?");
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
  });

  it("o pagamento de fatura mantém as travas da P4b: não se edita nem se apaga aqui", async () => {
    await render(<SecaoTransacoes />);
    const linha = () => screen.getAllByLabelText(/^Pagamento da fatura, /)[0];
    await fireEvent.press(linha());
    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    await act(async () => fechadas["Pagamento da fatura"]?.());
    expect(mostrarToast).toHaveBeenLastCalledWith(
      "Pagamento de fatura: gerencie na folha do cartão, em Cartões.",
    );
    expect(useUiStore.getState().registroAberto).toBe(false);

    await fireEvent.press(linha());
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    await act(async () => fechadas["Pagamento da fatura"]?.());
    expect(mostrarToast).toHaveBeenLastCalledWith(
      "Pagamento de fatura: gerencie na folha do cartão, em Cartões.",
    );
    expect(confirmarAcao).not.toHaveBeenCalled();
    expect(gravarPatch).not.toHaveBeenCalled();
  });

  it("as outras linhas (fixa, parcela, transferência, carga) abrem um detalhe só de leitura", async () => {
    useMesVisivelStore.setState({ mes: "2026-06" });
    await render(<SecaoTransacoes aoVerParcelas={jest.fn()} />);
    const detalhe = (rotulo: string) => screen.getByLabelText(new RegExp(`^${rotulo}: `));

    await fireEvent.press(screen.getByLabelText(/^Ginásio, /));
    expect(screen.getByRole("header", { name: "Ginásio" })).toBeTruthy();
    expect(within(detalhe("Valor")).getByText(eur(2000))).toBeTruthy();
    expect(within(detalhe("Data")).getByText("20/06/2026")).toBeTruthy();
    expect(within(detalhe("Categoria")).getByText("Saúde")).toBeTruthy();
    expect(within(detalhe("Conta/cartão")).getByText("Conta D")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Editar|Apagar|Mover/ })).toBeNull();

    await fireEvent.press(screen.getByLabelText(/^Casa, Carga Elétrica/));
    expect(screen.getByRole("header", { name: "Casa" })).toBeTruthy();
    expect(within(detalhe("Valor")).getByText(eur(4500))).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Editar|Apagar|Abrir|Ver em/ })).toBeNull();
    // Desde a P5e uma carga que afinal não era recarga move-se para as despesas (ver
    // `SecaoTransacoesEscrita.test.tsx`); aqui só se confere que o detalhe o oferece.
    expect(
      screen.getByRole("button", { name: "Não foi uma recarga: mover para despesas" }),
    ).toBeTruthy();
  });

  it("o detalhe de uma transferência diz de que conta saiu, sem botões se ninguém os pediu", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.press(screen.getByLabelText(/^Conta D → Mastercard B, /));
    expect(screen.getByRole("header", { name: "Conta D → Mastercard B" })).toBeTruthy();
    expect(screen.getByLabelText(`Valor: ${eur(15000)}`)).toBeTruthy();
    expect(screen.getByLabelText("Categoria: Transferência")).toBeTruthy();
    expect(screen.getByLabelText("Conta/cartão: Conta D")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ver em Parcelas/ })).toBeNull();
  });

  it("o detalhe de uma parcela leva ao separador Parcelas", async () => {
    useMesVisivelStore.setState({ mes: "2026-07" });
    const ver = jest.fn();
    await render(<SecaoTransacoes aoVerParcelas={ver} />);
    await fireEvent.press(screen.getByLabelText(/^Sofá \(3\/6\), /));
    await fireEvent.press(screen.getByRole("button", { name: "Ver em Parcelas" }));
    expect(ver).toHaveBeenCalledTimes(1);
  });
});

describe("SecaoTransacoes: abrir, filtrar e ver mais não gravam nada", () => {
  it("nenhuma gravação passa pela caixa de saída", async () => {
    await render(<SecaoTransacoes />);
    await fireEvent.changeText(screen.getByLabelText("Pesquisar transações"), "co");
    await fireEvent.press(screen.getByLabelText(/^Filtrar transações/));
    await fireEvent.press(screen.getByLabelText(/^Categoria, /));
    await fireEvent.press(screen.getByRole("button", { name: "Despesa" }));
    await fireEvent.press(screen.getAllByLabelText(/^Compra, /)[0]);
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
  });
});

describe("SecaoTransacoes: listas longas", () => {
  const muitas = (n: number): DespesaCorrente[] =>
    Array.from({ length: n }, (_, i) => ({
      id: `z${String(i).padStart(3, "0")}`,
      descricao: `Despesa ${String(i).padStart(3, "0")}`,
      valor: 100,
      data: `2026-07-${String(1 + (i % 9)).padStart(2, "0")}`,
      categoria: "Compras",
      contaCartao: "Conta D",
    }));

  it("mostra 15 de cada vez, com «Ver mais»", async () => {
    useDespesasStore.setState(lista(muitas(40)));
    useReceitasStore.setState(lista([]));
    useDespesasFixasStore.setState(lista([]));
    useParcelasStore.setState(lista([]));
    useTransferenciasStore.setState(lista([]));
    useVeiculoStore.setState({
      dados: { ...veiculoExtrato, cargas: [] },
      carregado: true,
      erro: false,
    });
    await render(<SecaoTransacoes />);
    expect(linhas()).toHaveLength(15);
    await fireEvent.press(screen.getByRole("button", { name: "Ver mais" }));
    expect(linhas()).toHaveLength(30);
    await fireEvent.press(screen.getByRole("button", { name: "Ver mais" }));
    expect(linhas()).toHaveLength(40);
    expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
  });

  it("o total de um dia partido pelo «Ver mais» é o do dia inteiro", async () => {
    // Dois dias de 10 despesas de 1,00 cada: com 15 à vista, o dia 20 está inteiro e o dia 19 tem
    // só 5 linhas. O total do dia 19 é na mesma o do dia inteiro (10,00), não o das 5 que se veem
    // (5,00, que é o que a web mostraria na primeira página).
    const doDia = (dia: string, n: number, prefixo: string): DespesaCorrente[] =>
      Array.from({ length: n }, (_, i) => ({
        id: `${prefixo}${String(i).padStart(2, "0")}`,
        descricao: `${prefixo} ${i}`,
        valor: 100,
        data: `2026-07-${dia}`,
        categoria: "Compras",
        contaCartao: "Conta D",
      }));
    useDespesasStore.setState(lista([...doDia("20", 10, "a"), ...doDia("19", 10, "b")]));
    useReceitasStore.setState(lista([]));
    useDespesasFixasStore.setState(lista([]));
    useParcelasStore.setState(lista([]));
    useTransferenciasStore.setState(lista([]));
    useVeiculoStore.setState({
      dados: { ...veiculoExtrato, cargas: [] },
      carregado: true,
      erro: false,
    });
    await render(<SecaoTransacoes />);
    expect(linhas()).toHaveLength(15);
    expect(screen.getAllByText(`−${eur(1000)}`)).toHaveLength(2);
    expect(screen.queryByText(`−${eur(500)}`)).toBeNull();
  });
});

describe("SecaoTransacoes: estados", () => {
  it("um mês sem nada diz que nada foi movimentado e não oferece filtros nem pesquisa", async () => {
    useMesVisivelStore.setState({ mes: "2025-01" });
    await render(<SecaoTransacoes />);
    expect(screen.getByText("Nada movimentado em janeiro 2025")).toBeTruthy();
    expect(screen.queryByLabelText("Pesquisar transações")).toBeNull();
    expect(screen.queryByLabelText(/^Filtrar transações/)).toBeNull();
  });

  it("enquanto um dos seis domínios não carregou, mostra o esqueleto e não afirma que está vazio", async () => {
    useParcelasStore.setState({ itens: [], carregado: false, erro: false });
    useMesVisivelStore.setState({ mes: "2025-01" });
    await render(<SecaoTransacoes />);
    expect(screen.queryByText(/Nada movimentado/)).toBeNull();
  });

  it("falha de sincronização sem nada para mostrar não diz que está vazio", async () => {
    useMesVisivelStore.setState({ mes: "2025-01" });
    useDespesasStore.setState({ itens: [], carregado: true, erro: true });
    await render(<SecaoTransacoes />);
    expect(screen.getByText("Não deu para carregar o extrato deste mês.")).toBeTruthy();
    expect(screen.queryByText(/Nada movimentado/)).toBeNull();
  });

  it("falha de sincronização com linhas à vista levanta o aviso e as linhas ficam", async () => {
    useDespesasStore.setState({ itens: despesasExtrato, carregado: true, erro: true });
    await render(<SecaoTransacoes />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    expect(rotulos()).toHaveLength(15);
  });

  it("o modo discreto esconde todos os valores, mas não os títulos nem as contagens", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, modoDiscreto: true } });
    await render(<SecaoTransacoes />);
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.getByRole("header", { name: "Transações" })).toBeTruthy();
    expect(rotulos()).toHaveLength(15);
    expect(screen.getByLabelText("Jantar, Alimentação · Conta D, valor oculto")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Conta D → Mastercard B, /));
    expect(screen.queryByText(/€/)).toBeNull();
  });

  it("cada linha cumpre o alvo de toque de 44 pt", async () => {
    await render(<SecaoTransacoes />);
    const estilo = linhas()[0].props.style;
    expect(StyleSheet.flatten(estilo).minHeight).toBeGreaterThanOrEqual(44);
  });
});
