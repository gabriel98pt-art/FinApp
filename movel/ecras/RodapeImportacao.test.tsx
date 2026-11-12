import { fireEvent, render, screen } from "@testing-library/react-native";
import RodapeImportacao from "./RodapeImportacao";

const base = { totalImportar: 3, deFora: 2, porCompletar: 0, enviando: false, base: 80 };

describe("RodapeImportacao", () => {
  it("diz quantos entram e quantos ficam de fora; o único primário é «Importar N»", async () => {
    const aoImportar = jest.fn();
    await render(<RodapeImportacao {...base} aoImportar={aoImportar} aoMedir={jest.fn()} />);
    expect(screen.getByText("3 marcados para importar · 2 de fora")).toBeTruthy();
    await fireEvent.press(screen.getByRole("button", { name: "Importar 3" }));
    expect(aoImportar).toHaveBeenCalledTimes(1);
  });

  it("singular e linhas por completar travam o botão", async () => {
    await render(
      <RodapeImportacao
        {...base}
        totalImportar={1}
        porCompletar={2}
        aoImportar={jest.fn()}
        aoMedir={jest.fn()}
      />,
    );
    expect(
      screen.getByText("1 marcado para importar · 2 de fora · 2 linhas por completar"),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Importar 1" }).props.accessibilityState.disabled,
    ).toBe(true);
  });

  it("nada marcado ou a enviar: desligado", async () => {
    const { rerender } = await render(
      <RodapeImportacao {...base} totalImportar={0} aoImportar={jest.fn()} aoMedir={jest.fn()} />,
    );
    expect(
      screen.getByRole("button", { name: "Importar 0" }).props.accessibilityState.disabled,
    ).toBe(true);
    await rerender(
      <RodapeImportacao {...base} enviando aoImportar={jest.fn()} aoMedir={jest.fn()} />,
    );
    expect(screen.getByRole("button", { name: "Aguarde…" }).props.accessibilityState.disabled).toBe(
      true,
    );
  });

  it("flutua a `base` do fundo e avisa a altura que ocupa", async () => {
    const aoMedir = jest.fn();
    await render(<RodapeImportacao {...base} aoImportar={jest.fn()} aoMedir={aoMedir} />);
    const resumo = screen.getByRole("summary");
    expect(resumo).toBeTruthy();
    const raiz = screen.getByText("3 marcados para importar · 2 de fora").parent!;
    fireEvent(raiz, "layout", { nativeEvent: { layout: { height: 120 } } });
    expect(aoMedir).toHaveBeenCalledWith(120);
  });
});
