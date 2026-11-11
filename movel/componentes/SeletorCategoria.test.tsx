import { fireEvent, render, screen } from "@testing-library/react-native";
import SeletorCategoria from "./SeletorCategoria";

describe("SeletorCategoria", () => {
  it("o rótulo por omissão é «Categoria»", async () => {
    await render(
      <SeletorCategoria valor="Alimentação" opcoes={["Alimentação"]} aoMudar={() => {}} />,
    );
    expect(screen.getByRole("button", { name: "Categoria, Alimentação" })).toBeTruthy();
  });

  it("escolher uma categoria chama aoMudar", async () => {
    const aoMudar = jest.fn();
    await render(
      <SeletorCategoria valor="Alimentação" opcoes={["Alimentação", "Saúde"]} aoMudar={aoMudar} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: /Categoria/ }));
    await fireEvent.press(screen.getByRole("button", { name: "Saúde" }));
    expect(aoMudar).toHaveBeenCalledWith("Saúde");
  });

  it("sem categorias manda criar em Definições", async () => {
    await render(<SeletorCategoria valor="" opcoes={[]} aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: /Categoria/ }));
    expect(screen.getByText("Nenhuma categoria ainda — crie em Definições.")).toBeTruthy();
  });

  it("com outro aviso (as fontes de receita), a lista vazia diz esse", async () => {
    await render(
      <SeletorCategoria
        rotulo="Fonte"
        valor=""
        opcoes={[]}
        aoMudar={() => {}}
        aviso="Nenhuma fonte ainda — crie em Definições."
      />,
    );
    await fireEvent.press(screen.getByRole("button", { name: /Fonte/ }));
    expect(screen.getByText("Nenhuma fonte ainda — crie em Definições.")).toBeTruthy();
    expect(screen.queryByText("Nenhuma categoria ainda — crie em Definições.")).toBeNull();
  });

  it("cada opção leva a bolha da categoria (inicial quando não há ícone)", async () => {
    await render(<SeletorCategoria valor="" opcoes={["Wise"]} aoMudar={() => {}} />);
    await fireEvent.press(screen.getByRole("button", { name: /Categoria/ }));
    expect(screen.getByText("W", { includeHiddenElements: true })).toBeTruthy();
  });
});
