import { render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import CategoriaBolha from "./CategoriaBolha";
import { letra } from "../tema";

const ver = { includeHiddenElements: true };

describe("CategoriaBolha", () => {
  beforeEach(() => {
    useCfgStore.setState({
      cfg: {
        ...CONFIG_PADRAO,
        categoriaCor: { Casa: "#112233" },
        categoriaIcone: { Casa: "home" },
      },
      carregado: true,
    });
  });

  it("sem ícone escolhido mostra a inicial do nome, nunca fica vazia", async () => {
    await render(<CategoriaBolha categoria="Wise" />);
    expect(screen.getByText("W", ver)).toBeTruthy();
  });

  it("com ícone escolhido não mostra a inicial e usa a cor escolhida", async () => {
    await render(<CategoriaBolha categoria="Casa" tamanho={40} />);
    expect(screen.queryByText("C", ver)).toBeNull();
    expect(screen.toJSON()).toMatchObject({
      props: { style: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#112233" } },
    });
  });

  it("é decorativa: escondida do leitor de ecrã", async () => {
    await render(<CategoriaBolha categoria="Wise" />);
    expect(screen.queryByText("W")).toBeNull();
  });

  it("a letra tem contraste com a cor de fundo (clara no escuro, escura no claro)", async () => {
    useCfgStore.setState({
      cfg: { ...CONFIG_PADRAO, categoriaCor: { Claro: "#ffff00", Escuro: "#101010" } },
      carregado: true,
    });
    await render(<CategoriaBolha categoria="Claro" />);
    expect(screen.getByText("C", ver)).toHaveStyle({ color: "#0f172a" });
    await render(<CategoriaBolha categoria="Escuro" />);
    expect(screen.getByText("E", ver)).toHaveStyle({ color: "#ffffff" });
  });

  it("a inicial não cresce com a letra do sistema (o círculo é fixo)", async () => {
    await render(<CategoriaBolha categoria="Wise" />);
    expect(screen.getByText("W", ver).props.allowFontScaling).toBe(false);
  });

  it("a letra é da escala: rótulo nos círculos de 28 ou mais, micro nos menores", async () => {
    await render(<CategoriaBolha categoria="Wise" tamanho={50} />);
    expect(screen.getByText("W", ver)).toHaveStyle({ fontSize: letra.rotulo });
    await render(<CategoriaBolha categoria="Wise" tamanho={24} />);
    expect(screen.getByText("W", ver)).toHaveStyle({ fontSize: letra.micro });
  });
});
