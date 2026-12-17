import { fireEvent, render, screen } from "@testing-library/react-native";
import SeletorOrdem from "./SeletorOrdem";

jest.mock("./PainelFlutuante", () => {
  const { View } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ aberta, children }: { aberta: boolean; children: unknown }) =>
      aberta ? <View>{children as never}</View> : null,
  };
});

describe("SeletorOrdem", () => {
  it("o botão diz a ordem atual", async () => {
    await render(<SeletorOrdem valor="recentes" aoMudar={jest.fn()} />);
    expect(screen.getByLabelText("Ordenar por, atual: Mais recentes")).toBeTruthy();
  });

  it("abre as quatro opções, a atual marcada, e escolher muda e fecha", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorOrdem valor="recentes" aoMudar={aoMudar} />);
    expect(screen.queryByText("Maior valor")).toBeNull();
    await fireEvent.press(screen.getByLabelText(/^Ordenar por/));
    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(screen.getByRole("radio", { checked: true })).toHaveProp(
      "accessibilityLabel",
      "Mais recentes",
    );
    await fireEvent.press(screen.getByLabelText("Maior valor"));
    expect(aoMudar).toHaveBeenCalledWith("maiorValor");
    expect(screen.queryByRole("radio")).toBeNull();
  });
});
