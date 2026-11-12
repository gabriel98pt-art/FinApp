import { Dimensions, Text } from "react-native";
import { act, render, screen } from "@testing-library/react-native";
import ItemComMenu from "./ItemComMenu";
import KpiCard from "./KpiCard";
import { ESCALA_LETRA_GRANDE, useLetraGrande } from "./useLetraGrande";

async function definirEscala(fontScale: number) {
  const medida = { width: 390, height: 844, scale: 3, fontScale };
  await act(async () => Dimensions.set({ window: medida, screen: medida }));
}
afterEach(async () => definirEscala(2));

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
    await definirEscala(1);
    await render(<KpiCard rotulo="Líquido" valor="€ 2.081,20" />);
    expect(screen.getByLabelText("Líquido: € 2.081,20")).toHaveStyle({ flexDirection: "row" });
    await definirEscala(2.35);
    expect(screen.getByLabelText("Líquido: € 2.081,20")).toHaveStyle({
      flexDirection: "column",
      alignItems: "flex-start",
    });
  });

  it("ItemComMenu só de leitura: o nome e o valor ficam empilhados", async () => {
    await definirEscala(1);
    await render(<ItemComMenu somenteLeitura nome="Semana 37" detalhe="Fat." valor="€ 196,00" />);
    const linha = () => screen.getByLabelText("Semana 37, € 196,00").children[0];
    expect(JSON.stringify(screen.toJSON())).toContain('"flexDirection":"row"');
    await definirEscala(2.35);
    expect(linha()).toBeTruthy();
    expect(JSON.stringify(screen.toJSON())).toContain('"flexDirection":"column"');
  });
});
