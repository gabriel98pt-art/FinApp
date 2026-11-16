// A troca de abas não anima (P10): o teste fica aqui e não em `app/`, onde o expo-router
// trataria o ficheiro como uma rota.
import { render } from "@testing-library/react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import LayoutAbas from "../app/(conta)/(abas)/_layout";

const mockOpcoes: { screenOptions?: Record<string, unknown> } = {};
jest.mock("expo-router", () => {
  const Tabs = ({ screenOptions }: { screenOptions: Record<string, unknown> }) => {
    mockOpcoes.screenOptions = screenOptions;
    return null;
  };
  Tabs.Screen = () => null;
  return { Tabs, Redirect: () => null, router: { navigate: jest.fn() } };
});
jest.mock("../sessao/syncEstado", () => ({ useContaPronta: () => true }));

describe("layout das abas", () => {
  it("trocar de aba não anima", async () => {
    useAuthStore.setState({ status: "autenticado" });
    await render(<LayoutAbas />);
    expect(mockOpcoes.screenOptions?.animation).toBe("none");
  });
});
