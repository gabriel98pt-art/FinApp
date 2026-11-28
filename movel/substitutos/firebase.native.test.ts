// Os e-mails do Firebase (recuperar a senha) saem no idioma da app e seguem a mudança em Definições.
import { useIdiomaStore } from "../idioma/idioma";
import { auth } from "./firebase.native";

jest.mock("firebase/app", () => ({ initializeApp: () => ({}) }));
jest.mock("firebase/auth", () => ({
  getReactNativePersistence: () => ({}),
  initializeAuth: () => ({ languageCode: null }),
}));
jest.mock("firebase/database", () => ({ getDatabase: () => ({}) }));

describe("firebase.native: idioma dos e-mails", () => {
  it("começa no idioma da app e muda quando a pessoa escolhe outro", () => {
    expect(["pt-PT", "pt-BR"]).toContain(auth.languageCode);
    useIdiomaStore.getState().definirIdioma("pt-BR");
    expect(auth.languageCode).toBe("pt-BR");
    useIdiomaStore.getState().definirIdioma("pt-PT");
    expect(auth.languageCode).toBe("pt-PT");
  });
});
