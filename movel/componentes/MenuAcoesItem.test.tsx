import { fireEvent, render, screen } from "@testing-library/react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import MenuAcoesItem from "./MenuAcoesItem";
import { vibrarLeve } from "./vibrar";

jest.mock("./vibrar", () => ({ vibrarLeve: jest.fn() }));

// O sistema avisa que a folha saiu de vez com `onDisappear`; aqui captura-se a prop.
let aoFicarFechada: (() => void) | undefined;
jest.mock("./BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada: () => void;
    }) => {
      aoFicarFechada = props.aoFicarFechada;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null;
    },
  };
});

function montar(abertaInicial = true) {
  const aoEditar = jest.fn();
  const aoApagar = jest.fn();
  const aoFechar = jest.fn();
  const ecra = render(
    <MenuAcoesItem
      aberta={abertaInicial}
      aoFechar={aoFechar}
      titulo="Continente"
      acoes={[
        { rotulo: "Editar", Icone: Pencil, aoTocar: aoEditar },
        { rotulo: "Apagar", Icone: Trash2, aoTocar: aoApagar, tom: "perigo" },
      ]}
    />,
  );
  return { aoEditar, aoApagar, aoFechar, ecra };
}

describe("MenuAcoesItem", () => {
  it("mostra o título e uma linha por ação", async () => {
    const { ecra } = montar();
    await ecra;
    expect(screen.getByRole("header")).toHaveTextContent("Continente");
    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
  });

  it("cada ação tem pelo menos 44 de altura", async () => {
    await montar().ecra;
    expect(screen.getByRole("button", { name: "Editar" })).toHaveStyle({ minHeight: 44 });
  });

  it("escolher fecha o menu mas só corre a ação quando a folha acaba de fechar", async () => {
    const { aoApagar, aoFechar, ecra } = montar();
    await ecra;
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    expect(aoFechar).toHaveBeenCalledTimes(1);
    // A folha ainda está a sair: abrir já um alerta por cima falharia no iOS.
    expect(aoApagar).not.toHaveBeenCalled();
    aoFicarFechada?.();
    expect(aoApagar).toHaveBeenCalledTimes(1);
  });

  it("a ação corre uma só vez", async () => {
    const { aoApagar, ecra } = montar();
    await ecra;
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    aoFicarFechada?.();
    aoFicarFechada?.();
    expect(aoApagar).toHaveBeenCalledTimes(1);
  });

  it("fechar sem escolher não corre nenhuma ação", async () => {
    const { aoEditar, aoApagar, ecra } = montar();
    await ecra;
    aoFicarFechada?.();
    expect(aoEditar).not.toHaveBeenCalled();
    expect(aoApagar).not.toHaveBeenCalled();
  });

  it("a ação que apaga é vermelha e as outras não", async () => {
    await montar().ecra;
    const cor = (rotulo: string) => screen.getByText(rotulo).props.style.color;
    expect(cor("Apagar")).not.toBe(cor("Editar"));
  });

  it("um fio separa a ação que apaga das outras", async () => {
    await montar().ecra;
    expect(screen.getAllByTestId("separador-perigo")).toHaveLength(1);
  });

  it("sem outras ações antes, a que apaga não leva fio", async () => {
    await render(
      <MenuAcoesItem
        aberta
        aoFechar={jest.fn()}
        titulo="Continente"
        acoes={[{ rotulo: "Apagar", Icone: Trash2, aoTocar: jest.fn(), tom: "perigo" }]}
      />,
    );
    expect(screen.queryByTestId("separador-perigo")).toBeNull();
  });

  it("vibra de leve ao abrir, e só ao abrir", async () => {
    jest.mocked(vibrarLeve).mockClear();
    const { ecra } = montar(false);
    const { rerender } = await ecra;
    expect(vibrarLeve).not.toHaveBeenCalled();
    const menu = (aberta: boolean) => (
      <MenuAcoesItem aberta={aberta} aoFechar={jest.fn()} titulo="Continente" acoes={[]} />
    );
    await rerender(menu(true));
    expect(vibrarLeve).toHaveBeenCalledTimes(1);
    await rerender(menu(false));
    expect(vibrarLeve).toHaveBeenCalledTimes(1);
  });

  it("fechado não mostra as ações", async () => {
    await montar(false).ecra;
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
  });
});
