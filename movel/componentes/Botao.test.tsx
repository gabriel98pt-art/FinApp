import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { claro, escuro } from "../tema";
import { fraseComDado, useIdiomaStore } from "../idioma/idioma";
import Botao, { type VarianteBotao } from "./Botao";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

const movimento = jest.requireMock("react-native-reanimated").reduzir as { valor: boolean };

/** Junta o estilo (matriz) de um nó. */
const estilo = (id: string) => {
  const p = screen.getByTestId(id);
  return Object.assign({}, ...[p.props.style].flat(3)) as Record<string, unknown>;
};

describe("Botao", () => {
  afterEach(async () => {
    movimento.valor = false;
    await act(async () => useTemaEscolhidoStore.setState({ tema: "terracota" }));
  });

  it("tem papel de botão, texto e dispara ao tocar", async () => {
    const aoTocar = jest.fn();
    await render(
      <Botao variante="primario" aoTocar={aoTocar}>
        Guardar
      </Botao>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Guardar" }));
    expect(aoTocar).toHaveBeenCalledTimes(1);
  });

  it("alvo de toque de pelo menos 44 (normal, grande e pequeno com hitSlop)", async () => {
    await render(
      <>
        <Botao variante="neutro" testID="normal">
          A
        </Botao>
        <Botao variante="neutro" tamanho="grande" testID="grande">
          B
        </Botao>
        <Botao variante="neutro" tamanho="pequeno" testID="pequeno">
          C
        </Botao>
      </>,
    );
    const altura = (id: string) => {
      const slop = screen.getByTestId(id).props.hitSlop ?? { top: 0, bottom: 0 };
      return (estilo(id).minHeight as number) + slop.top + slop.bottom;
    };
    expect(altura("normal")).toBe(44);
    expect(altura("grande")).toBe(52);
    expect(altura("pequeno")).toBeGreaterThanOrEqual(44);
    expect(estilo("pequeno").minHeight).toBe(34);
  });

  it("no Anel claro o primário usa o laranja profundo com contorno transparente; os outros estilos não levam contorno", async () => {
    useTemaEscolhidoStore.setState({ tema: "anel-claro" });
    await render(
      <>
        <Botao variante="primario" testID="p">
          Guardar
        </Botao>
        <Botao variante="neutro" testID="n">
          Cancelar
        </Botao>
      </>,
    );
    expect(estilo("p")).toMatchObject({
      backgroundColor: "#b4570a",
      borderWidth: 1,
      borderColor: "transparent",
    });
    expect(estilo("n").borderWidth).toBe(0);
  });

  it("selecionado chega ao leitor de ecrã", async () => {
    await render(
      <Botao variante="neutro" selecionado>
        Reembolso
      </Botao>,
    );
    expect(screen.getByRole("button", { name: "Reembolso", selected: true })).toBeTruthy();
  });

  it("grande ocupa a largura toda", async () => {
    await render(
      <Botao variante="primario" tamanho="grande" testID="g">
        Guardar
      </Botao>,
    );
    expect(estilo("g").width).toBe("100%");
  });

  it("a carregar: desativado, busy e não dispara", async () => {
    const aoTocar = jest.fn();
    await render(
      <Botao variante="primario" carregando aoTocar={aoTocar}>
        Registar
      </Botao>,
    );
    const botao = screen.getByRole("button");
    expect(botao).toBeBusy();
    expect(botao).toBeDisabled();
    await fireEvent.press(botao);
    expect(aoTocar).not.toHaveBeenCalled();
  });

  it("desativado não dispara e fica a meia opacidade", async () => {
    const aoTocar = jest.fn();
    await render(
      <Botao variante="perigo" desativado aoTocar={aoTocar} testID="b">
        Apagar
      </Botao>,
    );
    await fireEvent.press(screen.getByRole("button", { name: "Apagar" }));
    expect(aoTocar).not.toHaveBeenCalled();
    expect(estilo("b").opacity).toBe(0.5);
  });

  it("ao premir encolhe como o Toque; com movimento reduzido só baixa a opacidade", async () => {
    await render(
      <Botao variante="primario" testID="b">
        Guardar
      </Botao>,
    );
    await act(async () => fireEvent(screen.getByTestId("b"), "pressIn"));
    expect(estilo("b").transform).toEqual([{ scale: 0.97 }]);
    await act(async () => fireEvent(screen.getByTestId("b"), "pressOut"));
    expect(estilo("b").transform).toEqual([{ scale: 1 }]);
  });

  it("com movimento reduzido o desativado mantém a meia opacidade", async () => {
    movimento.valor = true;
    await render(
      <Botao variante="neutro" desativado testID="b">
        Guardar
      </Botao>,
    );
    expect(estilo("b").transform).toBeUndefined();
    expect(estilo("b").opacity).toBe(0.5);
  });

  it("só ícone usa o rótulo acessível e é redondo", async () => {
    await render(
      <Botao variante="fantasma" soIcone accessibilityLabel="Registar abastecimento" testID="i">
        <Text>+</Text>
      </Botao>,
    );
    expect(screen.getByRole("button", { name: "Registar abastecimento" })).toBeTruthy();
    expect(estilo("i").borderRadius).toBe(22);
    expect(estilo("i").minWidth).toBe(44);
  });

  it("cada estilo usa as cores do tema, em claro e em escuro", async () => {
    const casos: [VarianteBotao, "botao" | "superficie2" | "transparente"][] = [
      ["primario", "botao"],
      ["neutro", "superficie2"],
      ["fantasma", "transparente"],
    ];
    for (const [tema, cores] of [
      ["terracota", claro],
      ["terracota-escura", escuro],
    ] as const) {
      await act(async () => useTemaEscolhidoStore.setState({ tema }));
      for (const [v, fundo] of casos) {
        const { unmount } = await render(
          <Botao variante={v} testID="b">
            X
          </Botao>,
        );
        expect(estilo("b").backgroundColor).toBe(
          fundo === "transparente" ? "transparent" : cores[fundo],
        );
        await unmount();
      }
    }
  });

  it("o perigo é vermelho e o secundário usa o acento suave", async () => {
    await render(
      <>
        <Botao variante="perigo" testID="p">
          Apagar
        </Botao>
        <Botao variante="secundario" testID="s">
          Ver
        </Botao>
      </>,
    );
    expect(String(estilo("p").backgroundColor)).toMatch(/^rgba\(\d+, \d+, \d+, 0\.12\)$/);
    expect(String(estilo("s").backgroundColor)).toMatch(/^rgba\(\d+, \d+, \d+, 0\.14\)$/);
    expect(screen.getByText("Apagar")).toHaveStyle({ color: expect.stringMatching(/^#/) });
  });

  it("a carregar deixa o texto na árvore, invisível, a segurar a largura", async () => {
    await render(
      <Botao variante="primario" carregando>
        Registar
      </Botao>,
    );
    expect(screen.getByText("Registar", { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText("Registar").parent).toHaveStyle({ opacity: 0 });
  });

  it("rotuloLiteral: em PT-BR o nome acessível não volta a passar pelo adaptador (dados da pessoa)", async () => {
    useIdiomaStore.setState({ preferencia: "pt-BR" });
    await render(
      <>
        <Botao variante="neutro" accessibilityLabel="Guardar o ficheiro" testID="a">
          <Text>A</Text>
        </Botao>
        <Botao
          variante="neutro"
          rotuloLiteral
          accessibilityLabel={fraseComDado("Guardar o ficheiro {}", "Registo civil")}
          testID="b"
        >
          <Text>B</Text>
        </Botao>
      </>,
    );
    expect(screen.getByTestId("a").props.accessibilityLabel).toBe("Salvar o arquivo");
    expect(screen.getByTestId("b").props.accessibilityLabel).toBe("Salvar o arquivo Registo civil");
    useIdiomaStore.setState({ preferencia: "automatico" });
  });

  it("com `icone` aplica deslocamento óptico negativo proporcional à altura do botão", async () => {
    await render(
      <>
        <Botao variante="neutro" tamanho="pequeno" icone={<Text testID="ico-p">↑</Text>}>
          Importar
        </Botao>
        <Botao variante="primario" tamanho="normal" icone={<Text testID="ico-n">↑</Text>}>
          Confirmar
        </Botao>
      </>,
    );
    expect(screen.getByTestId("ico-p", { includeHiddenElements: true }).parent).toHaveStyle({
      marginLeft: -4,
    });
    expect(screen.getByTestId("ico-n", { includeHiddenElements: true }).parent).toHaveStyle({
      marginLeft: -6,
    });
  });
});
