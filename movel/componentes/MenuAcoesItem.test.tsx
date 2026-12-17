import { Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import MenuAcoesItem from "./MenuAcoesItem";
import { vibrarLeve } from "./vibrar";

jest.mock("./vibrar", () => ({ vibrarLeve: jest.fn() }));

// O sistema avisa que a folha saiu de vez com `onDisappear`; aqui captura-se a prop.
let aoFicarFechada: (() => void) | undefined;
// Prefixo `mock`: o jest só deixa a fábrica do mock ler variáveis assim chamadas.
let mockBarraFecho = false;
jest.mock("./BottomSheet", () => {
  const { View, Text, Pressable } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada: () => void;
      aoVoltar?: () => void;
      rotuloVoltar?: string;
      temAlteracoes?: boolean;
    }) => {
      aoFicarFechada = props.aoFicarFechada;
      mockBarraFecho = props.temAlteracoes === true;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.aoVoltar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.rotuloVoltar}
              onPress={props.aoVoltar}
            />
          ) : null}
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("./EcraSobreposto", () => {
  const { View, Text, Pressable } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada: () => void;
      aoVoltar?: () => void;
      rotuloVoltar?: string;
      temAlteracoes?: boolean;
    }) => {
      aoFicarFechada = props.aoFicarFechada;
      mockBarraFecho = props.temAlteracoes === true;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.aoVoltar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.rotuloVoltar}
              onPress={props.aoVoltar}
            />
          ) : null}
          {props.children as never}
        </View>
      ) : null;
    },
  };
});
jest.mock("./PainelFlutuante", () => {
  const { View, Text, Pressable } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: (props: {
      aberta: boolean;
      titulo: string;
      children: unknown;
      aoFicarFechada: () => void;
      aoVoltar?: () => void;
      rotuloVoltar?: string;
      temAlteracoes?: boolean;
    }) => {
      aoFicarFechada = props.aoFicarFechada;
      mockBarraFecho = props.temAlteracoes === true;
      return props.aberta ? (
        <View>
          <Text accessibilityRole="header">{props.titulo}</Text>
          {props.aoVoltar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={props.rotuloVoltar}
              onPress={props.aoVoltar}
            />
          ) : null}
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

  it("reaberto antes de a folha sair, a ação escolhida antes não corre por cima do menu", async () => {
    const { aoApagar, ecra } = montar();
    const { rerender } = await ecra;
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    const menu = (aberta: boolean) => (
      <MenuAcoesItem
        aberta={aberta}
        aoFechar={jest.fn()}
        titulo="Continente"
        acoes={[{ rotulo: "Apagar", Icone: Trash2, aoTocar: aoApagar, tom: "perigo" }]}
      />
    );
    await rerender(menu(false));
    await rerender(menu(true));
    aoFicarFechada?.();
    expect(aoApagar).not.toHaveBeenCalled();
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

  describe("passo dentro da mesma folha", () => {
    const aoRenomear = jest.fn();
    let fecharDoPasso: (() => void) | undefined;
    let alterarDoPasso: ((alterado: boolean) => void) | undefined;
    const passo = {
      titulo: "Renomear Continente",
      corpo: (p: { aoFechar: () => void; aoAlterar: (a: boolean) => void }) => {
        fecharDoPasso = p.aoFechar;
        alterarDoPasso = p.aoAlterar;
        return <Text>Formulário</Text>;
      },
    };
    function montarComPasso() {
      const aoFechar = jest.fn();
      const ecra = render(
        <MenuAcoesItem
          aberta
          aoFechar={aoFechar}
          titulo="Continente"
          acoes={[
            { rotulo: "Renomear", Icone: Pencil, passo },
            { rotulo: "Apagar", Icone: Trash2, aoTocar: aoRenomear, tom: "perigo" },
          ]}
        />,
      );
      return { aoFechar, ecra };
    }

    it("tocar numa ação com passo mostra o passo no lugar da lista, sem fechar nem correr nada", async () => {
      const { aoFechar, ecra } = montarComPasso();
      await ecra;
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      expect(screen.getByRole("header")).toHaveTextContent("Renomear Continente");
      expect(screen.getByText("Formulário")).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Apagar" })).toBeNull();
      expect(aoFechar).not.toHaveBeenCalled();
      expect(aoRenomear).not.toHaveBeenCalled();
    });

    it("o título do passo fixa-se ao escolhê-lo, mesmo que o nome mude (gravar um Renomear)", async () => {
      const { ecra } = montarComPasso();
      const { rerender } = await ecra;
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      await rerender(
        <MenuAcoesItem
          aberta
          aoFechar={jest.fn()}
          titulo="Continente"
          acoes={[
            {
              rotulo: "Renomear",
              Icone: Pencil,
              passo: { ...passo, titulo: "Renomear Continente Novo" },
            },
          ]}
        />,
      );
      expect(screen.getByRole("header")).toHaveTextContent("Renomear Continente");
      expect(screen.getByRole("header")).not.toHaveTextContent("Novo");
    });

    it("a seta «Voltar ao menu» devolve a lista e o título do menu", async () => {
      await montarComPasso().ecra;
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      await fireEvent.press(screen.getByRole("button", { name: "Voltar ao menu" }));
      expect(screen.getByRole("header")).toHaveTextContent("Continente");
      expect(screen.queryByText("Formulário")).toBeNull();
      expect(screen.getByRole("button", { name: "Apagar" })).toBeTruthy();
      // No menu não há seta.
      expect(screen.queryByRole("button", { name: "Voltar ao menu" })).toBeNull();
    });

    it("o passo fecha a folha toda pelo aoFechar que recebe", async () => {
      const { aoFechar, ecra } = montarComPasso();
      await ecra;
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      fecharDoPasso?.();
      expect(aoFechar).toHaveBeenCalledTimes(1);
    });

    it("com texto por gravar no passo, o fecho por arrasto fica barrado; no menu não", async () => {
      await montarComPasso().ecra;
      expect(mockBarraFecho).toBe(false);
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      expect(mockBarraFecho).toBe(false);
      await fireEvent.press(screen.getByRole("button", { name: "Voltar ao menu" }));
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      await act(async () => alterarDoPasso?.(true));
      expect(mockBarraFecho).toBe(true);
    });

    it("quando a folha acaba de sair, o menu recomeça na lista (não no passo)", async () => {
      const { ecra } = montarComPasso();
      const { rerender } = await ecra;
      await fireEvent.press(screen.getByRole("button", { name: "Renomear" }));
      await act(async () => aoFicarFechada?.());
      await rerender(
        <MenuAcoesItem
          aberta
          aoFechar={jest.fn()}
          titulo="Continente"
          acoes={[{ rotulo: "Renomear", Icone: Pencil, passo }]}
        />,
      );
      expect(screen.getByRole("header")).toHaveTextContent("Continente");
      expect(screen.getByRole("button", { name: "Renomear" })).toBeTruthy();
    });
  });
});
