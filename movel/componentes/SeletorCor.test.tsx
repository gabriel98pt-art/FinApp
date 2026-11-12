import { fireEvent, render, screen } from "@testing-library/react-native";
import { CORES_GRELHA } from "@partilhado/utils/dados/montarDefinicoes";
import SeletorCor from "./SeletorCor";

// A folha nativa é do sistema; aqui mostra-se o conteúdo quando está aberta.
jest.mock("./BottomSheet", () => {
  const { View, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: { aberta: boolean; titulo: string; children: unknown }) =>
      props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.children as never}
        </View>
      ) : null,
  };
});

const abrir = async (extra: Partial<Parameters<typeof SeletorCor>[0]> = {}) => {
  const aoEscolher = jest.fn();
  await render(
    <SeletorCor
      aberta
      aoFechar={() => {}}
      titulo="Cor do Veículo"
      valor=""
      aoEscolher={aoEscolher}
      {...extra}
    />,
  );
  return { aoEscolher };
};

describe("SeletorCor", () => {
  it("fechada não desenha nada", async () => {
    await render(
      <SeletorCor aberta={false} aoFechar={() => {}} titulo="Cor" valor="" aoEscolher={() => {}} />,
    );
    expect(screen.queryByRole("header")).toBeNull();
  });

  it("tem uma cor por cada cor da grelha, pela mesma ordem, e «Cor automática»", async () => {
    await abrir();
    const nomes = screen
      .getAllByRole("button", { name: /^Cor #/ })
      .map((b) => b.props.accessibilityLabel);
    expect(nomes).toEqual(CORES_GRELHA.map((c) => `Cor ${c}`));
    expect(screen.getByRole("button", { name: "Cor automática" })).toBeTruthy();
  });

  it("tocar numa cor devolve-a; «Cor automática» devolve null", async () => {
    const { aoEscolher } = await abrir();
    await fireEvent.press(screen.getByRole("button", { name: "Cor #ef4444" }));
    expect(aoEscolher).toHaveBeenLastCalledWith("#ef4444");
    await fireEvent.press(screen.getByRole("button", { name: "Cor automática" }));
    expect(aoEscolher).toHaveBeenLastCalledWith(null);
  });

  it("só a cor ativa fica selecionada e leva marca; uma escura leva a marca clara", async () => {
    await abrir({ valor: "#0f172a" });
    expect(screen.getByRole("button", { name: "Cor #0f172a" }).props.accessibilityState).toEqual({
      selected: true,
    });
    expect(screen.getByRole("button", { name: "Cor #ef4444" }).props.accessibilityState).toEqual({
      selected: false,
    });
    const marca = screen.getByTestId("cor-marca", { hidden: true });
    expect(marca.props.stroke).toBe("#ffffff");
  });

  it("uma cor em uso por outra categoria avisa no nome e leva pontinho, mas escolhe-se", async () => {
    const { aoEscolher } = await abrir({ valor: "#ef4444", coresEmUso: ["#f97316", "#ef4444"] });
    const emUso = screen.getByRole("button", { name: "Cor #f97316, já usada por outra categoria" });
    expect(screen.getAllByTestId("cor-em-uso")).toHaveLength(1);
    // A cor ativa não se avisa a si própria.
    expect(screen.getByRole("button", { name: "Cor #ef4444" })).toBeTruthy();
    await fireEvent.press(emUso);
    expect(aoEscolher).toHaveBeenCalledWith("#f97316");
  });

  it("cada cor tem um alvo de pelo menos 44", async () => {
    await abrir();
    const estilo = screen.getByRole("button", { name: "Cor #ef4444" }).props.style;
    const plano = Array.isArray(estilo) ? Object.assign({}, ...estilo) : estilo;
    expect(plano.minHeight).toBeGreaterThanOrEqual(44);
  });
});
