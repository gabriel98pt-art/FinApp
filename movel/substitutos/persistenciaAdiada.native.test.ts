// A fila adiada do MMKV tem de ser escrita quando a app vai para segundo plano: é a única
// altura em que o iOS pode matar o processo sem aviso (o `visibilitychange` da web).
import { AppState } from "react-native";
import { createMMKV } from "react-native-mmkv";
import { persistenciaAdiada, storageDosEspelhos } from "./persistenciaAdiada.native";

jest.mock("react-native-mmkv", () => ({
  createMMKV: jest.fn(() => {
    const mapa = new Map<string, string>();
    return {
      set: (k: string, v: string) => void mapa.set(k, v),
      getString: (k: string) => mapa.get(k),
      remove: (k: string) => mapa.delete(k),
    };
  }),
}));
jest.mock("react-native", () => ({
  AppState: { addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

// Lidos já, antes de qualquer teste: o módulo regista tudo uma só vez, ao ser importado.
const [evento, ouvinte] = jest.mocked(AppState.addEventListener).mock.calls[0];
const disco = jest.mocked(createMMKV).mock.results[0].value as {
  getString: (k: string) => string | undefined;
};
const mudarEstado = (estado: "active" | "inactive" | "background") => ouvinte(estado);

describe("persistenciaAdiada.native", () => {
  it("regista um ouvinte da mudança de estado e usa o armazém dos espelhos", () => {
    expect(evento).toBe("change");
    expect(createMMKV).toHaveBeenCalledWith({ id: "finapp-stores" });
    expect(persistenciaAdiada).toBeDefined();
  });

  it("grava a fila ao ir para segundo plano, antes de o temporizador correr", () => {
    storageDosEspelhos.setItem("finapp-x", "1");
    expect(disco.getString("finapp-x")).toBeUndefined();
    mudarEstado("background");
    expect(disco.getString("finapp-x")).toBe("1");
  });

  it("`inactive` (o seletor de apps do iOS) também grava; `active` não", () => {
    storageDosEspelhos.setItem("finapp-y", "2");
    mudarEstado("active");
    expect(disco.getString("finapp-y")).toBeUndefined();
    mudarEstado("inactive");
    expect(disco.getString("finapp-y")).toBe("2");
  });

  it("ler vê a escrita ainda em fila, e apagar tira-a da fila e do disco", () => {
    storageDosEspelhos.setItem("finapp-z", "3");
    expect(storageDosEspelhos.getItem("finapp-z")).toBe("3");
    storageDosEspelhos.removeItem("finapp-z");
    mudarEstado("background");
    expect(disco.getString("finapp-z")).toBeUndefined();
    expect(storageDosEspelhos.getItem("finapp-z")).toBeNull();
  });
});
