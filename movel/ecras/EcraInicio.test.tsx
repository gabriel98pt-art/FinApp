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
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraInicio from "./EcraInicio";

jest.mock("../navegacao/irPara", () => ({ irPara: jest.fn() }));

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
    expect(screen.getByText("A pagar este mês")).toBeTruthy();
    expect(screen.getByText("Categorias")).toBeTruthy();
    expect(screen.getByText("Últimos movimentos")).toBeTruthy();
    expect(screen.getByLabelText(/categorias perto ou acima do limite/)).toBeTruthy();
  });

  it("o título da página fica só para o leitor de ecrã", async () => {
    await render(<EcraInicio />);
    expect(screen.getByRole("header", { name: "Início" })).toBeTruthy();
  });

  it("os totais do resultado e o aviso levam aos ecrãs certos", async () => {
    await render(<EcraInicio />);
    await fireEvent.press(screen.getByLabelText(/^Receitas: /));
    expect(irPara).toHaveBeenCalledWith("receitas");
    await fireEvent.press(screen.getByLabelText(/^Despesas: /));
    expect(irPara).toHaveBeenCalledWith("despesas");
    await fireEvent.press(screen.getByLabelText(/categorias perto ou acima do limite/));
    expect(irPara).toHaveBeenCalledWith("planeamento");
    const verTodos = screen.getAllByText("Ver todos");
    await fireEvent.press(verTodos[0]);
    expect(irPara).toHaveBeenCalledWith("planeamento");
    await fireEvent.press(verTodos[1]);
    expect(irPara).toHaveBeenCalledWith("cartoes");
  });

  it("segue o mês do seletor", async () => {
    await render(<EcraInicio />);
    expect(screen.getByLabelText("€ 1.220,00")).toBeTruthy();
    await act(async () => useMesVisivelStore.setState({ mes: "2026-06" }));
    expect(screen.queryByLabelText("€ 1.220,00")).toBeNull();
    expect(screen.getByLabelText(`Receitas: € 2.300,00`)).toBeTruthy();
  });

  it("sem movimento nenhum diz que ainda não há nada neste mês", async () => {
    esvaziarTudo();
    await render(<EcraInicio />);
    expect(screen.getByText("Ainda não registou nada neste mês.")).toBeTruthy();
  });

  it("se um domínio não sincronizou avisa em vez de dizer que não há nada", async () => {
    esvaziarTudo();
    useReceitasStore.setState({ erro: true });
    await render(<EcraInicio />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    expect(screen.queryByText("Ainda não registou nada neste mês.")).toBeNull();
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
});
