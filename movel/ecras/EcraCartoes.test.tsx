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
import { escuro } from "../tema";
import { fixarRelogio } from "./dadosDeTeste";
import EcraCartoes from "./EcraCartoes";

// Prova de que o ecrã só lê: nenhuma gravação passa pelo ponto de entrada da caixa de saída.
jest.mock("@partilhado/services/outbox", () => ({
  ...jest.requireActual("@partilhado/services/outbox"),
  gravarPatch: jest.fn(),
  gravarValor: jest.fn(),
}));

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta e guarda-se o tamanho.
const tamanhos: Record<string, string | undefined> = {};
jest.mock("../componentes/BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; tamanho?: string; children: unknown }) => {
      tamanhos[props.titulo] = props.tamanho;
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
          expect(within(linha).getByText(e.sub)).toBeTruthy();
          expect(within(linha).getByText(eur(e.valor))).toBeTruthy();
          if (e.estado !== null) {
            expect(within(linha).getByText(e.estado === "Pago" ? "pago" : "a pagar")).toBeTruthy();
          }

          // ---- a folha da conta ----
          await fireEvent.press(linha);
          expect(screen.getByRole("header", { name: e.nome })).toBeTruthy();
          const linhaDe = (rotulo: string) =>
            screen.getByLabelText(new RegExp(`^${escapar(rotulo)}: `));
          expect(
            within(linhaDe("Tipo")).getByText(e.tipo === "credit" ? "Crédito" : "Débito"),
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
            expect(tamanhos[e.nome]).toBe("conteudo");
            return;
          }

          const f = e.fatura;
          expect(tamanhos[e.nome]).toBe("grande");
          expect(within(linhaDe(`Fatura de ${caso.rotulo}`)).getByText(eur(f.devido))).toBeTruthy();
          const seguinte = `Fatura de ${caso.rotuloSeguinte}${caso.emFormacao ? " (em formação)" : ""}`;
          expect(within(linhaDe(seguinte)).getByText(eur(f.seguinte))).toBeTruthy();

          expect(screen.getByText(`Compras de ${caso.ciclo}`)).toBeTruthy();
          expect(screen.queryByText("valor manual") !== null).toBe(f.manual);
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

describe("EcraCartoes: só leitura", () => {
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

  it("a folha não tem Pagar, Ajustar, Reabrir, Remover nem Ajustar saldo", async () => {
    await render(<EcraCartoes />);
    for (const conta of ["Visa A", "Mastercard B", "Conta D"]) {
      await fireEvent.press(screen.getByLabelText(new RegExp(`^${conta}, `)));
      expect(
        screen.queryByRole("button", { name: /Pagar|Ajustar|Reabrir|Remover|Apagar/ }),
      ).toBeNull();
      expect(screen.queryByText(/^(Pagar|Ajustar valor|Ajustar saldo|Reabrir)$/)).toBeNull();
    }
  });
});

describe("EcraCartoes: estados do ecrã", () => {
  it("sem contas nem cartões diz que não há nenhum", async () => {
    useCfgStore.setState({ cfg: { ...cfgCartoes, contasCartoes: [], tipoCartao: {} } });
    await render(<EcraCartoes />);
    expect(screen.getByText("Nenhuma conta ou cartão")).toBeTruthy();
  });

  it("um domínio que não sincronizou levanta o aviso, e os números continuam", async () => {
    useDespesasStore.setState({ erro: true });
    await render(<EcraCartoes />);
    expect(screen.getByText(/Alguns valores não sincronizaram/)).toBeTruthy();
    expect(screen.getByLabelText(/^Visa A, /)).toBeTruthy();
  });

  it("sem erro de sincronização não há aviso", async () => {
    await render(<EcraCartoes />);
    expect(screen.queryByText(/não sincronizaram/)).toBeNull();
  });

  it("Esconder recolhe a lista e diz quantas estão escondidas; Mostrar traz-a de volta", async () => {
    await render(<EcraCartoes />);
    await fireEvent.press(screen.getByRole("button", { name: "Esconder" }));
    expect(screen.queryByLabelText(/^Visa A, /)).toBeNull();
    expect(screen.getByRole("header", { name: "Cartões e contas · 5 escondidos" })).toBeTruthy();
    expect(useCartoesVistaStore.getState().contasEscondidas).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "Mostrar" }));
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
});
