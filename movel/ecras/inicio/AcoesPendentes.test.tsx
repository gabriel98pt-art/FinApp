import { fireEvent, render, screen } from "@testing-library/react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import type { Agendada } from "../../agendadas/agendadas";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { vibrarSucesso } from "../../componentes/vibrar";
import AcoesPendentes, { QUANTAS_PENDENTES } from "./AcoesPendentes";

jest.mock("../../componentes/vibrar", () => ({ vibrarSucesso: jest.fn() }));

const hoje = "2026-07-15";

const ITENS: Agendada[] = [
  {
    id: "ag-1",
    tipo: "despesa",
    descricao: "Ginásio",
    valor: 3990,
    data: hoje,
    etiqueta: "Saúde",
    conta: "Conta à ordem",
    criadoEm: 1,
  },
  {
    id: "ag-2",
    tipo: "receita",
    descricao: "Freelance",
    valor: 15000,
    data: "2026-07-14",
    etiqueta: "Extra",
    conta: "Conta à ordem",
    criadoEm: 2,
  },
];

beforeEach(() => {
  jest.clearAllMocks();
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
});

describe("AcoesPendentes", () => {
  it("não renderiza nada quando não há agendamentos pendentes", async () => {
    const { toJSON } = await render(
      <AcoesPendentes
        itens={[]}
        moeda="EUR"
        hoje={hoje}
        discreto={false}
        aoConfirmar={jest.fn()}
        aoDescartar={jest.fn()}
        aoEditar={jest.fn()}
      />,
    );
    expect(toJSON()).toBeNull();
  });

  it("mostra despesa de hoje, receita atrasada com + e respeita o modo discreto", async () => {
    const { rerender } = await render(
      <AcoesPendentes
        itens={ITENS}
        moeda="EUR"
        hoje={hoje}
        discreto={false}
        aoConfirmar={jest.fn()}
        aoDescartar={jest.fn()}
        aoEditar={jest.fn()}
      />,
    );
    expect(screen.getByText("Por confirmar")).toBeTruthy();
    expect(screen.getByText("2 agendamentos à espera")).toBeTruthy();
    expect(screen.getByText("Ginásio")).toBeTruthy();
    expect(screen.getByText("Saúde · hoje")).toBeTruthy();
    expect(screen.getByText("€ 39,90")).toBeTruthy();
    expect(screen.getByText("Freelance")).toBeTruthy();
    expect(screen.getByText("Extra · há 1 dia")).toBeTruthy();
    expect(screen.getByText("+€ 150,00")).toBeTruthy();

    await rerender(
      <AcoesPendentes
        itens={ITENS}
        moeda="EUR"
        hoje={hoje}
        discreto
        aoConfirmar={jest.fn()}
        aoDescartar={jest.fn()}
        aoEditar={jest.fn()}
      />,
    );
    expect(screen.getAllByText(VALOR_DISCRETO)).toHaveLength(2);
  });

  it("tocar em Confirmar, Não aconteceu ou na linha aciona o respetivo callback", async () => {
    const aoConfirmar = jest.fn().mockResolvedValue(undefined);
    const aoDescartar = jest.fn().mockResolvedValue(undefined);
    const aoEditar = jest.fn();

    await render(
      <AcoesPendentes
        itens={ITENS}
        moeda="EUR"
        hoje={hoje}
        discreto={false}
        aoConfirmar={aoConfirmar}
        aoDescartar={aoDescartar}
        aoEditar={aoEditar}
      />,
    );

    await fireEvent.press(screen.getByRole("button", { name: "Confirmar Ginásio" }));
    expect(vibrarSucesso).toHaveBeenCalledTimes(1);
    expect(aoConfirmar).toHaveBeenCalledWith(ITENS[0]);

    await fireEvent.press(screen.getByRole("button", { name: "Não aconteceu Freelance" }));
    expect(aoDescartar).toHaveBeenCalledWith(ITENS[1]);

    await fireEvent.press(screen.getByRole("button", { name: /Ginásio, Saúde · hoje/ }));
    expect(aoEditar).toHaveBeenCalledWith(ITENS[0]);
  });

  it("limita a exibição a QUANTAS_PENDENTES mantendo a contagem total no resumo", async () => {
    const muitos: Agendada[] = Array.from({ length: QUANTAS_PENDENTES + 2 }, (_, idx) => ({
      ...ITENS[0],
      id: `ag-${idx}`,
      descricao: `Conta ${idx + 1}`,
    }));
    await render(
      <AcoesPendentes
        itens={muitos}
        moeda="EUR"
        hoje={hoje}
        discreto={false}
        aoConfirmar={jest.fn()}
        aoDescartar={jest.fn()}
        aoEditar={jest.fn()}
      />,
    );
    expect(screen.getByText(`${QUANTAS_PENDENTES + 2} agendamentos à espera`)).toBeTruthy();
    expect(screen.getByText(`Conta ${QUANTAS_PENDENTES}`)).toBeTruthy();
    expect(screen.queryByText(`Conta ${QUANTAS_PENDENTES + 1}`)).toBeNull();
  });
});
