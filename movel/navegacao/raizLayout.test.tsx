// O layout da raiz (`app/_layout.tsx`): a barra de estado segue o tema da app também nos ecrãs da
// pilha nativa (o login incluído). Fica aqui e não em `app/`, onde seria tratado como uma rota.
import { render } from "@testing-library/react-native";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import Layout from "../app/_layout";

let mockOpcoes: Record<string, unknown> = {};
jest.mock("expo-router", () => ({
  Stack: (p: { screenOptions: Record<string, unknown> }) => {
    mockOpcoes = p.screenOptions;
    return null;
  },
  usePathname: () => "/login",
}));
// Sem medidas do ecrã o fornecedor real não desenha nada no jest.
jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: { children: unknown }) => children,
}));
jest.mock("../componentes/Toast", () => () => null);
jest.mock("../sessao/useSessaoConta", () => ({ useSessaoConta: () => {} }));
jest.mock("../sessao/useCapturarErros", () => ({ useCapturarErros: () => {} }));
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  default: () => "light",
}));

describe("layout da raiz", () => {
  it("tema escuro com o telemóvel em claro: letras claras na barra dos ecrãs", async () => {
    useTemaEscolhidoStore.setState({ tema: "anel-laranja" });
    await render(<Layout />);
    expect(mockOpcoes.statusBarStyle).toBe("light");
  });

  it("tema claro: letras escuras", async () => {
    useTemaEscolhidoStore.setState({ tema: "anel-claro" });
    await render(<Layout />);
    expect(mockOpcoes.statusBarStyle).toBe("dark");
  });
});
