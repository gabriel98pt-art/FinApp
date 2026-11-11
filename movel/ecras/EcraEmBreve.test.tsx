import { render, screen } from "@testing-library/react-native";
import EcraEmBreve from "./EcraEmBreve";

describe("EcraEmBreve", () => {
  it("diz o nome do ecrã e que ele chega numa próxima fase", async () => {
    await render(<EcraEmBreve titulo="Cartões" />);
    expect(screen.getByRole("header", { name: "Cartões" })).toBeTruthy();
    expect(screen.getByText("Em breve")).toBeTruthy();
    expect(screen.getByText(/Cartões chega numa próxima fase/)).toBeTruthy();
  });
});
