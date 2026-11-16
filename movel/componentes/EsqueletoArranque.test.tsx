import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import EsqueletoArranque from "./EsqueletoArranque";

const metricas = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

describe("EsqueletoArranque", () => {
  it("mostra o cartão grande e três linhas, anunciado como a carregar", async () => {
    await render(
      <SafeAreaProvider initialMetrics={metricas}>
        <EsqueletoArranque />
      </SafeAreaProvider>,
    );
    expect(screen.getByTestId("esqueleto-arranque")).toBeTruthy();
    expect(screen.getAllByTestId("esqueleto-linha")).toHaveLength(3);
    expect(screen.getByLabelText("A carregar a app…")).toBeTruthy();
  });
});
