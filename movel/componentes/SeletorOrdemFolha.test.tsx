import { fireEvent, render, screen } from "@testing-library/react-native";
import {
  LINHAS_ORDEM_PARCELA,
  type OrdemParcela,
} from "@partilhado/utils/cartoes-e-parcelas/ordemParcelas";
import SeletorOrdemFolha, { rotuloDaOrdem } from "./SeletorOrdemFolha";

jest.mock("./PainelFlutuante", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ aberta, children }: { aberta: boolean; children: unknown }) =>
      aberta ? <View>{children as never}</View> : null,
  };
});

const montar = async (valor: OrdemParcela) => {
  const aoMudar = jest.fn();
  const r = await render(
    <SeletorOrdemFolha valor={valor} linhas={LINHAS_ORDEM_PARCELA} aoMudar={aoMudar} />,
  );
  return { aoMudar, ...r };
};

describe("rotuloDaOrdem", () => {
  it("numa linha simples é o rótulo; num par diz para que lado está", () => {
    expect(rotuloDaOrdem(LINHAS_ORDEM_PARCELA, "valorRestante")).toBe("Valor restante");
    expect(rotuloDaOrdem(LINHAS_ORDEM_PARCELA, "recentes")).toBe("Data de criação, decrescente");
    expect(rotuloDaOrdem(LINHAS_ORDEM_PARCELA, "antigas")).toBe("Data de criação, crescente");
    expect(rotuloDaOrdem(LINHAS_ORDEM_PARCELA, "menorValorParcela")).toBe(
      "Valor da parcela, crescente",
    );
  });
});

describe("SeletorOrdemFolha", () => {
  it("o botão diz a ordem atual", async () => {
    await montar("recentes");
    expect(screen.getByLabelText("Ordenar por, atual: Data de criação, decrescente")).toBeTruthy();
  });

  it("abre as cinco linhas das oito ordens, com a atual marcada", async () => {
    await montar("proximoVencimento");
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    expect(screen.getAllByRole("radio")).toHaveLength(5);
    expect(screen.getByRole("radio", { checked: true })).toHaveProp(
      "accessibilityLabel",
      "Próximo vencimento",
    );
  });

  it("uma linha simples escolhe e fecha", async () => {
    const { aoMudar } = await montar("recentes");
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    await fireEvent.press(screen.getByLabelText("Valor restante"));
    expect(aoMudar).toHaveBeenCalledWith("valorRestante");
    expect(screen.queryByRole("radio")).toBeNull();
  });

  it("num par o primeiro toque é o sentido de cima (maior) e o segundo inverte", async () => {
    const { aoMudar, rerender } = await montar("recentes");
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    await fireEvent.press(screen.getByLabelText("Valor da parcela"));
    expect(aoMudar).toHaveBeenLastCalledWith("maiorValorParcela");
    await rerender(
      <SeletorOrdemFolha
        valor="maiorValorParcela"
        linhas={LINHAS_ORDEM_PARCELA}
        aoMudar={aoMudar}
      />,
    );
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    await fireEvent.press(screen.getByLabelText("Valor da parcela, decrescente"));
    expect(aoMudar).toHaveBeenLastCalledWith("menorValorParcela");
  });
});
