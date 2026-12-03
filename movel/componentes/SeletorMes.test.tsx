import { fireEvent, render, screen } from "@testing-library/react-native";
import * as Haptics from "expo-haptics";
import SeletorMes from "./SeletorMes";
import { terminarSaidasDeTeste } from "./terminarSaidasDeTeste";

// A saída das folhas acaba quando o teste o diz (ver `mockScreensComControlo.ts`).
jest.mock("react-native-screens", () => jest.requireActual("./mockScreensComControlo").criarMock());
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";

describe("SeletorMes", () => {
  it("mostra o mês por extenso", async () => {
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} />);
    expect(screen.getByText("julho 2026")).toBeTruthy();
  });

  it("as setas passam ao mês anterior e ao seguinte, também na virada do ano", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorMes mes="2026-01" aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByRole("button", { name: "Mês anterior" }));
    expect(aoMudar).toHaveBeenLastCalledWith("2025-12");
    await fireEvent.press(screen.getByRole("button", { name: "Mês seguinte" }));
    expect(aoMudar).toHaveBeenLastCalledWith("2026-02");
  });

  it("tocar no nome abre os 12 meses do ano e escolher um muda o mês", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorMes mes="2026-07" aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByRole("button", { name: /Mês exibido: julho 2026/ }));
    expect(screen.getByText("2026")).toBeTruthy();
    expect(screen.getByRole("button", { name: "julho 2026" })).toBeSelected();
    await fireEvent.press(screen.getByRole("button", { name: "março 2026" }));
    expect(aoMudar).toHaveBeenCalledWith("2026-03");
  });

  it("vibra ao mudar de mês (setas e folha); não vibra ao escolher o mês já mostrado nem nas setas do ano", async () => {
    jest.mocked(Haptics.selectionAsync).mockClear();
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: "Mês seguinte" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: /Mês exibido/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Ano anterior" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole("button", { name: "março 2025" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
    // A folha só abre de novo quando a saída da anterior acaba.
    await terminarSaidasDeTeste();
    await fireEvent.press(screen.getByRole("button", { name: /Mês exibido/ }));
    await fireEvent.press(screen.getByRole("button", { name: "julho 2026" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(2);
  });

  it("as setas do ano saltam de ano sem mudar o mês", async () => {
    const aoMudar = jest.fn();
    await render(<SeletorMes mes="2026-07" aoMudar={aoMudar} />);
    await fireEvent.press(screen.getByRole("button", { name: /Mês exibido/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Ano anterior" }));
    expect(screen.getByText("2025")).toBeTruthy();
    expect(aoMudar).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole("button", { name: "dezembro 2025" }));
    expect(aoMudar).toHaveBeenCalledWith("2025-12");
  });

  it("abrir volta ao ano do mês mostrado", async () => {
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: /Mês exibido/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Ano seguinte" }));
    expect(screen.getByText("2027")).toBeTruthy();
  });

  it("no cabeçalho a pílula tem 36 de altura e o toque chega a 44 pelo hitSlop", async () => {
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} compacto />);
    const anterior = screen.getByRole("button", { name: "Mês anterior" });
    expect(anterior).toHaveStyle({ height: 36, width: 44 });
    expect(anterior).toHaveProp("hitSlop", { top: 4, bottom: 4 });
    const mes = screen.getByRole("button", { name: /Mês exibido/ });
    expect(mes).toHaveStyle({ minHeight: 36 });
    expect(mes).toHaveProp("hitSlop", { top: 4, bottom: 4 });
  });

  it("no cabeçalho o nome do mês tem largura mínima fixa (a pílula não muda de tamanho)", async () => {
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} compacto />);
    expect(screen.getByText("julho 2026")).toHaveStyle({ minWidth: 88 });
  });

  it("fora do cabeçalho os alvos têm 44", async () => {
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} />);
    expect(screen.getByRole("button", { name: "Mês anterior" })).toHaveStyle({
      height: 44,
      width: 44,
    });
  });

  it("compacto (cabeçalho) limita a escala do mês; o normal cresce sem limite", async () => {
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} compacto />);
    expect(screen.getByText("julho 2026")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
    await screen.unmount();
    await render(<SeletorMes mes="2026-07" aoMudar={() => {}} />);
    expect(screen.getByText("julho 2026").props.maxFontSizeMultiplier).toBeUndefined();
  });
});
