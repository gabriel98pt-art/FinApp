import { usePedidoRegistoStore, VALIDADE_PEDIDO_MS } from "./pedidoRegisto";

beforeEach(() => usePedidoRegistoStore.setState({ pedido: null, recebidoEm: 0 }));

describe("pedidoRegisto", () => {
  it("atende-se uma só vez", () => {
    const { guardar, tomar } = usePedidoRegistoStore.getState();
    guardar({ tipo: "despesa", valor: 100 }, 1000);
    expect(tomar(1001)).toEqual({ tipo: "despesa", valor: 100 });
    expect(tomar(1002)).toBeNull();
  });

  it("caduca: o limite é exato e o pedido velho também é esvaziado", () => {
    const { guardar, tomar } = usePedidoRegistoStore.getState();
    guardar({ tipo: "receita" }, 0);
    expect(tomar(VALIDADE_PEDIDO_MS)).toEqual({ tipo: "receita" });
    guardar({ tipo: "receita" }, 0);
    expect(tomar(VALIDADE_PEDIDO_MS + 1)).toBeNull();
    expect(usePedidoRegistoStore.getState().pedido).toBeNull();
  });

  it("um link novo substitui o que ainda esperava", () => {
    const { guardar, tomar } = usePedidoRegistoStore.getState();
    guardar({ tipo: "despesa" }, 0);
    guardar({ tipo: "receita" }, 5);
    expect(tomar(6)).toEqual({ tipo: "receita" });
  });
});
