import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { useIdiomaStore } from "../idioma/idioma";
import Texto from "./Texto";

afterEach(() => useIdiomaStore.setState({ preferencia: "automatico" }));

describe("Texto", () => {
  it("com PT-PT fica igual ao Text e repassa as props", async () => {
    useIdiomaStore.setState({ preferencia: "pt-PT" });
    await render(
      <Texto
        testID="t"
        accessibilityLabel="Guardar o ficheiro"
        numberOfLines={2}
        style={{ color: "red" }}
      >
        Guardar o ficheiro
      </Texto>,
    );
    const t = screen.getByTestId("t");
    expect(t.props.children).toBe("Guardar o ficheiro");
    expect(t.props.accessibilityLabel).toBe("Guardar o ficheiro");
    expect(t.props.numberOfLines).toBe(2);
    expect(screen.getByText("Guardar o ficheiro")).toBeTruthy();
  });

  it("com PT-BR adapta os filhos string, o nome acessível e deixa o resto", async () => {
    useIdiomaStore.setState({ preferencia: "pt-BR" });
    await render(
      <Texto testID="t" accessibilityLabel="Guardar o ficheiro">
        Guardar {3} <Text>ecrã</Text> ficheiros
      </Texto>,
    );
    const t = screen.getByTestId("t");
    expect(t.props.accessibilityLabel).toBe("Salvar o arquivo");
    // O Text de dentro não é adaptado (cada um decide o seu); as strings do próprio sim.
    expect(t.props.children[0]).toBe("Salvar ");
    expect(t.props.children[4]).toBe(" arquivos");
    expect(screen.getByText("ecrã")).toBeTruthy();
  });

  it("literal nunca adapta (dados da pessoa)", async () => {
    useIdiomaStore.setState({ preferencia: "pt-BR" });
    await render(<Texto literal>Registo civil</Texto>);
    expect(screen.getByText("Registo civil")).toBeTruthy();
  });

  it("muda na hora com o idioma", async () => {
    useIdiomaStore.setState({ preferencia: "pt-PT" });
    await render(<Texto>Registo</Texto>);
    expect(screen.getByText("Registo")).toBeTruthy();
    await (
      await import("@testing-library/react-native")
    ).act(async () => useIdiomaStore.setState({ preferencia: "pt-BR" }));
    expect(screen.getByText("Registro")).toBeTruthy();
  });
});
