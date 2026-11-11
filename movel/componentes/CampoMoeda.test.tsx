import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { Cents } from "@partilhado/types";
import CampoMoeda from "./CampoMoeda";

function Controlado({
  inicial = null,
  ...resto
}: {
  inicial?: Cents | null;
  zeroVisivel?: boolean;
}) {
  const [valor, setValor] = useState<Cents | null>(inicial);
  return <CampoMoeda valor={valor} aoMudar={setValor} accessibilityLabel="Valor" {...resto} />;
}

const campo = () => screen.getByLabelText("Valor");

describe("CampoMoeda", () => {
  it("mostra o valor em cêntimos formatado (1.234,56)", async () => {
    await render(<Controlado inicial={123456} />);
    expect(campo()).toHaveDisplayValue("1.234,56");
  });

  it("vazio mostra o placeholder; com zeroVisivel mostra 0,00", async () => {
    await render(<Controlado />);
    expect(campo()).toHaveDisplayValue("");
    expect(screen.getByPlaceholderText("0,00")).toBe(campo());
    await render(<Controlado zeroVisivel />);
    expect(campo()).toHaveDisplayValue("0,00");
  });

  it("os dígitos entram pela direita (1, 2, 3 dá 0,01, 0,12, 1,23)", async () => {
    await render(<Controlado />);
    await fireEvent.changeText(campo(), "1");
    expect(campo()).toHaveDisplayValue("0,01");
    await fireEvent.changeText(campo(), "0,012");
    expect(campo()).toHaveDisplayValue("0,12");
    await fireEvent.changeText(campo(), "0,123");
    expect(campo()).toHaveDisplayValue("1,23");
  });

  it("apagar tira o último dígito e esvazia no fim", async () => {
    await render(<Controlado inicial={123} />);
    await fireEvent.changeText(campo(), "1,2");
    expect(campo()).toHaveDisplayValue("0,12");
    await fireEvent.changeText(campo(), "");
    expect(campo()).toHaveDisplayValue("");
  });

  it("colar interpreta o texto", async () => {
    await render(<Controlado />);
    await fireEvent.changeText(campo(), "€ 25,90");
    expect(campo()).toHaveDisplayValue("25,90");
  });

  it("devolve cêntimos inteiros a quem escuta", async () => {
    const aoMudar = jest.fn();
    await render(<CampoMoeda valor={null} aoMudar={aoMudar} accessibilityLabel="Valor" />);
    await fireEvent.changeText(campo(), "1.234,56");
    expect(aoMudar).toHaveBeenCalledWith(123456);
    expect(Number.isInteger(aoMudar.mock.calls[0][0])).toBe(true);
  });

  it("o cursor fica sempre no fim e o teclado é só de números", async () => {
    await render(<Controlado inicial={123456} />);
    expect(campo().props.selection).toEqual({ start: 8, end: 8 });
    expect(campo().props.keyboardType).toBe("number-pad");
  });

  it("desativado não é editável e o estado chega à acessibilidade", async () => {
    await render(<CampoMoeda valor={500} aoMudar={() => {}} disabled accessibilityLabel="Valor" />);
    expect(campo().props.editable).toBe(false);
    expect(campo()).toBeDisabled();
  });

  it("avisa ao sair do campo", async () => {
    const aoSair = jest.fn();
    await render(
      <CampoMoeda
        valor={500}
        aoMudar={() => {}}
        aoSairDoCampo={aoSair}
        accessibilityLabel="Valor"
      />,
    );
    await fireEvent(campo(), "blur");
    expect(aoSair).toHaveBeenCalledTimes(1);
  });
});
