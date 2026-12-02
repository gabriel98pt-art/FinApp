import { render, screen } from "@testing-library/react-native";
import { escuro } from "../tema";
import { comOpacidade } from "./base";
import ChipVariacao from "./ChipVariacao";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota escuro (`escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota-escura" }));

const estilo = (nome: string) => {
  const no = screen.getByLabelText(nome);
  return no.props.style as { backgroundColor: string };
};

// Os testes correm no tema escuro (o do aparelho de teste).
describe("ChipVariacao", () => {
  it("sem base de comparação não desenha nada", async () => {
    await render(<ChipVariacao sentido={null} texto="" pior={null} />);
    expect(screen.toJSON()).toBeNull();
  });

  it("pior e melhor ficam no mesmo cinza calmo: a seta mostra o lado e o leitor diz o veredicto", async () => {
    await render(<ChipVariacao sentido={1} texto="24%" pior />);
    expect(screen.getByText("▲ 24%")).toBeTruthy();
    expect(estilo("24% acima da média, pior").backgroundColor).toBe(
      comOpacidade(escuro.textoSuave, 0.14),
    );
    await screen.unmount();
    await render(<ChipVariacao sentido={-1} texto="19%" pior={false} />);
    expect(screen.getByText("▼ 19%")).toBeTruthy();
    expect(estilo("19% abaixo da média, melhor").backgroundColor).toBe(
      comOpacidade(escuro.textoSuave, 0.14),
    );
  });

  it("sem veredicto é cinza; igual à média não leva seta", async () => {
    await render(<ChipVariacao sentido={0} texto="€ 0" pior={null} />);
    expect(screen.getByText("€ 0")).toBeTruthy();
    expect(estilo("igual à média").backgroundColor).toBe(comOpacidade(escuro.textoSuave, 0.14));
  });

  it("o leitor de ecrã usa o texto lido (modo discreto)", async () => {
    await render(<ChipVariacao sentido={1} texto="••••" textoLido="valor oculto" pior />);
    expect(screen.getByText("▲ ••••")).toBeTruthy();
    expect(screen.getByLabelText("valor oculto acima da média, pior")).toBeTruthy();
  });

  it("a altura é um mínimo: com letra grande o chip cresce em vez de cortar o texto", async () => {
    await render(<ChipVariacao sentido={1} texto="€ 1.205" pior />);
    const chip = screen.getByLabelText(/acima da média/);
    expect(chip).toHaveStyle({ minHeight: 22 });
    expect(chip).not.toHaveStyle({ height: 22 });
  });
});
