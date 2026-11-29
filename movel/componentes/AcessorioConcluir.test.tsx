import { Keyboard, Platform, StyleSheet } from "react-native";
import { fireEvent, render, screen } from "@testing-library/react-native";
import CampoMoeda from "./CampoMoeda";
import CampoTexto from "./CampoTexto";

const SO_ORIGINAL = Platform.OS;
afterEach(() => {
  Platform.OS = SO_ORIGINAL;
  jest.restoreAllMocks();
});

describe("barra Concluir do teclado numérico (iOS)", () => {
  it("o CampoMoeda liga o acessório e «Concluir» fecha o teclado", async () => {
    Platform.OS = "ios";
    const fechar = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    await render(<CampoMoeda valor={null} aoMudar={() => {}} accessibilityLabel="Valor" />);
    expect(screen.getByLabelText("Valor").props.inputAccessoryViewID).toMatch(/^concluir-/);
    await fireEvent.press(screen.getByLabelText("Concluir e fechar o teclado"));
    expect(fechar).toHaveBeenCalledTimes(1);
  });

  it("a peça da barra não apanha os toques do campo (senão o teclado não abria)", async () => {
    Platform.OS = "ios";
    await render(<CampoMoeda valor={null} aoMudar={() => {}} accessibilityLabel="Valor" />);
    let peca = screen.getByLabelText("Concluir e fechar o teclado").parent;
    while (peca && peca.type !== "RCTInputAccessoryView") peca = peca.parent;
    expect(StyleSheet.flatten(peca?.props.style)).toMatchObject({ pointerEvents: "box-none" });
  });

  it("o CampoTexto só liga a barra com teclado numérico", async () => {
    Platform.OS = "ios";
    await render(
      <>
        <CampoTexto rotulo="Dia" keyboardType="number-pad" />
        <CampoTexto rotulo="Nome" />
      </>,
    );
    expect(screen.getByLabelText("Dia").props.inputAccessoryViewID).toMatch(/^concluir-/);
    expect(screen.getByLabelText("Nome").props.inputAccessoryViewID).toBeUndefined();
  });

  it("no Android não há barra (o teclado já traz a tecla)", async () => {
    Platform.OS = "android";
    await render(<CampoMoeda valor={null} aoMudar={() => {}} accessibilityLabel="Valor" />);
    expect(screen.getByLabelText("Valor").props.inputAccessoryViewID).toBeUndefined();
    expect(screen.queryByLabelText("Concluir e fechar o teclado")).toBeNull();
  });
});
