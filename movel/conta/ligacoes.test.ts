import { Linking } from "react-native";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { abrirPrivacidade, abrirSuporte, URL_PRIVACIDADE, URL_SUPORTE } from "./ligacoes";

jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));

describe("ligacoes", () => {
  afterEach(() => jest.restoreAllMocks());

  it("abre as páginas públicas", () => {
    const abrir = jest.spyOn(Linking, "openURL").mockResolvedValue();
    abrirPrivacidade();
    abrirSuporte();
    expect(abrir).toHaveBeenCalledWith(URL_PRIVACIDADE);
    expect(abrir).toHaveBeenCalledWith(URL_SUPORTE);
  });

  it("avisa quando não consegue abrir", async () => {
    jest.spyOn(Linking, "openURL").mockRejectedValue(new Error("sem navegador"));
    abrirSuporte();
    await new Promise((r) => setTimeout(r, 0));
    expect(mostrarToast).toHaveBeenCalledWith("Não foi possível abrir a ajuda.");
  });
});
