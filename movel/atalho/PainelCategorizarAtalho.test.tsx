import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import { AnfitriaoPaineis } from "../componentes/PainelFlutuante";
import { mudarCategoriaDespesa } from "../registo/acoesLancamento";
import { useCategorizarAtalhoStore } from "./categorizarAtalhoStore";
import PainelCategorizarAtalho from "./PainelCategorizarAtalho";

jest.mock("../registo/acoesLancamento", () => ({
  mudarCategoriaDespesa: jest.fn(async () => {}),
}));

beforeEach(() => {
  jest.clearAllMocks();
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
  useCategorizarAtalhoStore.getState().limpar();
});

describe("PainelCategorizarAtalho", () => {
  it("abre com a compra por categorizar e grava num só toque", async () => {
    useCategorizarAtalhoStore.getState().enfileirar([
      {
        id: "w1",
        descricao: "Padaria Nova",
        valor: 450,
        data: "2026-07-15",
        categoria: "Outros",
        dados: {
          descricao: "Padaria Nova",
          valor: 450,
          data: "2026-07-15",
          categoria: "Outros",
          contaCartao: "Visa",
        },
        reconhecida: false,
      },
    ]);

    await render(
      <View>
        <PainelCategorizarAtalho />
        <AnfitriaoPaineis />
      </View>,
    );

    expect(screen.getByRole("header", { name: "Categorizar compra" })).toBeTruthy();
    expect(screen.getByText("Padaria Nova")).toBeTruthy();
    expect(screen.getByText("€ 4,50")).toBeTruthy();

    await act(async () => {
      await fireEvent.press(screen.getByRole("button", { name: "Alimentação" }));
    });

    expect(mudarCategoriaDespesa).toHaveBeenCalledWith("w1", "Alimentação", {
      id: "w1",
      descricao: "Padaria Nova",
      valor: 450,
      data: "2026-07-15",
      categoria: "Outros",
      contaCartao: "Visa",
    });
    expect(useCategorizarAtalhoStore.getState().fila).toEqual([]);
  });
});
