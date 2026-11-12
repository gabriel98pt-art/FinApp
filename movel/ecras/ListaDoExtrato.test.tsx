import { fireEvent, render, screen } from "@testing-library/react-native";
import { statusDaLinha } from "@partilhado/pages/importar/agrupamento";
import { duplicataDe, linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import ListaDoExtrato from "./ListaDoExtrato";

const EX = {
  id: "dX1",
  data: "2026-07-02",
  valor: -2500,
  descricao: "Mercado",
  origem: "despesa" as const,
};
const linhas = [
  linhaDe({ id: 0, descricao: "Sem conta", valor: -100 }),
  duplicataDe(EX, {
    id: 1,
    descricao: "Parecida",
    valor: -2500,
    contaEscolhida: "Conta D",
    categoriaEscolhida: "Lazer",
  }),
  linhaDe({
    id: 2,
    descricao: "Pronta",
    valor: -300,
    contaEscolhida: "Conta D",
    categoriaEscolhida: "Lazer",
  }),
];
const props = {
  linhas,
  filtro: "todas" as const,
  statusDe: (l: (typeof linhas)[number]) => statusDaLinha(l, true),
  moeda: "EUR" as const,
  temContas: true,
  discreto: false,
  somenteLeitura: false,
  aoMarcar: jest.fn(),
  aoAbrir: jest.fn(),
};

describe("ListaDoExtrato", () => {
  it("Atenção começa aberto; Duplicatas e Prontos, fechados", async () => {
    await render(<ListaDoExtrato {...props} />);
    expect(screen.getByLabelText(/^Sem conta,/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Parecida,/)).toBeNull();
    expect(screen.queryByLabelText(/^Pronta,/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Duplicatas, 1 linha" }).props.accessibilityState.expanded,
    ).toBe(false);
    await fireEvent.press(screen.getByRole("button", { name: "Duplicatas, 1 linha" }));
    expect(screen.getByLabelText(/^Parecida,/)).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Atenção, 1 linha" }));
    expect(screen.queryByLabelText(/^Sem conta,/)).toBeNull();
  });

  it("um filtro abre o grupo que mostra e esconde os outros; sem linhas diz-o", async () => {
    const { rerender } = await render(<ListaDoExtrato {...props} filtro="novo" />);
    expect(screen.getByLabelText(/^Pronta,/)).toBeTruthy();
    expect(screen.queryByLabelText(/^Sem conta,/)).toBeNull();
    await rerender(<ListaDoExtrato {...props} filtro="pronto" />);
    expect(screen.getByText("Nenhuma linha neste filtro.")).toBeTruthy();
  });

  it("15 de cada vez em cada grupo, com «Ver mais»", async () => {
    const muitas = Array.from({ length: 40 }, (_, i) =>
      linhaDe({ id: i, descricao: `L${i}`, valor: -100 }),
    );
    await render(
      <ListaDoExtrato {...props} linhas={muitas} statusDe={(l) => statusDaLinha(l, true)} />,
    );
    expect(screen.getAllByLabelText(/^L\d+,/)).toHaveLength(15);
    await fireEvent.press(screen.getByRole("button", { name: /^Ver mais, mais 15 linhas/ }));
    expect(screen.getAllByLabelText(/^L\d+,/)).toHaveLength(30);
    await fireEvent.press(screen.getByRole("button", { name: /^Ver mais, mais 10 linhas/ }));
    expect(screen.getAllByLabelText(/^L\d+,/)).toHaveLength(40);
    expect(screen.queryByRole("button", { name: /^Ver mais/ })).toBeNull();
  });

  it("o grupo de cada linha vem de `statusDe` (pode estar congelado)", async () => {
    await render(<ListaDoExtrato {...props} statusDe={() => "atencao"} />);
    expect(screen.getByRole("button", { name: "Atenção, 3 linhas" })).toBeTruthy();
    expect(screen.getByLabelText(/^Pronta,/)).toBeTruthy();
  });

  it("passa a caixa e o toque às linhas", async () => {
    const aoMarcar = jest.fn();
    const aoAbrir = jest.fn();
    await render(<ListaDoExtrato {...props} aoMarcar={aoMarcar} aoAbrir={aoAbrir} />);
    await fireEvent.press(screen.getByRole("checkbox", { name: "Importar Sem conta" }));
    expect(aoMarcar).toHaveBeenCalledWith(0, false);
    await fireEvent.press(screen.getByLabelText(/^Sem conta,/));
    expect(aoAbrir).toHaveBeenCalledWith(0);
  });
});
