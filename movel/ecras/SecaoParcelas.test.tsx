import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { cfgCartoes } from "@partilhado/testes/casosCartoes";
import {
  CASOS_PARCELAS,
  MESES_DA_MAQUINA,
  ORDENS_PARCELAS_JULHO,
  parcelasConta,
  type ParcelaEsperada,
} from "@partilhado/testes/casosParcelas";
import { gravarPatch, gravarValor } from "@partilhado/services/outbox";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { fixarRelogio } from "./dadosDeTeste";
import SecaoParcelas from "./SecaoParcelas";

// Prova de que o ecrã só lê: nenhuma gravação passa pelo ponto de entrada da caixa de saída.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta.
// Guarda-se o aviso de «já saiu»: o detalhe de uma liquidada só abre quando a lista sai.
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
const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const comHidden = { includeHiddenElements: true };

function carregar(mes: string, parcelas = parcelasConta) {
  useCfgStore.setState({ cfg: cfgCartoes, carregado: true });
  useParcelasStore.setState({ itens: parcelas, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes });
}

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => {
  jest.clearAllMocks();
  carregar("2026-07");
});

/** As linhas de parcela desenhadas (não os botões de ordem), pela ordem do ecrã. */
const linhas = () => screen.queryAllByLabelText(/ pagas, /);
const linhaDe = (nome: string) => screen.getByLabelText(new RegExp(`^${escapar(nome)}, `));

function conferir(x: ParcelaEsperada) {
  const l = linhaDe(x.descricao);
  expect(within(l).getByText(x.descricao)).toBeTruthy();
  expect(within(l).getByText(`${x.pagas}/${x.total}`, comHidden)).toBeTruthy();
  expect(within(l).getByText(`${eur(x.porMes)}/mês`)).toBeTruthy();
  if (x.cartao === null) expect(within(l).queryByText(x.cartao ?? "")).toBeNull();
  else expect(within(l).getByText(x.cartao)).toBeTruthy();
  if (x.porPagar === 0) {
    expect(within(l).getByText("liquidada")).toBeTruthy();
    expect(within(l).queryByText("a pagar")).toBeNull();
  } else {
    expect(within(l).getByText(eur(x.porPagar))).toBeTruthy();
    expect(within(l).getByText("a pagar")).toBeTruthy();
  }
}

describe("SecaoParcelas: os números desenhados são os da conta fixa de casosParcelas", () => {
  for (const caso of CASOS_PARCELAS) {
    it(caso.mes, async () => {
      useMesVisivelStore.setState({ mes: caso.mes });
      await render(<SecaoParcelas />);

      expect(
        screen.getByText(`${eur(caso.totalDoMes)}/mês · ${eur(caso.restanteTotal)} a pagar`),
      ).toBeTruthy();
      // As em curso, pela ordem «Mais recentes».
      expect(linhas().map((l) => l.props.accessibilityLabel.split(", ")[0])).toEqual(
        caso.ativas.map((x) => x.descricao),
      );
      for (const x of caso.ativas) conferir(x);

      // As liquidadas entram pelo lado em modo foco ao tocar na linha do fundo do cartão.
      await fireEvent.press(
        screen.getByRole("button", { name: `Liquidadas (${caso.liquidadas.length})` }),
      );
      expect(linhas().map((l) => l.props.accessibilityLabel.split(", ")[0])).toEqual(
        caso.liquidadas.map((x) => x.descricao),
      );
      for (const x of caso.liquidadas) conferir(x);
      // E volta às ativas pela seta de voltar.
      await fireEvent.press(screen.getByRole("button", { name: "Voltar às parcelas" }));
      expect(linhas()).toHaveLength(caso.ativas.length);
    });
  }
});

describe("SecaoParcelas: ordem", () => {
  const nomeDe = (id: string) => parcelasConta.find((p) => p.id === id)?.descricao;
  const ordenarPor = async (rotulo: string) => {
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    await fireEvent.press(screen.getByRole("radio", { name: rotulo }));
  };
  const nomes = () => linhas().map((l) => l.props.accessibilityLabel.split(", ")[0]);

  it.each([
    ["Próximo vencimento", "proximoVencimento"],
    ["Valor restante", "valorRestante"],
  ])("%s", async (rotulo, chave) => {
    await render(<SecaoParcelas />);
    await ordenarPor(rotulo);
    expect(nomes()).toEqual(ORDENS_PARCELAS_JULHO[chave].map(nomeDe));
  });

  it("valor da parcela: o primeiro toque é o maior, o segundo o menor", async () => {
    await render(<SecaoParcelas />);
    await ordenarPor("Valor da parcela");
    expect(nomes()).toEqual(ORDENS_PARCELAS_JULHO.maiorValorParcela.map(nomeDe));
    await ordenarPor("Valor da parcela, decrescente");
    expect(nomes()).toEqual(ORDENS_PARCELAS_JULHO.menorValorParcela.map(nomeDe));
  });

  it("a ordem desce com o mês: trocar de mês muda o que está em curso", async () => {
    await render(<SecaoParcelas />);
    expect(nomes()).toHaveLength(5);
    await act(async () => useMesVisivelStore.setState({ mes: "2027-01" }));
    // Em janeiro de 2027 o Telemóvel já está liquidado: sobram quatro.
    expect(nomes()).toHaveLength(4);
  });
});

describe("SecaoParcelas: o detalhe de cada compra", () => {
  const detalhe = (rotulo: string) => screen.getByLabelText(new RegExp(`^${escapar(rotulo)}: `));

  it("a Máquina de lavar: valor irregular, mês a mês", async () => {
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Máquina de lavar"));
    expect(screen.getByRole("header", { name: "Máquina de lavar" })).toBeTruthy();
    expect(within(detalhe("Cartão")).getByText("Sem cartão")).toBeTruthy();
    expect(within(detalhe("Categoria")).getByText("Casa")).toBeTruthy();
    expect(within(detalhe("Parcelas pagas")).getByText("1 de 4")).toBeTruthy();
    expect(within(detalhe("Por mês")).getByText(eur(13000))).toBeTruthy();
    expect(within(detalhe("Falta pagar")).getByText(eur(37500))).toBeTruthy();
    expect(within(detalhe("Próximo mês em aberto")).getByText("julho 2026")).toBeTruthy();
    expect(within(detalhe("Débito direto")).getByText("Não")).toBeTruthy();
    // Meses começam recolhidos e expandem ao toque.
    expect(screen.queryByLabelText(/junho 2026/)).toBeNull();
    const botaoMeses = screen.getByRole("button", { name: "Meses" });
    expect(botaoMeses).toHaveProp("accessibilityState", { expanded: false });
    await fireEvent.press(botaoMeses);
    expect(screen.getByRole("button", { name: "Meses" })).toHaveProp("accessibilityState", {
      expanded: true,
    });
    for (const m of MESES_DA_MAQUINA) {
      const rotulo = `${{ "06": "junho", "07": "julho", "08": "agosto", "09": "setembro" }[m.mes.slice(5)]} 2026 · ${m.paga ? "paga" : "em aberto"}`;
      expect(within(detalhe(rotulo)).getByText(eur(m.valor))).toBeTruthy();
    }
  });

  it("o Portátil em janeiro de 2027: débito direto, dois meses já cobrados", async () => {
    useMesVisivelStore.setState({ mes: "2027-01" });
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Portátil"));
    expect(within(detalhe("Cartão")).getByText("Mastercard B")).toBeTruthy();
    expect(
      within(detalhe("Débito direto")).getByText("Sim, entra na fatura do cartão"),
    ).toBeTruthy();
    expect(within(detalhe("Parcelas pagas")).getByText("2 de 4")).toBeTruthy();
    expect(within(detalhe("Próximo mês em aberto")).getByText("janeiro 2027")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Meses" }));
    // 150,01 + 150,00 + 150,00 + 150,00: o cêntimo que sobra fica no primeiro mês.
    expect(within(detalhe("novembro 2026 · paga")).getByText(eur(15001))).toBeTruthy();
    expect(within(detalhe("fevereiro 2027 · em aberto")).getByText(eur(15000))).toBeTruthy();
  });

  it("uma liquidada diz que não há mês em aberto", async () => {
    await render(<SecaoParcelas />);
    await fireEvent.press(screen.getByRole("button", { name: "Liquidadas (1)" }));
    await fireEvent.press(linhaDe("Auriculares"));
    expect(within(detalhe("Próximo mês em aberto")).getByText("Nenhum")).toBeTruthy();
    expect(within(detalhe("Falta pagar")).getByText(eur(0))).toBeTruthy();
    expect(within(detalhe("Parcelas pagas")).getByText("3 de 3")).toBeTruthy();
  });

  it("uma compra de uma parcela só", async () => {
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Bilhete"));
    expect(within(detalhe("Parcelas pagas")).getByText("0 de 1")).toBeTruthy();
    expect(within(detalhe("Por mês")).getByText(eur(4550))).toBeTruthy();
  });
});

describe("SecaoParcelas: ler não grava", () => {
  it("abrir, ordenar, mudar de mês e abrir os detalhes não grava nada", async () => {
    await render(<SecaoParcelas />);
    await fireEvent.press(linhaDe("Sofá"));
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    await fireEvent.press(screen.getByRole("radio", { name: "Valor restante" }));
    await act(async () => useMesVisivelStore.setState({ mes: "2026-08" }));
    await fireEvent.press(screen.getByRole("button", { name: "Liquidadas (1)" }));
    expect(gravarPatch).not.toHaveBeenCalled();
    expect(gravarValor).not.toHaveBeenCalled();
  });
});

describe("SecaoParcelas: estados", () => {
  it("sem parcelas diz que não há nenhuma compra em prestações", async () => {
    carregar("2026-07", []);
    await render(<SecaoParcelas />);
    expect(screen.getByText("Nenhuma compra em prestações")).toBeTruthy();
    expect(screen.queryByLabelText(/^Ordenar por/)).toBeNull();
    expect(screen.getByText(`${eur(0)}/mês · ${eur(0)} a pagar`)).toBeTruthy();
  });

  it("só liquidadas: mostra «Tudo liquidado.» e a linha discreta entra pelo lado", async () => {
    carregar(
      "2026-07",
      parcelasConta.filter((p) => p.id === "pC"),
    );
    await render(<SecaoParcelas />);
    expect(screen.getByText(/Tudo liquidado/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Liquidadas (1)" })).toBeTruthy();
    expect(screen.queryByLabelText(/^Ordenar por/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Liquidadas (1)" }));
    expect(linhas()).toHaveLength(1);
    expect(screen.queryByText(/Tudo liquidado/)).toBeNull();
  });

  it("falha de sincronização levanta o aviso e os números continuam", async () => {
    useParcelasStore.setState({ erro: true });
    await render(<SecaoParcelas />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    expect(linhaDe("Sofá")).toBeTruthy();
  });

  it("o modo discreto esconde os valores e deixa as contagens", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, modoDiscreto: true } });
    await render(<SecaoParcelas />);
    expect(screen.queryByText(/€/)).toBeNull();
    expect(screen.getByText("••••/mês · •••• a pagar")).toBeTruthy();
    expect(within(linhaDe("Sofá")).getByText("3/6", comHidden)).toBeTruthy();
    expect(linhaDe("Sofá")).toHaveProp(
      "accessibilityLabel",
      "Sofá, 3 de 6 pagas, ••••/mês, •••• a pagar",
    );
    await fireEvent.press(linhaDe("Sofá"));
    expect(screen.queryByText(/€/)).toBeNull();
  });

  it("uma lista longa mostra todas as parcelas direto, sem botão «Ver mais»", async () => {
    const muitas = Array.from({ length: 20 }, (_, i) => ({
      ...parcelasConta[1],
      id: `x${String(i).padStart(2, "0")}`,
      descricao: `Compra ${String(i).padStart(2, "0")}`,
    }));
    carregar("2026-07", muitas);
    await render(<SecaoParcelas />);
    expect(linhas()).toHaveLength(20);
    expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
  });

  it("os alvos de toque têm pelo menos 44 pt", async () => {
    await render(<SecaoParcelas />);
    const estilo = linhaDe("Sofá").props.style;
    expect(StyleSheet.flatten(estilo)).toMatchObject({
      minHeight: 56,
    });
  });
});
