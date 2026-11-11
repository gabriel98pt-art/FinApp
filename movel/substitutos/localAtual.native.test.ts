import { definirLocalAtual, localAtual } from "./localAtual.native";

it("devolve a rota guardada", () => {
  expect(localAtual()).toBe("");
  definirLocalAtual("/carro");
  expect(localAtual()).toBe("/carro");
});
