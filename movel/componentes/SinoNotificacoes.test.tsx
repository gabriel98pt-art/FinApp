import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import SinoNotificacoes, { detalheDaNotificacao, POR_TIPO } from "./SinoNotificacoes";

// Só o relógio é falso: a folha e as promessas continuam reais.
beforeAll(() =>
  jest.useFakeTimers({
    now: new Date(2026, 6, 15, 12),
    doNotFake: [
      "setTimeout",
      "setInterval",
      "setImmediate",
      "clearTimeout",
      "clearInterval",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  }),
);
afterAll(() => jest.useRealTimers());

// O sistema avisa que a folha saiu de vez com `aoFicarFechada`; aqui captura-se.
let aoFicarFechada: (() => void) | undefined;
jest.mock("./BottomSheet", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: { aberta: boolean; children: unknown; aoFicarFechada?: () => void }) => {
      aoFicarFechada = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});
jest.mock("./EcraSobreposto", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: { aberta: boolean; children: unknown; aoFicarFechada?: () => void }) => {
      aoFicarFechada = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});
jest.mock("./PainelFlutuante", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: { aberta: boolean; children: unknown; aoFicarFechada?: () => void }) => {
      aoFicarFechada = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});

const vazio = { carregado: true, erro: false };
function dados(fixas: unknown[]) {
  useCfgStore.setState({
    cfg: { ...cfgExemplo, ...CONFIG_PADRAO, ...cfgExemplo },
    carregado: true,
  });
  useReceitasStore.setState({ itens: [], ...vazio });
  useDespesasStore.setState({ itens: [], ...vazio });
  useTransferenciasStore.setState({ itens: [], ...vazio });
  useParcelasStore.setState({ itens: [], ...vazio });
  useVeiculoStore.setState({
    dados: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    ...vazio,
  });
  useDespesasFixasStore.setState({ itens: fixas as never, ...vazio });
}

const seguro = {
  id: "f9",
  descricao: "Seguro",
  valor: 5000,
  categoria: "Casa",
  diaVencimento: 3,
  pagoPorMes: {},
};

describe("SinoNotificacoes", () => {
  it("sem pendências: diz que está tudo em dia", async () => {
    dados([]);
    const irPara = jest.fn();
    await render(<SinoNotificacoes irPara={irPara} />);
    const sino = screen.getByLabelText("Lembretes, nada pendente");
    await fireEvent.press(sino);
    expect(screen.getByText("Tudo em dia")).toBeTruthy();
  });

  it("com uma fixa vencida: conta no sino, lista-a com os dias de atraso e leva às Despesas › Fixas", async () => {
    dados([seguro]);
    const irPara = jest.fn();
    await render(<SinoNotificacoes irPara={irPara} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, 1 pendência(s)"));
    const linha = screen.getByLabelText(/^Seguro, há 12 dias/);
    await fireEvent.press(linha);
    // Só navega depois de a folha sair.
    expect(irPara).not.toHaveBeenCalled();
    await act(async () => aoFicarFechada?.());
    // Na aba Fixas, onde a fixa se gere (a web abre Despesas em Correntes; a parcela já ia à aba).
    expect(irPara).toHaveBeenCalledWith("despesas", { aba: "fixas", pedido: expect.any(String) });
  });

  it("o número do selo não cresce com a letra do sistema (o selo é fixo)", async () => {
    dados([seguro]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    expect(screen.getByText("1", { includeHiddenElements: true }).props.allowFontScaling).toBe(
      false,
    );
  });

  it("cada tipo leva a um ecrã que existe", () => {
    expect(POR_TIPO.parcela.rota).toBe("cartoes");
    expect(POR_TIPO.fatura.rota).toBe("cartoes");
    expect(POR_TIPO.fixa.rota).toBe("despesas");
    expect(POR_TIPO.orcamento.rota).toBe("planeamento");
  });

  it("os dias de atraso e o teto escrevem-se como na web", () => {
    const base = { id: "x", refId: "x", titulo: "T", valor: 1 };
    expect(detalheDaNotificacao({ ...base, tipo: "fixa", diasAtraso: 1 })).toBe("há 1 dia");
    expect(detalheDaNotificacao({ ...base, tipo: "fixa", diasAtraso: 4, detalhe: "Visa" })).toBe(
      "há 4 dias · Visa",
    );
    expect(detalheDaNotificacao({ ...base, tipo: "orcamento", pct: 120 })).toBe("120% do teto");
  });

  it("o botão do sino tem 44 de alvo", async () => {
    dados([]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    expect(screen.getByLabelText("Lembretes, nada pendente")).toHaveStyle({
      width: 44,
      height: 44,
    });
  });

  it("não repete alertas de orçamento (já mostrados nos anéis do Início)", async () => {
    dados([]);
    useCfgStore.setState({
      cfg: { ...cfgExemplo, ...CONFIG_PADRAO, ...cfgExemplo, orcamentos: { Casa: 1000 } },
      carregado: true,
    });
    useDespesasStore.setState({
      itens: [
        {
          id: "d1",
          descricao: "Super",
          valor: 2500,
          data: "2026-07-10",
          categoria: "Casa",
          contaCartao: "Conta",
        },
      ],
      ...vazio,
    });
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, nada pendente"));
    expect(screen.getByText("Tudo em dia")).toBeTruthy();
  });
});
