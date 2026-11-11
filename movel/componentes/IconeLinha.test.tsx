import { render, screen } from "@testing-library/react-native";
import { CONFIG_PADRAO } from "@partilhado/constants/configPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import IconeLinha from "./IconeLinha";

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
});
