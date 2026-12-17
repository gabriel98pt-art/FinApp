import { fireEvent, render, screen } from "@testing-library/react-native";
import { duplicataDe, linhaDe } from "@partilhado/testes/casosImportacaoEscrita";
import type { ExistenteParaDedup } from "@partilhado/types";
import FolhaConfirmacaoImportacao, {
  PAGAMENTOS_NA_FOLHA_CURTA,
} from "./FolhaConfirmacaoImportacao";

// A folha de teste, com o `tamanho` registado para provar quando passa a `grande`.
const tamanhos: (string | undefined)[] = [];
jest.mock("../componentes/PainelFlutuante", () => ({
  __esModule: true,
  default: (props: { tamanho?: string }) => {
    tamanhos.push(props.tamanho);
    const Folha = jest.requireActual("./folhaDeTeste").default;
    return <Folha {...props} />;
  },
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
  const p = { aoFechar: jest.fn(), aoImportar: jest.fn(), aoEscolherDesmarcados: jest.fn() };
  await render(
    <FolhaConfirmacaoImportacao
      aberta
      linhas={linhas}
      existentesAApagar={[]}
      dominioComErro={false}
      enviando={false}
      erro={null}
      desmarcados="guardar"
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
    expect(screen.getByText("1 fica guardado para rever depois.")).toBeTruthy();
    expect(screen.queryByText(/de fora/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Importar 3" }));
    expect(p.aoImportar).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "Voltar à revisão" }));
    expect(p.aoFechar).toHaveBeenCalledTimes(1);
  });

  it("no singular e no plural", async () => {
    await montar({
      linhas: [linhas[0], { ...linhas[1], acao: "skip" }, { ...linhas[2], acao: "skip" }],
      desmarcados: "nao",
    });
    expect(screen.getByText("1 lançamento entra")).toBeTruthy();
    expect(screen.getByText("2 ficam de fora (não serão importados).")).toBeTruthy();
  });

  it("com Não registar, os desmarcados ficam de fora", async () => {
    await montar({ desmarcados: "nao" });
    expect(screen.getByText("1 fica de fora (não será importado).")).toBeTruthy();
    expect(screen.queryByText(/guardado/)).toBeNull();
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

  it("com muitos pagamentos a folha rola (`grande`) e o «Importar N» continua ao alcance", async () => {
    const pagamento = (i: number) => ({
      linhaId: i,
      cartao: "Visa",
      mes: "2026-07",
      valor: 1000,
      devido: 5000,
      porPagarDepois: 500 * i,
    });
    tamanhos.length = 0;
    await montar({ pagamentos: [1, 2].map(pagamento) });
    expect(PAGAMENTOS_NA_FOLHA_CURTA).toBe(2);
    expect(new Set(tamanhos)).toEqual(new Set(["conteudo"]));
    await screen.unmount();
    tamanhos.length = 0;
    const p = await montar({ pagamentos: [1, 2, 3, 4, 5].map(pagamento) });
    expect(new Set(tamanhos)).toEqual(new Set(["grande"]));
    expect(screen.getAllByLabelText(/^Visa, /)).toHaveLength(5);
    await fireEvent.press(screen.getByRole("button", { name: "Importar 3" }));
    expect(p.aoImportar).toHaveBeenCalledTimes(1);
  });

  it("com desmarcados que valem guardar: as duas opções, Guardar para rever escolhida", async () => {
    const p = await montar();
    expect(screen.getByRole("header", { name: "1 desmarcado" })).toBeTruthy();
    expect(
      screen.getByRole("tab", { name: "Guardar para rever" }).props.accessibilityState,
    ).toMatchObject({
      selected: true,
    });
    await fireEvent.press(screen.getByRole("tab", { name: "Não registar" }));
    expect(p.aoEscolherDesmarcados).toHaveBeenCalledWith("nao");
  });

  it("sem desmarcados (ou só prováveis duplicatas) o bloco não aparece", async () => {
    await montar({ linhas: [linhas[0], { ...linhas[2], acao: "skip" }] });
    expect(screen.queryByText(/desmarcado/)).toBeNull();
    expect(screen.queryByRole("tab", { name: "Não registar" })).toBeNull();
  });
});
