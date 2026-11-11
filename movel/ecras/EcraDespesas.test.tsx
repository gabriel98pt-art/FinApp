import { fireEvent, render, screen } from "@testing-library/react-native";
import { useDespesasFixasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { carregarContaExemplo, fixarRelogio } from "./dadosDeTeste";
import EcraDespesas from "./EcraDespesas";

beforeAll(fixarRelogio);
afterAll(() => jest.useRealTimers());
beforeEach(() => carregarContaExemplo());

describe("EcraDespesas", () => {
  it("abre em Correntes com o quadro de resumo e o rodapé", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByRole("header", { name: "Despesas" })).toBeTruthy();
    expect(screen.getByRole("tab", { selected: true })).toHaveProp(
      "accessibilityLabel",
      "Correntes",
    );
    expect(screen.getByText("inclui fixas, parcelas e veículo")).toBeTruthy();
    expect(screen.getByText("Soma das despesas do dia a dia · julho 2026")).toBeTruthy();
  });

  it("o pagamento da fatura aparece na lista mas não conta nos totais", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByLabelText(/^Pagamento da fatura, /)).toBeTruthy();
    // 280 + 95 + 120 + 80 = 575: sem os 150 do pagamento.
    expect(screen.getByText("€ 575,00")).toBeTruthy();
  });

  it("a categoria que passou o teto fica marcada no quadro", async () => {
    await render(<EcraDespesas />);
    expect(screen.getByText("Alimentação — estourou o teto")).toBeTruthy();
  });

  it("a lista de correntes é só de leitura", async () => {
    await render(<EcraDespesas />);
    expect(screen.queryByLabelText("Registar")).toBeNull();
    fireEvent.press(screen.getByLabelText(/^Mercado, /));
    expect(screen.queryByText("Apagar")).toBeNull();
  });

  it("a aba Fixas mostra cada fixa com o estado pago ou a pagar, sem botão para o mudar", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Fixas"));
    expect(screen.getByRole("header", { name: "Despesas fixas" })).toBeTruthy();
    expect(screen.getByLabelText(/^Renda, .*pago$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Ginásio, .*a pagar$/)).toBeTruthy();
    expect(screen.getByText("✓ Pago")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Ginásio/ })).toBeNull();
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

  it("«Semana» só muda o primeiro número e o rodapé", async () => {
    await render(<EcraDespesas />);
    await fireEvent.press(screen.getByLabelText("Semana"));
    // Semana de 13 a 19: só o jantar de dia 14.
    expect(screen.getByText("Total da semana")).toBeTruthy();
    expect(screen.getByLabelText("€ 80,00")).toBeTruthy();
    expect(screen.getByText("Soma das despesas do dia a dia · 13/07 – 19/07")).toBeTruthy();
    expect(screen.getByLabelText(/^Maior categoria: /)).toBeTruthy();
  });
});
