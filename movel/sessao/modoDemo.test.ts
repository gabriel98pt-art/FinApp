// O modo demo só existe na variante development (FinApp Dev): na produção o link não o liga nem
// grava nada. Na FinApp Dev o link liga-o uma vez e recarrega uma só vez.
import { Platform, Settings } from "react-native";
import {
  demoLigado,
  demoPermitido,
  pedirDemo,
  reiniciarModoDemo,
  rotaDeArranque,
} from "./modoDemo";

let mockVariante: string | undefined = "development";
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: { variante: mockVariante } };
    },
  },
}));
const mockDisco = new Map<string, string>();
jest.mock("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: (k: string) => mockDisco.get(k),
    set: (k: string, v: string) => void mockDisco.set(k, v),
    remove: (k: string) => mockDisco.delete(k),
  }),
}));

// Os argumentos de `simctl launch ... -finappDemo 1 -finappRota despesas`, como o iOS os entrega.
let argumentos: Record<string, unknown> = {};
const lerSettings = jest.spyOn(Settings, "get").mockImplementation((k: string) => argumentos[k]);

beforeEach(() => {
  argumentos = {};
  lerSettings.mockClear();
  mockVariante = "development";
  mockDisco.clear();
  reiniciarModoDemo();
});

describe("modoDemo", () => {
  it("só é permitido na variante development", () => {
    expect(demoPermitido("development")).toBe(true);
    expect(demoPermitido("production")).toBe(false);
    expect(demoPermitido(null)).toBe(false);
  });

  it("na produção o link não liga nada, não grava e não recarrega", () => {
    mockVariante = "production";
    const recarregar = jest.fn();
    expect(pedirDemo(true, recarregar)).toBe(false);
    expect(recarregar).not.toHaveBeenCalled();
    expect(mockDisco.size).toBe(0);
    expect(demoLigado()).toBe(false);
  });

  it("com a marca ligada mas na produção continua desligado", () => {
    mockDisco.set("ligado", "1");
    mockVariante = "production";
    expect(demoLigado()).toBe(false);
  });

  it("na FinApp Dev liga, recarrega uma vez e o mesmo link depois do recarregar não repete", () => {
    const recarregar = jest.fn();
    expect(pedirDemo(true, recarregar)).toBe(true);
    expect(recarregar).toHaveBeenCalledTimes(1);
    reiniciarModoDemo(); // o recarregar
    expect(demoLigado()).toBe(true);
    pedirDemo(true, recarregar);
    expect(recarregar).toHaveBeenCalledTimes(1);
  });

  it("sair do demo apaga a marca e recarrega", () => {
    mockDisco.set("ligado", "1");
    expect(demoLigado()).toBe(true);
    const recarregar = jest.fn();
    expect(pedirDemo(false, recarregar)).toBe(true);
    expect(recarregar).toHaveBeenCalledTimes(1);
    expect(mockDisco.has("ligado")).toBe(false);
  });
});

describe("modoDemo pelos argumentos de arranque (iOS)", () => {
  it("-finappDemo 1 liga o demo só neste arranque, sem gravar nada", () => {
    argumentos = { finappDemo: "1" };
    expect(demoLigado()).toBe(true);
    expect(mockDisco.size).toBe(0);
    argumentos = { finappDemo: 1 };
    reiniciarModoDemo();
    expect(demoLigado()).toBe(true);
    argumentos = { finappDemo: "0" };
    reiniciarModoDemo();
    expect(demoLigado()).toBe(false);
  });

  it("na produção os argumentos não ligam nada nem abrem ecrã", () => {
    mockVariante = "production";
    argumentos = { finappDemo: "1", finappRota: "despesas" };
    expect(demoLigado()).toBe(false);
    expect(rotaDeArranque()).toBeNull();
  });

  it("-finappRota abre o ecrã uma só vez e só no demo", () => {
    argumentos = { finappRota: "despesas" };
    expect(rotaDeArranque()).toBeNull();
    reiniciarModoDemo();
    argumentos = { finappDemo: "1", finappRota: "despesas" };
    expect(rotaDeArranque()).toBe("despesas");
    expect(rotaDeArranque()).toBeNull();
  });

  it("rota com outros caracteres é ignorada", () => {
    argumentos = { finappDemo: "1", finappRota: "../login" };
    expect(rotaDeArranque()).toBeNull();
  });

  it("no Android não lê o Settings", () => {
    const os = Platform.OS;
    Platform.OS = "android";
    try {
      argumentos = { finappDemo: "1" };
      expect(demoLigado()).toBe(false);
      expect(lerSettings).not.toHaveBeenCalled();
    } finally {
      Platform.OS = os;
    }
  });
});
