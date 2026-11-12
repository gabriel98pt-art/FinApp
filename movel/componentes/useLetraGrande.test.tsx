import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import LinhaTabelaTvde from "../ecras/tvde/LinhaTabelaTvde";
import ItemComMenu from "./ItemComMenu";
import KpiCard from "./KpiCard";
import {
  definirEscalaDeLetra as definirEscala,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "./escalaDeLetraDeTeste";
import { ESCALA_LETRA_GRANDE, useLetraGrande } from "./useLetraGrande";

// O setup do jest arranca com a escala 1; cada teste que a muda repõe-na no fim.
afterEach(async () => definirEscala(ESCALA_NORMAL));

function Sonda() {
  return <Text>{useLetraGrande() ? "grande" : "normal"}</Text>;
}

describe("useLetraGrande", () => {
  it("só é verdadeiro a partir da escala de acessibilidade", async () => {
    await definirEscala(ESCALA_LETRA_GRANDE - 0.1);
    await render(<Sonda />);
    expect(screen.getByText("normal")).toBeTruthy();
    await definirEscala(ESCALA_LETRA_GRANDE);
    expect(screen.getByText("grande")).toBeTruthy();
  });
});

describe("com letra muito grande o valor fica por baixo do nome", () => {
  it("KpiCard: coluna em vez de linha (e a linha normal continua lado a lado)", async () => {
    await definirEscala(ESCALA_NORMAL);
    await render(<KpiCard rotulo="Líquido" valor="€ 2.081,20" />);
    expect(screen.getByLabelText("Líquido: € 2.081,20")).toHaveStyle({ flexDirection: "row" });
    await definirEscala(ESCALA_GRANDE);
    expect(screen.getByLabelText("Líquido: € 2.081,20")).toHaveStyle({
      flexDirection: "column",
      alignItems: "flex-start",
    });
  });

  it("ItemComMenu só de leitura: o nome e o valor ficam empilhados", async () => {
    await definirEscala(ESCALA_NORMAL);
    await render(<ItemComMenu somenteLeitura nome="Semana 37" detalhe="Fat." valor="€ 196,00" />);
    const linha = () => screen.getByLabelText("Semana 37, € 196,00").children[0];
    expect(JSON.stringify(screen.toJSON())).toContain('"flexDirection":"row"');
    await definirEscala(ESCALA_GRANDE);
    expect(linha()).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).toContain('"flexDirection":"column"');
  });

  it("ItemComMenu com menu: o botão da linha também muda de lado a lado para empilhado", async () => {
    const props = { nome: "Renda", detalhe: "Dia 1", valor: "€ 650,00" };
    await render(<ItemComMenu {...props} aoEditar={jest.fn()} aoExcluir={jest.fn()} />);
    const botao = () => screen.getByRole("button", { name: "Renda, € 650,00" });
    expect(botao()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    await definirEscala(ESCALA_GRANDE);
    expect(botao()).toHaveStyle({ flexDirection: "column", alignItems: "flex-start" });
  });

  it("LinhaTabelaTvde: o valor principal fica ao lado do nome e passa para baixo dele", async () => {
    const linha = {
      id: "m1",
      nome: "novembro 2026",
      destacada: false,
      colunas: [
        { rotulo: "Lucro", valor: "€ 100,00", lido: "100 euros" },
        { rotulo: "Líquido", valor: "€ 81,07", lido: "81 euros" },
      ],
    };
    await render(<LinhaTabelaTvde linha={linha} fio={false} />);
    const bloco = () => screen.getByLabelText(/novembro 2026/);
    expect(bloco()).toHaveStyle({ flexDirection: "row", alignItems: "center" });
    await definirEscala(ESCALA_GRANDE);
    expect(bloco()).toHaveStyle({ flexDirection: "column", alignItems: "stretch" });
  });
});
