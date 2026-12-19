// O layout da raiz (`app/_layout.tsx`): a barra de estado segue o tema da app também nos ecrãs da
// pilha nativa (o login incluído). Fica aqui e não em `app/`, onde seria tratado como uma rota.
import { act, render } from "@testing-library/react-native";
import { useTemaEscolhidoStore } from "../temaEscolhido";
import Layout from "../app/_layout";

let mockOpcoes: Record<string, unknown> = {};
let mockAoSair: (() => void) | undefined;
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
  SafeAreaInsetsContext: jest.requireActual("react").createContext(null),
}));
jest.mock("../componentes/Toast", () => () => null);
// O arranque animado tem o seu teste; aqui só interessa quando avisa que começou a sair.
jest.mock("../componentes/ArranqueAnimado", () => (p: { aoSair?: () => void }) => {
  mockAoSair = p.aoSair;
  return null;
});
jest.mock("../sessao/useSessaoConta", () => ({ useSessaoConta: () => {} }));
jest.mock("../sessao/useCapturarErros", () => ({ useCapturarErros: () => {} }));
jest.mock("react-native/Libraries/Utilities/useColorScheme", () => ({
  default: () => "light",
}));

/** Monta o layout e deixa o arranque animado sair (a barra volta a seguir o tema). */
async function montarDepoisDoArranque() {
  await render(<Layout />);
  await act(async () => mockAoSair?.());
}

describe("layout da raiz", () => {
  it("tema escuro com o telemóvel em claro: letras claras na barra dos ecrãs", async () => {
    useTemaEscolhidoStore.setState({ tema: "anel-laranja" });
    await montarDepoisDoArranque();
    expect(mockOpcoes.statusBarStyle).toBe("light");
  });

  it("tema claro: letras escuras", async () => {
    useTemaEscolhidoStore.setState({ tema: "anel-claro" });
    await montarDepoisDoArranque();
    expect(mockOpcoes.statusBarStyle).toBe("dark");
  });

  it("enquanto o arranque animado se vê, a barra leva letras claras mesmo num tema claro", async () => {
    useTemaEscolhidoStore.setState({ tema: "anel-claro" });
    await render(<Layout />);
    expect(mockOpcoes.statusBarStyle).toBe("light");
    await act(async () => mockAoSair?.());
    expect(mockOpcoes.statusBarStyle).toBe("dark");
  });
});
