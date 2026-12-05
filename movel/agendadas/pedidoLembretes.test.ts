import { usePedidoLembretesStore } from "./pedidoLembretes";

const s = () => usePedidoLembretesStore.getState();
beforeEach(() => s().limpar());

it("sem pedido, entregar e tomar não fazem nada", () => {
  s().entregar("/");
  expect(s().pedido).toBeNull();
  expect(s().tomar("index")).toBe(false);
});

it("antes de entregue nenhum sino o toma", () => {
  s().pedir();
  expect(s().tomar("index")).toBe(false);
});

it("entregue, toma-o só o sino daquela rota e uma vez", () => {
  s().pedir();
  s().entregar("/despesas");
  expect(s().tomar("index")).toBe(false);
  expect(s().tomar("despesas")).toBe(true);
  expect(s().tomar("despesas")).toBe(false);
});

it("o ecrã mudou antes de ser atendido: passa para o novo", () => {
  s().pedir();
  s().entregar("/");
  s().entregar("/importar");
  expect(s().pedido).toEqual({ rota: "importar" });
});
