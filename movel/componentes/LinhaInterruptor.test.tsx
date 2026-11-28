import { fireEvent, render, screen } from "@testing-library/react-native";
import { CreditCard } from "lucide-react-native";
import * as Haptics from "expo-haptics";
import LinhaInterruptor from "./LinhaInterruptor";

describe("LinhaInterruptor", () => {
  it("é UM interruptor para o leitor de ecrã, com o título e o estado", async () => {
    await render(<LinhaInterruptor titulo="Modo discreto" ligado aoAlternar={() => {}} />);
    const linha = screen.getByRole("switch", { name: "Modo discreto" });
    expect(linha.props.accessibilityState).toMatchObject({ checked: true, disabled: false });
    // Só a linha é interruptor: o Switch do sistema é desenho.
    expect(screen.getAllByRole("switch")).toHaveLength(1);
  });

  it("tocar na linha alterna, sem dizer o valor novo (quem chama lê a configuração)", async () => {
    const aoAlternar = jest.fn();
    await render(
      <LinhaInterruptor titulo="Modo discreto" ligado={false} aoAlternar={aoAlternar} />,
    );
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    expect(aoAlternar).toHaveBeenCalledTimes(1);
    expect(aoAlternar).toHaveBeenCalledWith();
  });

  it("vibra de leve a cada toque que alterna, e não vibra quando está desativado", async () => {
    jest.mocked(Haptics.selectionAsync).mockClear();
    const { rerender } = await render(
      <LinhaInterruptor titulo="Modo discreto" ligado={false} aoAlternar={() => {}} />,
    );
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
    await rerender(
      <LinhaInterruptor titulo="Modo discreto" ligado desativado aoAlternar={() => {}} />,
    );
    await fireEvent.press(screen.getByRole("switch", { name: "Modo discreto" }));
    expect(Haptics.selectionAsync).toHaveBeenCalledTimes(1);
  });

  it("desativado: não alterna e diz que está desativado", async () => {
    const aoAlternar = jest.fn();
    await render(
      <LinhaInterruptor titulo="Modo discreto" ligado={false} desativado aoAlternar={aoAlternar} />,
    );
    const linha = screen.getByRole("switch", { name: "Modo discreto" });
    expect(linha.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(linha);
    expect(aoAlternar).not.toHaveBeenCalled();
  });

  it("o alvo tem pelo menos 44 de altura", async () => {
    await render(<LinhaInterruptor titulo="Modo discreto" ligado={false} aoAlternar={() => {}} />);
    expect(screen.getByRole("switch", { name: "Modo discreto" })).toHaveStyle({ minHeight: 56 });
  });

  it("com ícone, o nome continua a ser só o título e o ícone não é um segundo alvo", async () => {
    await render(
      <LinhaInterruptor
        titulo="Faturas vencidas"
        ligado
        Icone={CreditCard}
        aoAlternar={() => {}}
      />,
    );
    expect(screen.getAllByRole("switch")).toHaveLength(1);
    expect(screen.getByRole("switch", { name: "Faturas vencidas" })).toBeTruthy();
  });
});
