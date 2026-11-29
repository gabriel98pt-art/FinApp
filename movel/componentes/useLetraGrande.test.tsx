import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import ItemComMenu from "./ItemComMenu";
import KpiCard from "./KpiCard";
import {
  definirEscalaDeLetra as definirEscala,
  ESCALA_GRANDE,
  ESCALA_NORMAL,
} from "./escalaDeLetraDeTeste";
import { ESCALA_LETRA_GRANDE, useAlturaDoCampo, useLetraGrande } from "./useLetraGrande";
import { alvo, espaco } from "../tema";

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

function SondaAltura({ altura }: { altura?: number }) {
  return <Text>{JSON.stringify(useAlturaDoCampo(altura))}</Text>;
}

describe("useAlturaDoCampo", () => {
  it("altura fixa e sem folga na letra normal (cursor e texto de exemplo ao centro)", async () => {
    await render(<SondaAltura />);
    expect(JSON.parse(screen.getByText(/height/).props.children as string)).toEqual({
      height: alvo,
      paddingVertical: 0,
      textAlignVertical: "center",
    });
  });

  it("com letra muito grande o campo cresce com a letra", async () => {
    await definirEscala(ESCALA_GRANDE);
    await render(<SondaAltura altura={alvo + 4} />);
    expect(JSON.parse(screen.getByText(/Height/).props.children as string)).toEqual({
      minHeight: alvo + 4,
      paddingVertical: espaco.medio,
      textAlignVertical: "center",
    });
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
});
