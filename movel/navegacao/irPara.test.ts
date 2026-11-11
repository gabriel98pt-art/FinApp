import { router } from "expo-router";
import { irPara } from "./irPara";

jest.mock("expo-router", () => ({ router: { navigate: jest.fn() } }));

describe("irPara", () => {
  beforeEach(() => jest.clearAllMocks());

  it("vai à rota pelo nome; o Início é a raiz", () => {
    irPara("despesas");
    expect(router.navigate).toHaveBeenLastCalledWith("/despesas");
    irPara("index");
    expect(router.navigate).toHaveBeenLastCalledWith("/");
  });

  it("passa os parâmetros de rota, quando há", () => {
    irPara("despesas", { aba: "fixas", pedido: "1" });
    expect(router.navigate).toHaveBeenLastCalledWith({
      pathname: "/despesas",
      params: { aba: "fixas", pedido: "1" },
    });
  });
});
