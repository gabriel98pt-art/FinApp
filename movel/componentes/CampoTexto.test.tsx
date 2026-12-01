import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { claro, escuro } from "../tema";
import CampoTexto from "./CampoTexto";
import { useTemaEscolhidoStore } from "../temaEscolhido";

// Estes testes medem as cores do Terracota (`claro` e `escuro`); o tema de omissão é o Anel laranja.
beforeEach(() => useTemaEscolhidoStore.setState({ tema: "terracota" }));

describe("CampoTexto", () => {
  it("mostra o rótulo e passa o texto escrito a quem o usa", async () => {
    const aoMudar = jest.fn();
    await render(<CampoTexto rotulo="Nome" value="" onChangeText={aoMudar} />);
    expect(screen.getByText("Nome")).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText("Nome"), "Ana");
    expect(aoMudar).toHaveBeenCalledWith("Ana");
  });

  it("deixa passar o teclado numérico e o `onEndEditing` (os dias da fatura gravam ao sair)", async () => {
    const aoSair = jest.fn();
    await render(
      <CampoTexto
        rotulo="Dia"
        value="5"
        onChangeText={() => {}}
        keyboardType="number-pad"
        onEndEditing={aoSair}
      />,
    );
    const campo = screen.getByLabelText("Dia");
    expect(campo.props.keyboardType).toBe("number-pad");
    await fireEvent(campo, "endEditing", { nativeEvent: { text: "5" } });
    expect(aoSair).toHaveBeenCalledTimes(1);
  });

  it("o nome para o leitor de ecrã pode ser diferente do rótulo à vista", async () => {
    await render(
      <CampoTexto
        rotulo="Senha"
        accessibilityLabel="Senha para apagar a conta"
        value=""
        onChangeText={() => {}}
      />,
    );
    expect(screen.getByText("Senha")).toBeTruthy();
    expect(screen.getByLabelText("Senha para apagar a conta")).toBeTruthy();
    expect(screen.queryByLabelText("Senha")).toBeNull();
  });

  it("campo de senha: o olho mostra e volta a esconder o que se escreveu", async () => {
    await render(<CampoTexto rotulo="Senha" value="x" onChangeText={() => {}} secureTextEntry />);
    expect(screen.getByLabelText("Senha").props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByLabelText("Mostrar senha"));
    expect(screen.getByLabelText("Senha").props.secureTextEntry).toBe(false);
    await fireEvent.press(screen.getByLabelText("Esconder senha"));
    expect(screen.getByLabelText("Senha").props.secureTextEntry).toBe(true);
  });

  it("campo sem senha não tem olho", async () => {
    await render(<CampoTexto rotulo="Nome" value="" onChangeText={() => {}} />);
    expect(screen.queryByLabelText("Mostrar senha")).toBeNull();
  });

  it("com erro diz o que está mal por baixo, pinta a borda e o leitor de ecrã ouve-o", async () => {
    await render(
      <CampoTexto rotulo="Nome" value="" onChangeText={() => {}} erro="Nome obrigatório." />,
    );
    const campo = screen.getByLabelText("Nome");
    expect(screen.getByRole("alert")).toHaveTextContent("Nome obrigatório.");
    expect(campo.props.accessibilityHint).toBe("Nome obrigatório.");
    expect([claro.vermelho, escuro.vermelho]).toContain(
      StyleSheet.flatten(campo.props.style).borderColor,
    );
  });

  it("sem erro não há texto de erro", async () => {
    await render(<CampoTexto rotulo="Nome" value="" onChangeText={() => {}} />);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByLabelText("Nome").props.accessibilityHint).toBeUndefined();
  });
});
