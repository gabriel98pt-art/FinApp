import { renderHook } from "@testing-library/react-native";
import { useColorScheme } from "react-native";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { claro, escuro, useTema } from "./tema";

jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({ default: jest.fn() }));

const mockEsquema = jest.mocked(useColorScheme);

describe("useTema", () => {
  it("claro quando a escolha é sistema e o aparelho não diz nada", async () => {
    mockEsquema.mockReturnValue(null);
    useThemeStore.setState({ theme: "system" });
    expect((await renderHook(() => useTema())).result.current).toBe(claro);
  });

  it("escuro quando o aparelho está em escuro", async () => {
    mockEsquema.mockReturnValue("dark");
    useThemeStore.setState({ theme: "system" });
    expect((await renderHook(() => useTema())).result.current).toBe(escuro);
  });

  it("a escolha manual manda sobre o aparelho", async () => {
    mockEsquema.mockReturnValue("dark");
    useThemeStore.setState({ theme: "light" });
    expect((await renderHook(() => useTema())).result.current).toBe(claro);
    useThemeStore.setState({ theme: "system" });
  });

  it("claro e escuro têm as mesmas chaves", () => {
    expect(Object.keys(claro).sort()).toEqual(Object.keys(escuro).sort());
  });

  it("a sombra do cartão terracota é a `--destaque-sh` da web, nos dois temas", () => {
    for (const t of [claro, escuro]) {
      expect(t.sombraDestaque).toMatchObject({
        shadowColor: "#b34314",
        shadowOffset: { width: 0, height: 12 },
        shadowOpacity: 0.32,
        shadowRadius: 15,
      });
    }
  });
});
