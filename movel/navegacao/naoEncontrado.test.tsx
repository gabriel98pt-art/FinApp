// A rota `app/+not-found.tsx`. Fica aqui e não em `app/`, onde o expo-router trataria o ficheiro
// como uma rota. O router verdadeiro (`expo-router/testing-library`) não carrega neste jest.
import { render } from "@testing-library/react-native";
import NaoEncontrado from "../app/+not-found";

const mockRedirect = jest.fn();
jest.mock("expo-router", () => ({
  Redirect: (p: unknown) => {
    mockRedirect(p);
    return null;
  },
}));

it("um link desconhecido vai para o Início", async () => {
  await render(<NaoEncontrado />);
  expect(mockRedirect).toHaveBeenCalledWith({ href: "/" });
});
