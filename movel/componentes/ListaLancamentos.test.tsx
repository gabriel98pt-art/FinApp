import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { Receipt } from "lucide-react-native";
import { definirEscalaDeLetra, ESCALA_GRANDE, ESCALA_NORMAL } from "./escalaDeLetraDeTeste";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import ListaLancamentos, {
  ITENS_POR_PAGINA,
  itensVisiveis,
  type ItemLista,
} from "./ListaLancamentos";

const item = (n: number, extra: Partial<ItemLista> = {}): ItemLista => ({
  id: `i${n}`,
  descricao: `Compra ${n}`,
  valor: 1000 * n,
  data: "2026-07-10",
  etiqueta: "Alimentação",
  ...extra,
});

function montar(props: Partial<React.ComponentProps<typeof ListaLancamentos>> = {}) {
  const fn = { aoAdicionar: jest.fn(), aoEditar: jest.fn(), aoExcluir: jest.fn() };
  const ecra = render(
    <ListaLancamentos
      itens={[item(1), item(2)]}
      carregado
      tom="vermelho"
      vazio="Nenhuma despesa"
      vazioIcone={Receipt}
      moeda="EUR"
      {...fn}
      {...props}
    />,
  );
  return { ...fn, ecra };
}

describe("itensVisiveis", () => {
  it("mostra 15 por «página» e mais 15 por cada pedido", () => {
    const todos = Array.from({ length: 40 }, (_, i) => i);
    expect(itensVisiveis(todos, 1)).toHaveLength(ITENS_POR_PAGINA);
    expect(itensVisiveis(todos, 2)).toHaveLength(30);
    expect(itensVisiveis(todos, 3)).toHaveLength(40);
    expect(itensVisiveis([], 1)).toEqual([]);
  });
});

describe("ListaLancamentos", () => {
  it("mostra descrição, data e etiqueta e o valor em cêntimos formatado", async () => {
    await montar().ecra;
    expect(screen.getByText("Compra 1")).toBeTruthy();
    expect(screen.getAllByText("10/07 · Alimentação")).toHaveLength(2);
    expect(screen.getAllByText("€ 10,00").length).toBeGreaterThan(0);
  });

  it("a etiqueta igual à descrição não se repete na segunda linha", async () => {
    await montar({ itens: [item(1, { descricao: "Salário", etiqueta: "Salário" })] }).ecra;
    expect(screen.getAllByText("Salário")).toHaveLength(1);
    expect(screen.getByText("10/07")).toBeTruthy();
  });

  it("o rodapé soma TODOS os itens, não só os visíveis", async () => {
    const itens = Array.from({ length: 20 }, (_, i) => item(i + 1, { valor: 100 }));
    await montar({ itens, rotuloTotal: "Total julho 2026" }).ecra;
    expect(screen.getByText("Total julho 2026")).toBeTruthy();
    expect(screen.getByText("€ 20,00")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Compra/ })).toHaveLength(15);
  });

  it("Ver mais mostra mais 15 e desaparece quando já se vê tudo", async () => {
    const itens = Array.from({ length: 20 }, (_, i) => item(i + 1));
    await montar({ itens }).ecra;
    await fireEvent.press(screen.getByRole("button", { name: "Ver mais" }));
    expect(screen.getAllByRole("button", { name: /Compra/ })).toHaveLength(20);
    expect(screen.queryByRole("button", { name: "Ver mais" })).toBeNull();
  });

  it("total fornecido substitui a soma das linhas", async () => {
    await montar({ total: 5000 }).ecra;
    expect(screen.getByText("€ 50,00")).toBeTruthy();
  });

  it("um valor negativo é dinheiro que voltou: verde, com + e sem menos duplicado", async () => {
    await montar({ itens: [item(1, { valor: -7500, descricao: "Reembolso" })] }).ecra;
    const linha = within(screen.getByRole("button", { name: /Reembolso/ }));
    expect(linha.getByText("+€ 75,00")).toBeTruthy();
    expect(linha.queryByText(/−|-/)).toBeNull();
  });

  it("numa lista de receitas o valor leva + e o rodapé fica verde", async () => {
    await montar({ tom: "verde", itens: [item(1)] }).ecra;
    expect(screen.getAllByText("+€ 10,00").length).toBeGreaterThan(0);
  });

  it("tocar numa linha abre o menu e Apagar pede o id depois de a folha fechar", async () => {
    const { aoExcluir, ecra } = montar();
    await ecra;
    await fireEvent.press(screen.getByRole("button", { name: /Compra 2/ }));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    // A folha só fecha de vez quando o sistema o diz; até lá a ação espera.
    expect(aoExcluir).not.toHaveBeenCalled();
  });

  it("o título e o «+» só existem com título; o «+» regista", async () => {
    const { aoAdicionar, ecra } = montar({ titulo: "Despesas" });
    await ecra;
    expect(screen.getByRole("header", { name: "Despesas" })).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Registar" }));
    expect(aoAdicionar).toHaveBeenCalledTimes(1);
    await montar().ecra;
    expect(screen.queryByRole("button", { name: "Registar" })).toBeNull();
  });

  it("sem itens mostra o estado vazio; a carregar mostra o esqueleto", async () => {
    await montar({ itens: [], vazioSub: "Registe uma." }).ecra;
    expect(screen.getByText("Nenhuma despesa")).toBeTruthy();
    expect(screen.getByText("Registe uma.")).toBeTruthy();
    await montar({ itens: [], carregado: false }).ecra;
    expect(screen.queryByText("Nenhuma despesa")).toBeNull();
    expect(screen.getByLabelText("A carregar lançamentos…")).toBeBusy();
  });

  it("erro sem itens ocupa o lugar do estado vazio, que mentiria", async () => {
    await montar({ itens: [], erro: true }).ecra;
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    expect(screen.queryByText("Nenhuma despesa")).toBeNull();
  });

  it("erro com itens mostra o aviso por cima e mantém a lista", async () => {
    await montar({ erro: true }).ecra;
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Compra 1")).toBeTruthy();
  });

  it("a terceira linha (líquido do reembolso) aparece", async () => {
    await montar({ itens: [item(1, { sub: "100,00 − 75,00 reembolsado = 25,00 líquido" })] }).ecra;
    expect(screen.getByText("100,00 − 75,00 reembolsado = 25,00 líquido")).toBeTruthy();
  });

  describe("agrupar por dia", () => {
    const itens = [
      item(1, { data: "2026-07-10", valor: 1000 }),
      item(2, { data: "2026-07-10", valor: 2000 }),
      item(3, { data: "2026-07-09", valor: 500 }),
      item(4, { data: "2026-07-08", valor: 700, foraDoTotal: true }),
      item(5, { data: "2026-07-08", valor: 900, foraDoTotal: true }),
    ];

    it("separa em blocos com o cabeçalho do dia e sem a data em cada linha", async () => {
      await montar({ itens, agruparPorDia: true }).ecra;
      expect(screen.getByRole("header", { name: "Sexta, 10 jul" })).toBeTruthy();
      expect(screen.getByRole("header", { name: "Quinta, 9 jul" })).toBeTruthy();
      expect(screen.queryByText(/10\/07/)).toBeNull();
    });

    it("o total do dia só aparece com 2 ou mais movimentos que contam", async () => {
      await montar({ itens, agruparPorDia: true }).ecra;
      // 10 de julho: 10,00 + 20,00. 9 de julho tem um só; 8 de julho tem dois fora do total.
      expect(screen.getByText("€ 30,00")).toBeTruthy();
      expect(screen.queryByText("€ 0,00")).toBeNull();
    });

    it("sem agrupar cada linha mostra a data", async () => {
      await montar({ itens }).ecra;
      expect(screen.getAllByText(/10\/07/).length).toBeGreaterThan(0);
      expect(
        within(screen.getByRole("button", { name: /Compra 1,/ })).getByText(/10\/07/),
      ).toBeTruthy();
    });
  });
});

describe("ListaLancamentos só de leitura", () => {
  it("sem ações não há «+» nem menu: a linha é só texto", async () => {
    await render(
      <ListaLancamentos
        titulo="Lançamentos"
        itens={[item(1)]}
        carregado
        tom="vermelho"
        vazio="Nenhuma despesa"
        vazioIcone={Receipt}
        moeda="EUR"
      />,
    );
    expect(screen.queryByLabelText("Registar")).toBeNull();
    const linha = screen.getByLabelText(/^Compra 1, /);
    expect(linha).not.toHaveProp("accessibilityRole", "button");
    expect(screen.queryByText("Editar")).toBeNull();
    // Tocar não abre menu nenhum.
    fireEvent.press(linha);
    expect(screen.queryByText("Apagar")).toBeNull();
    // O total continua a ser o das linhas.
    expect(screen.getByText("Total")).toBeTruthy();
  });
});

describe("ListaLancamentos com letra muito grande (P13b)", () => {
  afterEach(() => definirEscalaDeLetra(ESCALA_NORMAL));

  const longa = item(1, { descricao: "Salário da empresa de consultoria", valor: 250000 });
  const linhaDe = () => screen.getByLabelText(/^Salário da empresa/);

  it("com letra normal o valor fica à direita e a descrição leva no máximo duas linhas", async () => {
    await montar({ itens: [longa], rotuloTotal: "Total novembro 2026" }).ecra;
    expect(linhaDe()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    expect(
      within(linhaDe()).getByText("Salário da empresa de consultoria").props.numberOfLines,
    ).toBe(2);
    expect(screen.getByText("Total novembro 2026").parent).toHaveStyle({ flexDirection: "row" });
  });

  it("com letra muito grande o valor passa para baixo do texto e a descrição lê-se inteira", async () => {
    await definirEscalaDeLetra(ESCALA_GRANDE);
    await montar({ itens: [longa], rotuloTotal: "Total novembro 2026" }).ecra;
    expect(linhaDe()).toHaveStyle({ flexDirection: "column", alignItems: "stretch" });
    expect(
      within(linhaDe()).getByText("Salário da empresa de consultoria").props.numberOfLines,
    ).toBeUndefined();
    // O valor continua na linha, sem ser o «+» solto de uma quebra.
    const valor = within(linhaDe()).getByText("€ 2.500,00");
    expect(valor.props.numberOfLines).toBe(1);
    expect(valor.props.adjustsFontSizeToFit).toBe(true);
    // O rodapé também passa a coluna: o total deixa de sair do cartão.
    expect(screen.getByText("Total novembro 2026").parent).toHaveStyle({
      flexDirection: "column",
      alignItems: "flex-start",
    });
  });

  it("o título leva o teto da escala e o cabeçalho passa a coluna; com letra normal fica em linha", async () => {
    await montar({ titulo: "Despesas do mês" }).ecra;
    const titulo = () => screen.getByRole("header", { name: "Despesas do mês" });
    expect(titulo()).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
    expect(titulo().parent).toHaveStyle({ flexDirection: "row" });
    await definirEscalaDeLetra(ESCALA_GRANDE);
    expect(titulo().parent).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
  });

  it("o cabeçalho do dia, com o total, passa a coluna com letra grande e fica em linha com a normal", async () => {
    const itens = [
      item(1, { data: "2026-07-10", valor: 1000 }),
      item(2, { data: "2026-07-10", valor: 2000 }),
      item(3, { data: "2026-07-09", valor: 500 }),
    ];
    await montar({ itens, agruparPorDia: true }).ecra;
    // «€ 30,00» só existe no total do dia (o rodapé soma € 35,00).
    const totalDoDia = () => screen.getByText("€ 30,00");
    expect(totalDoDia().parent).toHaveStyle({ flexDirection: "row" });
    await definirEscalaDeLetra(ESCALA_GRANDE);
    expect(totalDoDia().parent).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
  });
});
