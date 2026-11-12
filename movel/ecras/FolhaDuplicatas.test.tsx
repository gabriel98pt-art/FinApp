import { fireEvent, render, screen } from "@testing-library/react-native";
import { contaDeImportacao, duplicataDe, linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import type { ExistenteParaDedup } from "@partilhado/types";
import FolhaDuplicatas from "./FolhaDuplicatas";

jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const conta = contaDeImportacao();
const EX_DESPESA: ExistenteParaDedup = {
  id: "dX1",
  data: "2026-07-02",
  valor: -2500,
  descricao: "Mercado Exemplo Alimentação",
  origem: "despesa",
};
const EX_LIGADA: ExistenteParaDedup = {
  ...EX_DESPESA,
  id: "dP1",
  descricao: "Prestação Sofá Casa",
};
const EX_FIXA: ExistenteParaDedup = {
  id: "fx1",
  data: "2026-07-05",
  valor: -3500,
  descricao: "Internet Exemplo Casa",
  origem: "despesaFixa",
  mes: "2026-07",
};
const suspeitas = [
  duplicataDe(EX_DESPESA, { id: 0, descricao: "MERCADO", valor: -2500 }),
  duplicataDe(EX_LIGADA, { id: 1, descricao: "SOFA", valor: -4000 }),
  duplicataDe(EX_FIXA, { id: 2, descricao: "INTERNET", valor: -3500 }),
];

async function montar(
  extra: {
    marcadas?: number[];
    discreto?: boolean;
    enviando?: boolean;
    suspeitas?: typeof suspeitas;
  } = {},
) {
  const p = {
    aoFechar: jest.fn(),
    aoFicarFechada: jest.fn(),
    aoMarcarParaApagar: jest.fn(),
    aoImportarMesmoAssim: jest.fn(),
  };
  await render(
    <FolhaDuplicatas
      aberta
      suspeitas={extra.suspeitas ?? suspeitas}
      marcadasParaApagar={new Set(extra.marcadas ?? [])}
      moeda="EUR"
      discreto={extra.discreto ?? false}
      despesas={conta.despesas}
      receitas={conta.receitas}
      enviando={extra.enviando ?? false}
      {...p}
    />,
  );
  return p;
}

describe("FolhaDuplicatas", () => {
  it("«Isto já parece existir»: cada duplicata com o porquê e os dois lados", async () => {
    await montar();
    expect(screen.getByRole("header", { name: "Isto já parece existir" })).toBeTruthy();
    expect(screen.getAllByText("mesmo valor, datas próximas")).toHaveLength(3);
    expect(screen.getAllByText("Novo no extrato")).toHaveLength(3);
    expect(screen.getAllByText("Já registado")).toHaveLength(3);
    expect(screen.getByText("Mercado Exemplo Alimentação")).toBeTruthy();
  });

  it("«Importar mesmo assim» é o primário e só avisa o ecrã (que fecha esta folha primeiro)", async () => {
    const p = await montar();
    await fireEvent.press(screen.getByRole("button", { name: "Importar mesmo assim" }));
    expect(p.aoImportarMesmoAssim).toHaveBeenCalledTimes(1);
    expect(p.aoMarcarParaApagar).not.toHaveBeenCalled();
  });

  it("apagar o existente: confirma dentro da própria folha; cancelar não marca nada", async () => {
    const p = await montar();
    await fireEvent.press(screen.getAllByRole("button", { name: "Apagar o existente…" })[0]);
    expect(
      screen.getByText(
        "Isto apaga o lançamento que já está registado. Não dá para desfazer só por aqui.",
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Cancelar" }));
    expect(p.aoMarcarParaApagar).not.toHaveBeenCalled();
    await fireEvent.press(screen.getAllByRole("button", { name: "Apagar o existente…" })[0]);
    await fireEvent.press(screen.getByRole("button", { name: "Sim, apagar o existente" }));
    expect(p.aoMarcarParaApagar).toHaveBeenCalledWith(0, true);
  });

  it("um registo ligado a uma parcela, fatura ou fixa pede a confirmação mais forte", async () => {
    const p = await montar();
    await fireEvent.press(screen.getAllByRole("button", { name: "Apagar o existente…" })[1]);
    expect(
      screen.getByText(
        "Este registo está ligado a uma parcela, fatura ou despesa fixa. Apagá-lo pode deixar essa parcela, fatura ou despesa marcada como paga. Apagar mesmo assim?",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Sim, apagar o existente" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Apagar mesmo assim" }));
    expect(p.aoMarcarParaApagar).toHaveBeenCalledWith(1, true);
  });

  it("uma despesa fixa desmarca o mês: outro texto e outro botão", async () => {
    const p = await montar();
    await fireEvent.press(screen.getByRole("button", { name: "Desmarcar o mês pago…" }));
    expect(
      screen.getByText(
        "Isto desmarca como pago o mês da despesa fixa que já está registado. A despesa fixa fica por pagar ao lado da despesa nova e pode contar duas vezes no planeamento. Não dá para desfazer só por aqui.",
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Sim, desmarcar o mês" }));
    expect(p.aoMarcarParaApagar).toHaveBeenCalledWith(2, true);
  });

  it("o lançamento de uma despesa fixa paga (origem fixa) tem o seu próprio aviso", async () => {
    // dF7 é o espelho da fixa fx1 em julho: apagá-lo deixa a fixa «paga» sem lançamento.
    const espelho: ExistenteParaDedup = { ...EX_DESPESA, id: "dF7", descricao: "Internet Exemplo" };
    const p = await montar({
      suspeitas: [duplicataDe(espelho, { id: 5, descricao: "INTERNET", valor: -3500 })],
    });
    await fireEvent.press(screen.getByRole("button", { name: "Apagar o existente…" }));
    expect(
      screen.getByText(
        "Este registo é o lançamento de uma despesa fixa paga. Apagá-lo deixa a despesa fixa marcada como paga, sem lançamento. Apagar mesmo assim?",
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Apagar mesmo assim" }));
    expect(p.aoMarcarParaApagar).toHaveBeenCalledWith(5, true);
  });

  it("já marcado: diz o que vai acontecer e dá para manter o existente", async () => {
    const p = await montar({ marcadas: [0, 2] });
    expect(screen.getByText("O lançamento já registado vai ser apagado.")).toBeTruthy();
    expect(screen.getByText("O mês desta despesa fixa vai voltar a ficar por pagar.")).toBeTruthy();
    await fireEvent.press(screen.getAllByRole("button", { name: "Manter o existente" })[0]);
    expect(p.aoMarcarParaApagar).toHaveBeenCalledWith(0, false);
  });

  it("modo discreto e a enviar", async () => {
    await montar({ discreto: true, enviando: true });
    expect(screen.queryByText(/25,00/)).toBeNull();
    expect(screen.getAllByText(/••••/).length).toBeGreaterThan(0);
    expect(
      screen.getByRole("button", { name: "Importar mesmo assim" }).props.accessibilityState
        .disabled,
    ).toBe(true);
  });

  it("uma linha sem correspondência não desenha nada", async () => {
    await render(
      <FolhaDuplicatas
        aberta
        suspeitas={[linhaDe({ id: 5, descricao: "X", valor: -1 })]}
        marcadasParaApagar={new Set()}
        moeda="EUR"
        discreto={false}
        despesas={[]}
        receitas={[]}
        enviando={false}
        aoFechar={jest.fn()}
        aoFicarFechada={jest.fn()}
        aoMarcarParaApagar={jest.fn()}
        aoImportarMesmoAssim={jest.fn()}
      />,
    );
    expect(screen.queryByText("Novo no extrato")).toBeNull();
  });
});
