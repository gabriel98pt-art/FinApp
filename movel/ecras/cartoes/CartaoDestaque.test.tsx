import { fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import type { Parcela } from "@partilhado/types";
import type { LinhaCartao } from "@partilhado/utils/cartoes-e-parcelas/quadroCartoes";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { vibrarSelecao } from "../../componentes/vibrar";
import CartaoDestaque, { contarParcelasAtivasDoCartao } from "./CartaoDestaque";

jest.mock("../../componentes/vibrar", () => ({ vibrarSelecao: jest.fn() }));

const DEBITO: LinhaCartao = {
  id: "conta-1",
  nome: "Conta à ordem",
  tipo: "debit",
  fatura: null,
  faturaSeguinte: null,
  seguinteEmFormacao: false,
  estado: null,
  valor: 150000,
  listaNaSeguinte: false,
  estadoNaLista: null,
  diaFecho: null,
  diaVencimento: null,
  vencimentoDoMes: null,
  pagamentos: [],
  despesasMes: 2,
  receitasMes: 1,
  saldoAtual: 150000,
};

const CREDITO: LinhaCartao = {
  id: "cartao-1",
  nome: "Cartão principal",
  tipo: "credit",
  fatura: {
    cartao: "cartao-1",
    mes: "2026-12",
    devidoAutomatico: 42500,
    overrideManual: null,
    devido: 42500,
    pago: 0,
    restante: 42500,
  },
  faturaSeguinte: null,
  seguinteEmFormacao: true,
  estado: "A pagar",
  valor: 42500,
  listaNaSeguinte: false,
  estadoNaLista: "A pagar",
  diaFecho: 20,
  diaVencimento: 25,
  vencimentoDoMes: "2026-12-25",
  pagamentos: [],
  despesasMes: 4,
  receitasMes: 0,
  saldoAtual: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
});

describe("contarParcelasAtivasDoCartao", () => {
  it("conta apenas parcelas ainda em aberto do cartão indicado", () => {
    const parcelas: Parcela[] = [
      {
        id: "p1",
        descricao: "Telemóvel",
        total: 60000,
        numParcelas: 3,
        primeiroMes: "2026-10",
        categoria: "Compras",
        cartao: "cartao-1",
        pagoPorMes: { "2026-10": true, "2026-11": true },
      },
      {
        id: "p2",
        descricao: "Auriculares",
        total: 10000,
        numParcelas: 2,
        primeiroMes: "2026-10",
        categoria: "Compras",
        cartao: "cartao-1",
        pagoPorMes: { "2026-10": true, "2026-11": true },
      },
      {
        id: "p3",
        descricao: "Outro cartão",
        total: 20000,
        numParcelas: 2,
        primeiroMes: "2026-12",
        categoria: "Compras",
        cartao: "cartao-2",
        pagoPorMes: {},
      },
    ];
    expect(contarParcelasAtivasDoCartao(parcelas, "cartao-1", (id) => id)).toBe(1);
  });
});

describe("CartaoDestaque", () => {
  it("não renderiza nada sem contas nem cartões", async () => {
    const { toJSON } = await render(
      <CartaoDestaque
        linhas={[]}
        parcelasPorCartao={{}}
        moeda="EUR"
        discreto={false}
        aoAbrirDetalhe={jest.fn()}
        aoPagarFatura={jest.fn()}
      />,
    );
    expect(toJSON()).toBeNull();
  });

  it("destaca o cartão de crédito por omissão, troca para débito ao selecionar e aciona pagar/detalhes", async () => {
    const aoAbrirDetalhe = jest.fn();
    const aoPagarFatura = jest.fn();

    await render(
      <CartaoDestaque
        linhas={[DEBITO, CREDITO]}
        parcelasPorCartao={{ "cartao-1": 2 }}
        moeda="EUR"
        discreto={false}
        aoAbrirDetalhe={aoAbrirDetalhe}
        aoPagarFatura={aoPagarFatura}
      />,
    );

    expect(screen.getByText("Cartão principal · Crédito")).toBeTruthy();
    expect(
      screen.getByText("Fatura · fecha dia 20 · vence dia 25 · 2 parcelas ativas"),
    ).toBeTruthy();
    expect(screen.getByText("Saldo disponível")).toBeTruthy();
    expect(screen.getByText("Faturas a pagar")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Pagar fatura de Cartão principal" }));
    expect(aoPagarFatura).toHaveBeenCalledWith(CREDITO);

    await fireEvent.press(screen.getByRole("button", { name: "Ver detalhes de Cartão principal" }));
    expect(aoAbrirDetalhe).toHaveBeenCalledWith(CREDITO);

    await fireEvent.press(screen.getByRole("button", { name: "Selecionar Conta à ordem" }));
    expect(vibrarSelecao).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Conta à ordem · Conta")).toBeTruthy();
    expect(screen.getByText("Saldo disponível hoje")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Pagar fatura/ })).toBeNull();
  });

  it("Faturas a pagar não leva a próxima fatura, que vence no mês seguinte", async () => {
    const paga: LinhaCartao = {
      ...CREDITO,
      fatura: { ...CREDITO.fatura!, pago: 42500, restante: 0 },
      estado: "Pago",
      listaNaSeguinte: true,
      estadoNaLista: "A pagar",
      valor: 9900,
    };
    await render(
      <CartaoDestaque
        linhas={[DEBITO, paga]}
        parcelasPorCartao={{}}
        moeda="EUR"
        discreto={false}
        aoAbrirDetalhe={jest.fn()}
        aoPagarFatura={jest.fn()}
      />,
    );
    expect(screen.getByLabelText(/^Faturas a pagar: .*0,00/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Faturas a pagar: .*99,00/)).toBeNull();
  });

  it("respeita o modo discreto e omite a faixa Saldo vs. Faturas quando só há débito", async () => {
    const { rerender } = await render(
      <CartaoDestaque
        linhas={[DEBITO, CREDITO]}
        parcelasPorCartao={{}}
        moeda="EUR"
        discreto
        aoAbrirDetalhe={jest.fn()}
        aoPagarFatura={jest.fn()}
      />,
    );
    expect(screen.getAllByText(VALOR_DISCRETO).length).toBeGreaterThanOrEqual(3);

    await rerender(
      <CartaoDestaque
        linhas={[DEBITO]}
        parcelasPorCartao={{}}
        moeda="EUR"
        discreto={false}
        aoAbrirDetalhe={jest.fn()}
        aoPagarFatura={jest.fn()}
      />,
    );
    expect(screen.queryByText("Saldo disponível")).toBeNull();
    expect(screen.queryByText("Faturas a pagar")).toBeNull();
  });
});
