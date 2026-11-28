import * as Haptics from "expo-haptics";
import { vibrarAviso, vibrarLeve, vibrarSelecao, vibrarSucesso } from "./vibrar";

const selecao = jest.mocked(Haptics.selectionAsync);
const notificacao = jest.mocked(Haptics.notificationAsync);
const impacto = jest.mocked(Haptics.impactAsync);
const assentar = () => new Promise((r) => setTimeout(r, 0));

describe("vibrar", () => {
  it("cada função pede o tipo certo e devolve já (sem promessa)", () => {
    expect(vibrarSelecao()).toBeUndefined();
    expect(selecao).toHaveBeenCalledTimes(1);
    expect(vibrarSucesso()).toBeUndefined();
    expect(notificacao).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Success);
    expect(vibrarAviso()).toBeUndefined();
    expect(notificacao).toHaveBeenLastCalledWith(Haptics.NotificationFeedbackType.Warning);
    expect(notificacao).toHaveBeenCalledTimes(2);
    expect(vibrarLeve()).toBeUndefined();
    expect(impacto).toHaveBeenLastCalledWith(Haptics.ImpactFeedbackStyle.Light);
  });

  it.each([
    ["seleção", vibrarSelecao, selecao],
    ["sucesso", vibrarSucesso, notificacao],
    ["aviso", vibrarAviso, notificacao],
    ["leve", vibrarLeve, impacto],
  ])("%s: uma rejeição não lança e fica num aviso", async (_nome, vibrar, mock) => {
    const aviso = jest.spyOn(console, "warn").mockImplementation(() => {});
    mock.mockRejectedValueOnce(new Error("sem motor"));
    expect(() => vibrar()).not.toThrow();
    await assentar();
    expect(aviso).toHaveBeenCalledTimes(1);
    aviso.mockRestore();
  });
});
