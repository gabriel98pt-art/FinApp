// No modo demo nada sai para o Firebase: o banco aponta para uma porta do próprio aparelho, a
// sessão é só em memória e não há caixa de saída a guardar pacotes.
import { connectDatabaseEmulator } from "firebase/database";
import { inMemoryPersistence } from "firebase/auth";
import { db } from "./firebase.native";
import { armazem } from "./plataformaOutbox.native";

jest.mock("../sessao/modoDemo", () => ({ demoLigado: () => true }));
jest.mock("firebase/app", () => ({ initializeApp: () => ({}) }));
jest.mock("firebase/auth", () => ({
  getReactNativePersistence: () => ({ tipo: "mmkv" }),
  inMemoryPersistence: { tipo: "memoria" },
  initializeAuth: jest.fn(() => ({ languageCode: null })),
}));
jest.mock("firebase/database", () => ({
  getDatabase: () => ({ banco: true }),
  connectDatabaseEmulator: jest.fn(),
}));

describe("firebase.native no modo demo", () => {
  it("liga o banco a 127.0.0.1 e a sessão fica só em memória", () => {
    expect(connectDatabaseEmulator).toHaveBeenCalledWith(db, "127.0.0.1", 9);
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { initializeAuth } = require("firebase/auth") as { initializeAuth: jest.Mock };
    expect(initializeAuth.mock.calls[0][1]).toEqual({ persistence: inMemoryPersistence });
  });

  it("não há caixa de saída", () => {
    expect(armazem()).toBeNull();
  });
});
