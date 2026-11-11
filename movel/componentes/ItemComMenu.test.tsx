import { Text } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import ItemComMenu from "./ItemComMenu";

describe("ItemComMenu", () => {
  const montar = (extra?: Partial<React.ComponentProps<typeof ItemComMenu>>) => {
    const aoEditar = jest.fn();
    const aoExcluir = jest.fn();
    const ecra = render(
      <ItemComMenu
        nome="Renda"
        detalhe="Dia 1 · Casa"
        valor="€ 650,00"
        aoEditar={aoEditar}
        aoExcluir={aoExcluir}
        {...extra}
      />,
    );
    return { aoEditar, aoExcluir, ecra };
  };

  it("mostra nome, detalhe e valor; o nome acessível junta nome e valor", async () => {
    await montar().ecra;
    expect(screen.getByText("Renda")).toBeTruthy();
    expect(screen.getByText("Dia 1 · Casa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Renda, € 650,00" })).toBeTruthy();
  });

  it("sem valor, o nome acessível é só o nome", async () => {
    await montar({ valor: undefined }).ecra;
    expect(screen.getByRole("button", { name: "Renda" })).toBeTruthy();
  });

  it("tocar na linha abre o menu Editar e Apagar", async () => {
    await montar().ecra;
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: /Renda/ }));
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
  });

  it("a linha tem pelo menos 44 de altura e aceita um detalhe com ícone", async () => {
    await montar({ detalhe: <Text>dia 5 com ícone</Text> }).ecra;
    expect(screen.getByRole("button", { name: /Renda/ })).toHaveStyle({ minHeight: 54 });
    expect(screen.getByText("dia 5 com ícone")).toBeTruthy();
  });

  it("o extra fica fora da área tocável da linha", async () => {
    await montar({ extra: <Text>Pago</Text> }).ecra;
    const linha = screen.getByRole("button", { name: /Renda/ });
    expect(linha).not.toHaveTextContent("Pago");
    expect(screen.getByText("Pago")).toBeTruthy();
  });

  it("o fio de cima só aparece quando pedido", async () => {
    await montar({ fio: true }).ecra;
    expect(screen.toJSON()).toMatchObject({ props: { style: { borderTopWidth: 1 } } });
    await montar().ecra;
    expect(screen.toJSON()).toMatchObject({ props: { style: { borderTopWidth: 0 } } });
  });
});
