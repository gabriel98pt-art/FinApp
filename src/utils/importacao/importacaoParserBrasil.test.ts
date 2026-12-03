import { describe, expect, test } from "vitest";
import { parseExtratoCsv } from "./importacaoParser";

// Exemplos inventados de CSV de bancos brasileiros (a prova com um extrato real ainda falta).
describe("parseExtratoCsv: bancos brasileiros", () => {
  test("Nubank cartão: valor positivo é compra, `title` é a descrição", () => {
    const csv = [
      "date,category,title,amount",
      "2026-11-03,restaurante,Padaria do Bairro,24.50",
      "2026-11-20,,Pagamento recebido,-500.00",
    ].join("\n");
    expect(parseExtratoCsv(csv)).toEqual([
      { data: "2026-11-03", descricao: "Padaria do Bairro", valor: -2450 },
      { data: "2026-11-20", descricao: "Pagamento recebido", valor: 50000 },
    ]);
  });

  test("Nubank conta com BOM: valor negativo é despesa", () => {
    const csv = "﻿Data,Valor,Identificador,Descrição\r\n03/11/2026,-45.90,abc-1,Mercado\r\n";
    expect(parseExtratoCsv(csv)).toEqual([
      { data: "2026-11-03", descricao: "Mercado", valor: -4590 },
    ]);
  });

  test("coluna Histórico e valores 1.234,56 com ;", () => {
    const csv = "Data;Histórico;Valor\n03/11/2026;Aluguel;-1.234,56";
    expect(parseExtratoCsv(csv)).toEqual([
      { data: "2026-11-03", descricao: "Aluguel", valor: -123456 },
    ]);
  });

  test("sem category e title juntos, amount não inverte o sinal", () => {
    expect(parseExtratoCsv("date,title,amount\n2026-11-03,Loja,-10.00")).toEqual([
      { data: "2026-11-03", descricao: "Loja", valor: -1000 },
    ]);
  });
});
