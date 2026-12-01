import { render, screen } from "@testing-library/react-native";
import { icones } from "../tema";
import LogoGoogle from "./LogoGoogle";

describe("LogoGoogle", () => {
  it("é decorativo e, por omissão, tem o tamanho grande dos ícones", async () => {
    await render(<LogoGoogle />);
    const logo = screen.getByTestId("LogoGoogle", { includeHiddenElements: true });
    expect(logo.props.accessibilityElementsHidden).toBe(true);
    expect(logo.props.width).toBe(icones.grande);
  });

  it("aceita outro tamanho", async () => {
    await render(<LogoGoogle tamanho={24} />);
    expect(screen.getByTestId("LogoGoogle", { includeHiddenElements: true }).props.width).toBe(24);
  });
});
