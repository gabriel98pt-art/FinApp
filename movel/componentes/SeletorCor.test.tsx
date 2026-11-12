import { fireEvent, render, screen } from "@testing-library/react-native";
import { CORES_GRELHA, CORES_GRELHA_FONTE } from "@partilhado/utils/dados/montarDefinicoes";
import SeletorCor from "./SeletorCor";
import { BOTAO_DE_COR } from "./nomesAcessiveisDeTeste";
import { nomeDaCor } from "./nomesAcessiveis";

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

  it("com `cores` oferece essa grelha (as fontes de receita têm o verde à frente)", async () => {
    const { aoEscolher } = await abrir({ cores: CORES_GRELHA_FONTE });
    const nomes = screen
      .getAllByRole("button", { name: BOTAO_DE_COR })
      .map((b) => b.props.accessibilityLabel);
    expect(nomes).toEqual(CORES_GRELHA_FONTE.map((c) => `Cor ${nomeDaCor(c)}`));
    expect(nomes).toHaveLength(CORES_GRELHA.length + 1);
    await fireEvent.press(
      screen.getByRole("button", { name: `Cor ${nomeDaCor(CORES_GRELHA_FONTE[0])}` }),
    );
    expect(aoEscolher).toHaveBeenCalledWith(CORES_GRELHA_FONTE[0]);
  });

  it("tem uma cor por cada cor da grelha, pela mesma ordem, e «Cor automática»", async () => {
    await abrir();
    const nomes = screen
      .getAllByRole("button", { name: BOTAO_DE_COR })
      .map((b) => b.props.accessibilityLabel);
    expect(nomes).toEqual(CORES_GRELHA.map((c) => `Cor ${nomeDaCor(c)}`));
    expect(screen.getByRole("button", { name: "Cor automática" })).toBeTruthy();
  });

  it("tocar numa cor devolve-a; «Cor automática» devolve null", async () => {
    const { aoEscolher } = await abrir();
    await fireEvent.press(screen.getByRole("button", { name: "Cor vermelho" }));
    expect(aoEscolher).toHaveBeenLastCalledWith("#ef4444");
    await fireEvent.press(screen.getByRole("button", { name: "Cor automática" }));
    expect(aoEscolher).toHaveBeenLastCalledWith(null);
  });

  it("só a cor ativa fica selecionada e leva marca; uma escura leva a marca clara", async () => {
    await abrir({ valor: "#0f172a" });
    expect(
      screen.getByRole("button", { name: "Cor cinzento quase preto" }).props.accessibilityState,
    ).toEqual({
      selected: true,
    });
    expect(screen.getByRole("button", { name: "Cor vermelho" }).props.accessibilityState).toEqual({
      selected: false,
    });
    const marca = screen.getByTestId("cor-marca", { hidden: true });
    expect(marca.props.stroke).toBe("#ffffff");
  });

  it("uma cor em uso por outra categoria avisa no nome e leva pontinho, mas escolhe-se", async () => {
    const { aoEscolher } = await abrir({ valor: "#ef4444", coresEmUso: ["#f97316", "#ef4444"] });
    const emUso = screen.getByRole("button", { name: "Cor laranja, já usada por outra categoria" });
    expect(screen.getAllByTestId("cor-em-uso")).toHaveLength(1);
    // A cor ativa não se avisa a si própria.
    expect(screen.getByRole("button", { name: "Cor vermelho" })).toBeTruthy();
    await fireEvent.press(emUso);
    expect(aoEscolher).toHaveBeenCalledWith("#f97316");
  });

  it("cada cor tem um alvo de pelo menos 44", async () => {
    await abrir();
    const estilo = screen.getByRole("button", { name: "Cor vermelho" }).props.style;
    const plano = Array.isArray(estilo) ? Object.assign({}, ...estilo) : estilo;
    expect(plano.minHeight).toBeGreaterThanOrEqual(44);
  });

  describe("com `corDeFundo` (as Cores do aplicativo)", () => {
    const escuros = ["#2a201a", "#332820"];

    it("desliga as cores que reprovam o contraste contra algum dos fundos e avisa no nome", async () => {
      const { aoEscolher } = await abrir({ corDeFundo: escuros });
      // #ef4444 dá 3,81 contra o fundo do cartão escuro; #f97316 dá 5,11.
      const reprovada = screen.getByRole("button", {
        name: "Cor vermelho, contraste insuficiente",
      });
      expect(reprovada.props.accessibilityState).toMatchObject({ disabled: true });
      await fireEvent.press(reprovada);
      expect(aoEscolher).not.toHaveBeenCalled();
      const boa = screen.getByRole("button", { name: "Cor laranja" });
      expect(boa.props.accessibilityState).not.toMatchObject({ disabled: true });
      await fireEvent.press(boa);
      expect(aoEscolher).toHaveBeenCalledWith("#f97316");
    });

    it("não tira nenhuma cor da grelha: as 27 continuam lá, 10 delas escolhíveis no escuro", async () => {
      await abrir({ corDeFundo: escuros });
      const todas = screen.getAllByRole("button", { name: BOTAO_DE_COR });
      expect(todas).toHaveLength(CORES_GRELHA.length);
      expect(todas.filter((b) => b.props.accessibilityState.disabled !== true)).toHaveLength(10);
    });

    it("reprova se falhar contra UM dos fundos, mesmo que passe no outro", async () => {
      // #f97316 passa contra o escuro e falha contra o branco.
      await abrir({ corDeFundo: ["#2a201a", "#ffffff"] });
      expect(
        screen.getByRole("button", { name: "Cor laranja, contraste insuficiente" }),
      ).toBeTruthy();
    });

    it("«Cor automática» escolhe-se sempre", async () => {
      const { aoEscolher } = await abrir({ corDeFundo: escuros });
      await fireEvent.press(screen.getByRole("button", { name: "Cor automática" }));
      expect(aoEscolher).toHaveBeenCalledWith(null);
    });

    it("sem `corDeFundo` nenhuma cor é desligada (as categorias, como sempre)", async () => {
      await abrir();
      for (const b of screen.getAllByRole("button", { name: BOTAO_DE_COR }))
        expect(b.props.accessibilityState.disabled).toBeUndefined();
    });
  });
});
