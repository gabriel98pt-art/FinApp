import { render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { PALETA_CATEGORIA } from "@partilhado/utils/interface/coresCategoria";
import { razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { claro, escuro } from "../tema";
import IconeLinha, { coresDoIconeDaCategoria, corComContraste } from "./IconeLinha";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

describe("IconeLinha", () => {
  beforeEach(() => {
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, categoriaIcone: { Casa: "home" } },
      carregado: true,
    });
  });

  it("é decorativo: escondido do leitor de ecrã", async () => {
    await render(<IconeLinha categoria="Casa" entrada={false} />);
    expect(screen.toJSON()).toMatchObject({ props: { accessibilityElementsHidden: true } });
  });

  it("tem 32 de lado, com ou sem categoria", async () => {
    await render(<IconeLinha entrada />);
    expect(screen.toJSON()).toMatchObject({ props: { style: { width: 32, height: 32 } } });
  });

  it("com categoria, o quadrado leva a cor dela a 15 %", async () => {
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, categoriaCor: { Casa: "#3b82f6" } },
      carregado: true,
    });
    await render(<IconeLinha categoria="Casa" entrada={false} />);
    expect(screen.toJSON()).not.toMatchObject({
      props: { style: { backgroundColor: escuro.superficie2 } },
    });
  });

  it("sem categoria fica o cinzento neutro", async () => {
    await render(<IconeLinha entrada={false} />);
    // O tema nos testes é o escuro (aparelho sem preferência no ambiente do jest).
    expect(screen.toJSON()).toMatchObject({
      props: { style: { backgroundColor: escuro.superficie2 } },
    });
  });

  it("o ícone dá 3:1 sobre o fundo suave em toda a paleta, nos dois temas", () => {
    for (const t of [claro, escuro]) {
      for (const cor of PALETA_CATEGORIA) {
        const { fundo, icone } = coresDoIconeDaCategoria(cor, t.superficie, t.texto);
        expect(razaoContraste(icone, fundo)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("a barra da categoria dá 3:1 sobre a calha em toda a paleta, nos dois temas (Gate 2)", () => {
    for (const t of [claro, escuro]) {
      for (const cor of PALETA_CATEGORIA) {
        expect(
          razaoContraste(corComContraste(cor, t.superficie2, t.texto), t.superficie2),
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("uma cor que já dá contraste fica cheia", () => {
    expect(coresDoIconeDaCategoria("#1d4ed8", claro.superficie, claro.texto).icone).toBe("#1d4ed8");
  });
});
