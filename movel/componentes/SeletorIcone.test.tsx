import { fireEvent, render, screen } from "@testing-library/react-native";
import { ICONES_CATEGORIA } from "./iconesCategoria";
import { nomeDoIcone } from "./nomesAcessiveis";
import SeletorIcone from "./SeletorIcone";

jest.mock("./BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; tamanho?: string; children: unknown }) =>
      props.aberta ? (
        <View testID={`tamanho:${props.tamanho}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});
jest.mock("./EcraSobreposto", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; tamanho?: string; children: unknown }) =>
      props.aberta ? (
        <View testID={`tamanho:${props.tamanho}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});
jest.mock("./PainelFlutuante", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; tamanho?: string; children: unknown }) =>
      props.aberta ? (
        <View testID={`tamanho:${props.tamanho}`}>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});

const abrir = async (valor = "") => {
  const aoEscolher = jest.fn();
  await render(
    <SeletorIcone
      aberta
      aoFechar={() => {}}
      titulo="Ícone das despesas do veículo"
      valor={valor}
      aoEscolher={aoEscolher}
    />,
  );
  return { aoEscolher };
};

describe("SeletorIcone", () => {
  it("tem um botão por ícone da lista, com o id como nome, e «Sem ícone»; a folha rola", async () => {
    await abrir();
    const nomes = screen
      .getAllByRole("button")
      .map((b) => b.props.accessibilityLabel)
      .filter((n) => n !== undefined);
    expect(nomes).toEqual(ICONES_CATEGORIA.map((i) => nomeDoIcone(i.id)));
    expect(screen.getByRole("button", { name: "Sem ícone" })).toBeTruthy();
    expect(screen.getByTestId("tamanho:grande")).toBeTruthy();
  });

  it("tocar num ícone devolve o id; «Sem ícone» devolve null", async () => {
    const { aoEscolher } = await abrir();
    await fireEvent.press(screen.getByRole("button", { name: "combustível" }));
    expect(aoEscolher).toHaveBeenLastCalledWith("fuel");
    await fireEvent.press(screen.getByRole("button", { name: "Sem ícone" }));
    expect(aoEscolher).toHaveBeenLastCalledWith(null);
  });

  it("só o ícone ativo fica selecionado", async () => {
    await abrir("car");
    expect(screen.getByRole("button", { name: "carro" }).props.accessibilityState).toEqual({
      selected: true,
    });
    expect(screen.getByRole("button", { name: "combustível" }).props.accessibilityState).toEqual({
      selected: false,
    });
  });

  it("cada ícone tem um alvo de pelo menos 44", async () => {
    await abrir();
    const estilo = screen.getByRole("button", { name: "carro" }).props.style;
    const plano = Array.isArray(estilo) ? Object.assign({}, ...estilo) : estilo;
    expect(plano.minWidth).toBeGreaterThanOrEqual(44);
    expect(plano.minHeight).toBeGreaterThanOrEqual(44);
  });
});
