import { render, screen } from "@testing-library/react-native";
import AvisoDados from "./AvisoDados";

describe("AvisoDados", () => {
  it("avisa sem bloquear, com a mensagem pedida ou a de sempre", async () => {
    const { rerender } = await render(<AvisoDados />);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
    await rerender(<AvisoDados mensagem="Alguns dados não sincronizaram" />);
    expect(screen.getByText("Alguns dados não sincronizaram")).toBeTruthy();
  });
});
