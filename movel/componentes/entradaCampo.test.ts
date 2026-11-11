import { formatCents } from "@partilhado/utils/dinheiro/money";
import { interpretarEntrada, valorAposEntrada } from "./entradaCampo";

describe("interpretarEntrada", () => {
  it("sem mudança ou separador apagado: nada", () => {
    expect(interpretarEntrada("1,23", "1,23")).toBeNull();
    expect(interpretarEntrada("12,35", "1235")).toBeNull();
  });
  it("um dígito no fim é uma tecla", () => {
    expect(interpretarEntrada("0,00", "0,005")).toEqual({ tipo: "tecla", tecla: "5" });
    expect(interpretarEntrada("", "7")).toEqual({ tipo: "tecla", tecla: "7" });
  });
  it("apagar o último dígito é Backspace; apagar tudo é vazio", () => {
    expect(interpretarEntrada("1,23", "1,2")).toEqual({ tipo: "tecla", tecla: "Backspace" });
    expect(interpretarEntrada("1,23", "")).toEqual({ tipo: "vazio" });
  });
  it("texto inserido de uma vez é colado", () => {
    expect(interpretarEntrada("0,00", "0,0025")).toEqual({ tipo: "colado", texto: "25" });
    expect(interpretarEntrada("", "€ 25,90")).toEqual({ tipo: "colado", texto: "€ 25,90" });
    expect(interpretarEntrada("12,35", "abc12,35")).toEqual({ tipo: "colado", texto: "abc" });
  });
  it("letras soltas contam como colado (o campo ignora-as)", () => {
    expect(interpretarEntrada("1,23", "1,23a")).toEqual({ tipo: "colado", texto: "a" });
  });
});

describe("valorAposEntrada", () => {
  it("os dígitos entram pela direita e empurram os outros (1, 2, 3 dá 0,01, 0,12, 1,23)", () => {
    expect(valorAposEntrada(null, "", "1")).toBe(1);
    expect(valorAposEntrada(1, "0,01", "0,012")).toBe(12);
    expect(valorAposEntrada(12, "0,12", "0,123")).toBe(123);
  });
  it("com o zero visível, o primeiro dígito também entra", () => {
    expect(valorAposEntrada(0, "0,00", "0,005")).toBe(5);
  });
  it("apagar tira o último dígito; apagar o único dígito ou tudo esvazia o campo", () => {
    expect(valorAposEntrada(123, "1,23", "1,2")).toBe(12);
    expect(valorAposEntrada(5, "0,05", "0,0")).toBeNull();
    expect(valorAposEntrada(123, "1,23", "")).toBeNull();
  });
  it("colar interpreta o texto com parseMoney e ignora o sinal", () => {
    expect(valorAposEntrada(null, "", "€ 25,90")).toBe(2590);
    expect(valorAposEntrada(null, "", "-12,5")).toBe(1250);
    expect(valorAposEntrada(null, "", "1.234,56")).toBe(123456);
  });
  it("texto que não é dinheiro, ou só separadores, não muda nada", () => {
    expect(valorAposEntrada(123, "1,23", "1,23a")).toBeUndefined();
    expect(valorAposEntrada(123, "1,23", "1,23")).toBeUndefined();
    expect(valorAposEntrada(12345, "123,45", "12345")).toBeUndefined();
  });
  it("não passa do maior inteiro seguro", () => {
    const maximo = Number.MAX_SAFE_INTEGER;
    const mostrado = formatCents(maximo);
    expect(valorAposEntrada(maximo, mostrado, `${mostrado}1`)).toBe(maximo);
  });
});
