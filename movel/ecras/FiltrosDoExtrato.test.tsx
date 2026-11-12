import { fireEvent, render, screen } from "@testing-library/react-native";
import FiltrosDoExtrato from "./FiltrosDoExtrato";

const contagem = { atencao: 2, duplicata: 0, novo: 1, pronto: 3 };

describe("FiltrosDoExtrato", () => {
  it("os quatro contadores, com o plural certo, são botões", async () => {
    await render(<FiltrosDoExtrato contagem={contagem} filtro="todas" aoMudar={jest.fn()} />);
    for (const t of ["2 revisar", "0 duplicatas", "1 novo", "3 prontos"]) {
      expect(screen.getByRole("button", { name: t })).toBeTruthy();
    }
  });

  it("liga e desliga; desativado quando é 0", async () => {
    const aoMudar = jest.fn();
    const { rerender } = await render(
      <FiltrosDoExtrato contagem={contagem} filtro="todas" aoMudar={aoMudar} />,
    );
    expect(
      screen.getByRole("button", { name: "0 duplicatas" }).props.accessibilityState.disabled,
    ).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "2 revisar" }));
    expect(aoMudar).toHaveBeenCalledWith("atencao");
    await rerender(<FiltrosDoExtrato contagem={contagem} filtro="atencao" aoMudar={aoMudar} />);
    expect(
      screen.getByRole("button", { name: "2 revisar" }).props.accessibilityState.selected,
    ).toBe(true);
    await fireEvent.press(screen.getByRole("button", { name: "2 revisar" }));
    expect(aoMudar).toHaveBeenLastCalledWith("todas");
  });

  it("um filtro ligado que ficou a 0 continua a poder desligar-se", async () => {
    const aoMudar = jest.fn();
    await render(
      <FiltrosDoExtrato
        contagem={{ ...contagem, duplicata: 0 }}
        filtro="duplicata"
        aoMudar={aoMudar}
      />,
    );
    const b = screen.getByRole("button", { name: "0 duplicatas" });
    expect(b.props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(b);
    expect(aoMudar).toHaveBeenCalledWith("todas");
  });

  it("cada contador é um alvo de pelo menos 44", async () => {
    await render(<FiltrosDoExtrato contagem={contagem} filtro="todas" aoMudar={jest.fn()} />);
    const estilo = [screen.getByRole("button", { name: "2 revisar" }).props.style]
      .flat(Infinity)
      .reduce((a, s) => ({ ...a, ...s }), {});
    expect(estilo.minHeight).toBeGreaterThanOrEqual(44);
  });
});
