import { fireEvent, render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { espaco } from "../tema";
import Pagina from "./Pagina";
import { useTopoStore } from "./topoEstado";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";

// Foco simulado: cada página tem o seu, como numa pilha com a Caixa por cima das Definições.
const mockFoco: Record<string, boolean> = {};
jest.mock("expo-router", () => {
  const { useEffect } = jest.requireActual("react");
  return {
    router: {},
    useFocusEffect: (efeito: () => void | (() => void)) => {
      const foco = mockFoco.atual;
      useEffect(() => (foco ? efeito() : undefined), [efeito, foco]);
    },
  };
});

const rolar = (id: string, y: number) =>
  fireEvent.scroll(screen.getByTestId(id), { nativeEvent: { contentOffset: { y } } });

describe("Pagina e o vidro do topo", () => {
  beforeEach(() => useTopoStore.setState({ altura: 0, rolado: false }));
  const pagina = (id: string) => <Pagina titulo={id} testID={id} />;

  it("voltar da Caixa às Definições roladas repõe o vidro (o estado é do ecrã em foco)", async () => {
    mockFoco.atual = true;
    const { rerender } = await render(pagina("def"));
    await rolar("def", 100);
    mockFoco.atual = false; // a Caixa abre por cima e desliga o vidro
    await rerender(pagina("def"));
    useTopoStore.getState().definirRolado(false);
    mockFoco.atual = true; // volta
    await rerender(pagina("def"));
    expect(useTopoStore.getState().rolado).toBe(true);
  });

  it("abrir a Caixa a partir de Definições roladas não deixa vidro no topo da Caixa", async () => {
    useTopoStore.setState({ rolado: true }); // deixado pelas Definições
    mockFoco.atual = true;
    await render(pagina("caixa"));
    expect(useTopoStore.getState().rolado).toBe(false);
  });

  it("uma página sem foco não escreve no topo ao rolar", async () => {
    mockFoco.atual = false;
    await render(pagina("caixa"));
    await rolar("caixa", 300);
    expect(useTopoStore.getState().rolado).toBe(false);
  });
});

describe("Pagina", () => {
  beforeEach(() => {
    mockFoco.atual = true;
  });
  it("mostra o título como cabeçalho, a ação e o conteúdo", async () => {
    await render(
      <Pagina titulo="Despesas" acao={<Text>Seletor de mês</Text>}>
        <Text>Conteúdo</Text>
      </Pagina>,
    );
    expect(screen.getByRole("header")).toHaveTextContent("Despesas");
    expect(screen.getByText("Seletor de mês")).toBeTruthy();
    expect(screen.getByText("Conteúdo")).toBeTruthy();
  });

  it("com o título escondido, a ação fica logo no topo, sem margem extra", async () => {
    await render(<Pagina titulo="Análise" acao={<Text>Seletor</Text>} />);
    let no = screen.getByText("Seletor").parent;
    while (no && no.props.style?.marginTop === undefined) no = no.parent;
    expect(no).toBeNull();
  });

  it("sem ação nem título à vista, o título escondido não ocupa vaga na coluna", async () => {
    await render(<Pagina titulo="Início" testID="p" />);
    // É filho direto da coluna (absoluto), sem embrulho que pague o espaço entre secções.
    expect(screen.getByRole("header").parent?.parent?.props.testID).toBe("p");
    expect(screen.getByTestId("p").props.contentContainerStyle[0]).toMatchObject({
      paddingTop: espaco.bloco,
    });
  });

  it("por omissão o título fica escondido à vista mas deixado ao leitor de ecrã", async () => {
    await render(<Pagina titulo="Início" />);
    const titulo = screen.getByRole("header");
    expect(titulo).toHaveTextContent("Início");
    expect(titulo).toHaveStyle({ opacity: 0, width: 1, height: 1 });
  });

  it("título grande à vista, com margem lateral de 16", async () => {
    await render(<Pagina titulo="Receitas" tituloVisivel testID="p" />);
    expect(screen.getByRole("header")).toHaveStyle({ fontSize: 34, fontWeight: "700" });
    const rolagem = screen.getByTestId("p");
    expect(rolagem.props.contentContainerStyle[0]).toMatchObject({ padding: 16, gap: 16 });
  });

  it("o título tem o teto de escala do cromo (senão parte-se a meio da palavra com a letra no máximo)", async () => {
    await render(<Pagina titulo="Receitas" tituloVisivel />);
    expect(screen.getByRole("header")).toHaveProp("maxFontSizeMultiplier", ESCALA_MAXIMA_CROMO);
  });
});
