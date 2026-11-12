import { fireEvent, render, screen } from "@testing-library/react-native";
import { duplicataDe, linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import type { ExistenteParaDedup } from "@partilhado/types";
import FolhaConfirmacaoImportacao from "./FolhaConfirmacaoImportacao";

jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const EX: ExistenteParaDedup = {
  id: "dX1",
  data: "2026-07-02",
  valor: -1,
  descricao: "x",
  origem: "despesa",
};
const linhas = [
  { ...linhaDe({ id: 0, descricao: "A", valor: -1 }), decisao: "auto_classificada" as const },
  linhaDe({ id: 1, descricao: "B", valor: -1 }),
  duplicataDe(EX, { id: 2, descricao: "C", valor: -1 }),
  { ...linhaDe({ id: 3, descricao: "D", valor: -1 }), acao: "skip" as const },
];

async function montar(extra: Partial<Parameters<typeof FolhaConfirmacaoImportacao>[0]> = {}) {
  const p = { aoFechar: jest.fn(), aoImportar: jest.fn() };
  await render(
    <FolhaConfirmacaoImportacao
      aberta
      linhas={linhas}
      existentesAApagar={[]}
      dominioComErro={false}
      enviando={false}
      erro={null}
      {...p}
      {...extra}
    />,
  );
  return p;
}

describe("FolhaConfirmacaoImportacao", () => {
  it("«Rever antes de importar»: quantos entram por decisão e quantos ficam de fora", async () => {
    const p = await montar();
    expect(screen.getByRole("header", { name: "Rever antes de importar" })).toBeTruthy();
    expect(screen.getByText("3 lançamentos entram")).toBeTruthy();
    expect(screen.getByLabelText("Auto-classificada: 1")).toBeTruthy();
    expect(screen.getByLabelText("Nova: 1")).toBeTruthy();
    expect(screen.getByLabelText("Provável duplicata: 1")).toBeTruthy();
    expect(screen.queryByLabelText(/^Revisão:/)).toBeNull();
    expect(screen.getByText("1 fica de fora (não será importado).")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Importar 3" }));
    expect(p.aoImportar).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "Voltar à revisão" }));
    expect(p.aoFechar).toHaveBeenCalledTimes(1);
  });

  it("no singular e no plural", async () => {
    await montar({
      linhas: [linhas[0], { ...linhas[1], acao: "skip" }, { ...linhas[2], acao: "skip" }],
    });
    expect(screen.getByText("1 lançamento entra")).toBeTruthy();
    expect(screen.getByText("2 ficam de fora (não serão importados).")).toBeTruthy();
  });

  it("os existentes a apagar contam uma vez cada (uma transferência vale pelos dois sinais)", async () => {
    await montar({ existentesAApagar: [EX, { ...EX, valor: 1 }] });
    expect(screen.getByText("1 lançamento existente será apagado.")).toBeTruthy();
  });

  it("vários, e as fixas voltam a ficar a pagar", async () => {
    const fixa: ExistenteParaDedup = { ...EX, id: "fx1", origem: "despesaFixa", mes: "2026-07" };
    await montar({ existentesAApagar: [EX, fixa] });
    expect(
      screen.getByText(
        "2 lançamentos existentes serão apagados. Nas despesas fixas, o mês volta a ficar a pagar.",
      ),
    ).toBeTruthy();
  });

  it("um domínio com erro e a última falha avisam antes do botão", async () => {
    await montar({ dominioComErro: true, erro: "O servidor recusou este registo." });
    expect(
      screen.getByText(
        "Alguns dados da conta não carregaram. As duplicatas podem estar incompletas.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("O servidor recusou este registo.")).toBeTruthy();
  });

  it("a enviar: «Aguarde…» e «Voltar» desligado", async () => {
    await montar({ enviando: true });
    expect(screen.getByRole("button", { name: "Aguarde…" }).props.accessibilityState.disabled).toBe(
      true,
    );
    expect(
      screen.getByRole("button", { name: "Voltar à revisão" }).props.accessibilityState.disabled,
    ).toBe(true);
  });
});
