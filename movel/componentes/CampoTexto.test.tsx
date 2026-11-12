import { fireEvent, render, screen } from "@testing-library/react-native";
import CampoTexto from "./CampoTexto";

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
});
