// Os lançamentos agendados no sino (F5): os dois grupos, o selo, os botões e o menu das futuras.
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
import type { Agendada } from "../agendadas/agendadas";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { usePedidoLembretesStore } from "../agendadas/pedidoLembretes";
import { useToastStore } from "@partilhado/stores/toastStore";
import {
  abrirAgendada,
  apagarDoSino,
  confirmarDoSino,
  descartarDoSino,
} from "../registo/acoesAgendadas";
import { registarFolhaAberta } from "./folhasAbertas";
import SinoNotificacoes from "./SinoNotificacoes";

// As ações falam com o banco: aqui só se confirma que o sino as chama.
jest.mock("../registo/acoesAgendadas", () => ({
  abrirAgendada: jest.fn(),
  apagarDoSino: jest.fn(async () => {}),
  confirmarDoSino: jest.fn(async () => null),
  descartarDoSino: jest.fn(async () => {}),
}));

// Hoje é 15/07/2026; só o relógio é falso.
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

// Cada folha avisa que saiu de vez pelo seu `aoFicarFechada`; guarda-se por título.
const fechadas: Record<string, (() => void) | undefined> = {};
jest.mock("./BottomSheet", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: {
      titulo?: string;
      aberta: boolean;
      children: unknown;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[p.titulo ?? ""] = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});
jest.mock("./EcraSobreposto", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: {
      titulo?: string;
      aberta: boolean;
      children: unknown;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[p.titulo ?? ""] = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});
jest.mock("./PainelFlutuante", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (p: {
      titulo?: string;
      aberta: boolean;
      children: unknown;
      aoFicarFechada?: () => void;
    }) => {
      fechadas[p.titulo ?? ""] = p.aoFicarFechada;
      return p.aberta ? <View>{p.children as never}</View> : null;
    },
  };
});

const vazio = { carregado: true, erro: false };
const seguro = {
  id: "f9",
  descricao: "Seguro",
  valor: 5000,
  categoria: "Casa",
  diaVencimento: 3,
  pagoPorMes: {},
};
const ag = (id: string, data: string, extra: Partial<Agendada> = {}): Agendada => ({
  id,
  tipo: "despesa",
  descricao: `Item ${id}`,
  valor: 85000,
  data,
  etiqueta: "Casa",
  conta: "",
  criadoEm: 1,
  ...extra,
});

function dados(fixas: unknown[], agendadas: Agendada[]) {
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
  useAgendadasStore.setState({ itens: agendadas, ...vazio });
}

beforeEach(() => jest.clearAllMocks());

describe("o sino com lançamentos agendados", () => {
  it("só com futuras: mostra o grupo Agendadas, sem «Tudo em dia», e o selo não as conta", async () => {
    dados([], [ag("f1", "2026-08-20", { descricao: "Renda" })]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    expect(screen.getByLabelText("Lembretes, nada pendente")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Lembretes, nada pendente"));
    expect(screen.queryByText("Tudo em dia")).toBeNull();
    expect(screen.getByText("Agendadas")).toBeTruthy();
    expect(screen.getByLabelText("Renda, 20/08, € 850,00")).toBeTruthy();
    expect(screen.queryByText("Para confirmar")).toBeNull();
  });

  it("os dois grupos: Para confirmar por cima dos lembretes e Agendadas no fim; o selo conta-os", async () => {
    dados(
      [seguro],
      [
        ag("a", "2026-07-15", { descricao: "Hoje" }),
        ag("b", "2026-07-13", { descricao: "Atrasada" }),
        ag("c", "2026-08-01", { descricao: "Futura" }),
      ],
    );
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    // 1 lembrete (Seguro) + 2 para confirmar; a futura não conta.
    await fireEvent.press(screen.getByLabelText("Lembretes, 3 pendência(s)"));
    expect(screen.getAllByRole("header").map((h) => h.props.children)).toEqual([
      "Para confirmar",
      "Em atraso",
      "Agendadas",
    ]);
    // A mais antiga primeiro; o detalhe diz «há N dias» ou «hoje».
    expect(screen.getByLabelText("Atrasada, há 2 dias, € 850,00")).toBeTruthy();
    expect(screen.getByLabelText("Hoje, hoje, € 850,00")).toBeTruthy();
    expect(screen.getByLabelText("Futura, 01/08, € 850,00")).toBeTruthy();
  });

  it("uma receita mostra-se com +", async () => {
    dados([], [ag("r", "2026-07-15", { tipo: "receita", descricao: "Salário" })]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, 1 pendência(s)"));
    expect(screen.getByLabelText("Salário, hoje, +€ 850,00")).toBeTruthy();
  });

  it("os botões em 1 linha: Confirmar (✓), tocar na linha para editar e Não aconteceu (×)", async () => {
    const hoje = ag("a", "2026-07-15");
    dados([], [hoje]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, 1 pendência(s)"));

    await fireEvent.press(screen.getByRole("button", { name: "Confirmar" }));
    expect(confirmarDoSino).toHaveBeenCalledWith(hoje);

    await fireEvent.press(screen.getByRole("button", { name: "Não aconteceu" }));
    expect(descartarDoSino).toHaveBeenCalledWith(hoje);

    await fireEvent.press(screen.getByLabelText("Item a, hoje, € 850,00"));
    // A folha do registo só abre depois de o painel do sino sair.
    expect(abrirAgendada).not.toHaveBeenCalled();
    await act(async () => fechadas.Lembretes?.());
    expect(abrirAgendada).toHaveBeenCalledWith(hoje, "confirmar");
  });

  it("cada item em Para confirmar mostra o respetivo botão compacto de Confirmar", async () => {
    dados([], [ag("a", "2026-07-14"), ag("b", "2026-07-15")]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, 2 pendência(s)"));
    expect(screen.getAllByRole("button", { name: "Confirmar" })).toHaveLength(2);
  });

  it("Confirmar que não dá (cartão apagado) abre Editar e confirmar com o porquê", async () => {
    const hoje = ag("a", "2026-07-15");
    dados([], [hoje]);
    (confirmarDoSino as jest.Mock).mockResolvedValueOnce("O cartão já não existe.");
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, 1 pendência(s)"));
    await fireEvent.press(screen.getByRole("button", { name: "Confirmar" }));
    await act(async () => fechadas.Lembretes?.());
    expect(abrirAgendada).toHaveBeenCalledWith(hoje, "confirmar", "O cartão já não existe.");
  });

  it("tocar numa futura abre o menu com Editar e Apagar, depois de a folha sair", async () => {
    const futura = ag("c", "2026-08-01", { descricao: "Futura" });
    dados([], [futura]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, nada pendente"));
    await fireEvent.press(screen.getByLabelText("Futura, 01/08, € 850,00"));
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
    await act(async () => fechadas.Lembretes?.());

    await fireEvent.press(screen.getByRole("button", { name: "Editar" }));
    await act(async () => fechadas.Futura?.());
    expect(abrirAgendada).toHaveBeenCalledWith(futura, "editar");
  });

  it("Apagar pede ao menu e chama apagarDoSino (a confirmação é dessa ação)", async () => {
    const futura = ag("c", "2026-08-01", { descricao: "Futura" });
    dados([], [futura]);
    await render(<SinoNotificacoes irPara={jest.fn()} />);
    await fireEvent.press(screen.getByLabelText("Lembretes, nada pendente"));
    await fireEvent.press(screen.getByLabelText("Futura, 01/08, € 850,00"));
    await act(async () => fechadas.Lembretes?.());
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    await act(async () => fechadas.Futura?.());
    expect(apagarDoSino).toHaveBeenCalledWith(futura);
  });
});

describe("toque num aviso de um agendado", () => {
  const pedir = (caminho: string) =>
    act(async () => {
      usePedidoLembretesStore.getState().pedir();
      usePedidoLembretesStore.getState().entregar(caminho);
    });
  const tresSinos = () => (
    <>
      <SinoNotificacoes irPara={jest.fn()} rota="index" />
      <SinoNotificacoes irPara={jest.fn()} rota="despesas" />
      <SinoNotificacoes irPara={jest.fn()} rota="despesas" />
    </>
  );
  beforeEach(() => {
    usePedidoLembretesStore.getState().limpar();
    useToastStore.setState({ mensagem: "" });
    dados([], [ag("a", "2026-07-15", { descricao: "Hoje" })]);
  });

  it("só um sino do ecrã à vista abre a folha, mesmo com vários montados", async () => {
    await render(tresSinos());
    await pedir("/despesas");
    expect(screen.getAllByText("Para confirmar")).toHaveLength(1);
    expect(usePedidoLembretesStore.getState().pedido).toBeNull();
  });

  it("um sino que monta com o pedido já entregue (app aberta a frio) atende-o", async () => {
    await pedir("/");
    await render(tresSinos());
    expect(screen.getAllByText("Para confirmar")).toHaveLength(1);
  });

  it("com outra folha no ecrã não abre nem a fecha: só avisa", async () => {
    const fechar = registarFolhaAberta();
    await render(tresSinos());
    await pedir("/");
    expect(screen.queryByText("Para confirmar")).toBeNull();
    expect(useToastStore.getState().mensagem).toBe("Já há uma folha aberta.");
    expect(usePedidoLembretesStore.getState().pedido).toBeNull();
    fechar();
  });
});
