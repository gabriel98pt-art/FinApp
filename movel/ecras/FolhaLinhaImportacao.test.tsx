import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  LINHA_PAGAMENTO_FATURA,
  cfgImportacao,
  duplicataDe,
  linhaDe,
} from "@partilhado/testes/casosImportacaoEscrita";
import type { LinhaAnalisada } from "@partilhado/types";
import FolhaLinhaImportacao from "./FolhaLinhaImportacao";
import { opcoesImportacao } from "./opcoesImportacao";

jest.mock("../componentes/BottomSheet", () => ({
  __esModule: true,
  default: jest.requireActual("./folhaDeTeste").default,
}));

const cfg = cfgImportacao();
const opcoes = opcoesImportacao(cfg);

async function montar(linha: LinhaAnalisada | undefined, extra: { discreto?: boolean } = {}) {
  const aoMudar = jest.fn();
  const aoFechar = jest.fn();
  await render(
    <FolhaLinhaImportacao
      aberta
      linha={linha}
      cfg={cfg}
      cargasVeiculo={[]}
      opcoes={opcoes}
      discreto={extra.discreto ?? false}
      aoMudar={aoMudar}
      aoFechar={aoFechar}
    />,
  );
  return { aoMudar, aoFechar };
}

const despesa = linhaDe({ id: 4, descricao: "COMPRA 1234 PT", valor: -990 });

describe("FolhaLinhaImportacao", () => {
  it("«Editar linha»: descrição, tipo, conta e categoria, e cada mudança aplica-se logo", async () => {
    const { aoMudar } = await montar(despesa);
    expect(screen.getByRole("header", { name: "Editar linha" })).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Descrição"), "Supermercado");
    expect(aoMudar).toHaveBeenLastCalledWith(4, { descricao: "Supermercado" });
    await fireEvent.press(
      screen.getByRole("button", { name: "Conta ou cartão, Escolher conta ou cartão" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Conta D" }));
    expect(aoMudar).toHaveBeenLastCalledWith(4, { contaEscolhida: "Conta D" });
    await fireEvent.press(screen.getByRole("button", { name: "Categoria, Sem categoria" }));
    await fireEvent.press(screen.getByRole("button", { name: "Lazer" }));
    expect(aoMudar).toHaveBeenLastCalledWith(4, { categoriaEscolhida: "Lazer" });
  });

  it("o tipo oferece os possíveis; trocar de lado limpa a categoria da outra lista", async () => {
    const { aoMudar } = await montar({ ...despesa, categoriaEscolhida: "Lazer" });
    await fireEvent.press(screen.getByRole("button", { name: "Tipo, Despesa" }));
    for (const t of [
      "Despesa",
      "Receita",
      "Recarga elétrica",
      "Transferência interna",
      "Fatura paga",
    ]) {
      expect(screen.getByRole("button", { name: t })).toBeTruthy();
    }
    await fireEvent.press(screen.getByRole("button", { name: "Receita" }));
    expect(aoMudar).toHaveBeenLastCalledWith(4, {
      destino: "lancamento",
      tipoEscolhido: "receita",
      categoriaEscolhida: "",
    });
  });

  it("uma receita pede «Fonte» e uma entrada só oferece lançamento e transferência", async () => {
    await montar(linhaDe({ id: 5, descricao: "Prémio", valor: 5000, categoriaEscolhida: "Extra" }));
    expect(screen.getByText("Fonte")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Fonte, Extra" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Tipo, Receita" }));
    expect(screen.queryByRole("button", { name: "Recarga elétrica" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Fatura paga" })).toBeNull();
    expect(screen.getByRole("button", { name: "Transferência interna" })).toBeTruthy();
  });

  it("recarga: local e kWh; o kWh digita-se", async () => {
    const { aoMudar } = await montar(
      linhaDe({ id: 6, descricao: "Posto", valor: -1800, destino: "carga" }),
    );
    await fireEvent.press(screen.getByRole("button", { name: "Local, Escolher local" }));
    await fireEvent.press(screen.getByRole("button", { name: "Ionity A1" }));
    expect(aoMudar).toHaveBeenLastCalledWith(6, {
      localCarga: "Ionity A1",
      kwhCarga: expect.any(String),
    });
    await fireEvent.changeText(screen.getByLabelText("Energia (kWh)"), "36,5");
    expect(aoMudar).toHaveBeenLastCalledWith(6, { kwhCarga: "36,5" });
    // Sem local a linha trava, e o aviso diz o quê.
    expect(screen.getByText("Escolha o local desta recarga.")).toBeTruthy();
  });

  it("transferência: de onde veio e conta que recebeu, com o aviso de contas iguais", async () => {
    await montar(
      linhaDe({
        id: 7,
        descricao: "Reforço",
        valor: -1000,
        destino: "transferencia_cartao",
        contaOrigem: "Conta D",
        contaDestino: "Conta D",
      }),
    );
    expect(screen.getByRole("button", { name: "De onde veio, Conta D" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Conta que recebeu, Conta D" })).toBeTruthy();
    expect(screen.getByText("A conta que recebeu tem de ser diferente da de origem.")).toBeTruthy();
  });

  it("pagamento de fatura: a frase que trava e os campos da fatura continuam à vista", async () => {
    const { aoMudar } = await montar(LINHA_PAGAMENTO_FATURA);
    expect(
      screen.getByText(
        "Pagamentos de fatura ainda não se importam na app: desmarque a linha e registe o pagamento em Cartões.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Cartão da fatura, Visa A" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Mês da fatura, julho 2026" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Conta que pagou, Conta D" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Mês da fatura, julho 2026" }));
    expect(
      screen.getAllByRole("button", { name: /^(maio|junho|julho|agosto) 2026$/ }).length,
    ).toBeGreaterThanOrEqual(4);
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it("uma linha de fora não traz pendências", async () => {
    await montar({ ...LINHA_PAGAMENTO_FATURA, acao: "skip" });
    expect(screen.queryByText(/ainda não se importam/)).toBeNull();
  });

  it("duplicata: o que vem no extrato ao lado do que já está registado, e o porquê", async () => {
    await montar(
      duplicataDe(
        {
          id: "dX1",
          data: "2026-07-02",
          valor: -2500,
          descricao: "Mercado Exemplo Alimentação",
          origem: "despesa",
        },
        {
          id: 8,
          descricao: "MERCADO",
          valor: -2500,
          data: "2026-07-02",
          contaEscolhida: "Conta D",
        },
      ),
    );
    expect(screen.getByText("mesmo valor, datas próximas")).toBeTruthy();
    expect(screen.getByText("Novo no extrato")).toBeTruthy();
    expect(screen.getByText("Já registado")).toBeTruthy();
    expect(screen.getByText("Mercado Exemplo Alimentação")).toBeTruthy();
    expect(screen.getAllByText(/02\/07 · .*25,00/)).toHaveLength(2);
  });

  it("a outra ponta de uma transferência: «Ver detalhes» e «Ocultar detalhes»", async () => {
    await montar({
      ...linhaDe({
        id: 9,
        descricao: "Entrada",
        valor: 10000,
        destino: "transferencia_cartao",
        contaOrigem: "Visa A",
        contaDestino: "Conta D",
      }),
      outraPonta: {
        status: "possible",
        confianca: "low",
        score: 0.6,
        motivos: ["mesmo valor"],
        correspondencia: {
          id: "x",
          data: "2026-07-10",
          valor: -10000,
          descricao: "Reforço",
          origem: "transferencia",
        },
      },
    });
    expect(
      screen.getByText(/O outro lado desta transferência já pode estar registado como "Reforço"/),
    ).toBeTruthy();
    expect(screen.queryByText("Onde está: Transferências")).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Ver detalhes" }));
    expect(screen.getByText("Data: 10/07/2026")).toBeTruthy();
    expect(screen.getByText("Onde está: Transferências")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Ocultar detalhes" }));
    expect(screen.queryByText("Onde está: Transferências")).toBeNull();
  });

  it("modo discreto: os valores viram ••••, também numa carga já registada", async () => {
    await montar(
      duplicataDe(
        { id: "c1", data: "2026-07-02", valor: -1800, descricao: "Ionity A1", origem: "carga" },
        { id: 10, descricao: "POSTO", valor: -1800, data: "2026-07-02" },
      ),
      { discreto: true },
    );
    expect(screen.queryByText(/18,00/)).toBeNull();
    expect(screen.getByText("Carga elétrica em Ionity A1")).toBeTruthy();
    expect(screen.getAllByText("••••").length).toBeGreaterThan(0);
  });

  it("sem linha não desenha campos", async () => {
    await montar(undefined);
    expect(screen.queryByLabelText("Descrição")).toBeNull();
  });
});
