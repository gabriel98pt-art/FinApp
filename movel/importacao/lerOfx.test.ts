import { readFileSync } from "fs";
import { join } from "path";
import { parseExtratoCsv } from "@partilhado/utils/importacao/importacaoParser";
import {
  MSG_OFX_INVALIDO,
  MSG_OFX_SEM_MOVIMENTOS,
  centimosDoOfx,
  decodificarOfx,
  lerExtratoOfx,
} from "./lerOfx";

// Todos os ficheiros são inventados (sem nomes nem números reais); a prova com um extrato verdadeiro
// de um banco brasileiro ainda falta.
const bytesDe = (nome: string) =>
  new Uint8Array(readFileSync(join(__dirname, "__fixtures__", nome)));
const ofx = (nome: string) => lerExtratoOfx(decodificarOfx(bytesDe(nome)));
const csv = (nome: string) => parseExtratoCsv(decodificarOfx(bytesDe(nome)));

describe("lerExtratoOfx", () => {
  test("OFX v1 de conta: data do ficheiro, cêntimos, sinal, e o mesmo FITID só entra uma vez", () => {
    const r = ofx("conta-v1.ofx");
    expect(r).toEqual({
      ok: true,
      linhas: [
        {
          data: "2026-11-03",
          descricao: "Compra no débito - MERCADO EXEMPLO",
          valor: -4590,
        },
        { data: "2026-11-05", descricao: "Salário empresa fictícia", valor: 185000 },
        { data: "2026-11-10", descricao: "Aluguel", valor: -123456 },
      ],
    });
  });

  test("OFX v1 de cartão em Windows-1252: acentos certos, vírgula decimal e entidades", () => {
    const bytes = bytesDe("cartao-v1-latin1.ofx");
    // O ficheiro não é UTF-8 válido: lido como UTF-8 dava U+FFFD no lugar do acento.
    expect(decodificarOfx(bytes)).toContain("Padaria São João");
    expect(decodificarOfx(bytes)).not.toContain("�");
    const r = lerExtratoOfx(decodificarOfx(bytes));
    expect(r).toEqual({
      ok: true,
      linhas: [
        { data: "2026-11-07", descricao: "Padaria São João", valor: -8990 },
        { data: "2026-11-08", descricao: "Eletrônicos Ação Ltda & Cia", valor: -125000 },
        { data: "2026-11-20", descricao: "Pagamento recebido", valor: 30000 },
      ],
    });
  });

  test("OFX v2 (XML): data com hora e fuso fica no mesmo dia; NAME dentro de PAYEE", () => {
    const r = ofx("conta-v2.ofx");
    expect(r).toEqual({
      ok: true,
      linhas: [
        { data: "2026-12-03", descricao: "Assinatura Música mensal", valor: -1999 },
        { data: "2026-12-04", descricao: "Loja Fictícia", valor: -10 },
      ],
    });
  });

  test("UTF-8 com acentos não é tratado como Windows-1252", () => {
    expect(decodificarOfx(new TextEncoder().encode("<OFX>ção</OFX>"))).toBe("<OFX>ção</OFX>");
  });

  test("tolera cabeçalho de texto, linhas em branco, maiúsculas e fecho em falta", () => {
    const texto =
      "lixo\n\n<ofx>\n\n<stmttrn>\n<dtposted>20261101\n\n<trnamt>-5.5\n<name>Café\n\n<stmttrn>\n<dtposted>20261102\n<trnamt>+10\n";
    expect(lerExtratoOfx(texto)).toEqual({
      ok: true,
      linhas: [
        { data: "2026-11-01", descricao: "Café", valor: -550 },
        { data: "2026-11-02", descricao: "", valor: 1000 },
      ],
    });
  });

  test("mesmo FITID com valor diferente não perde o movimento", () => {
    const um = (v: string) => `<STMTTRN><DTPOSTED>20261101<TRNAMT>${v}<FITID>A<NAME>x</STMTTRN>`;
    const r = lerExtratoOfx(`<OFX>${um("-1.00")}${um("-1.00")}${um("-2.00")}</OFX>`);
    expect(r.ok && r.linhas.map((l) => l.valor)).toEqual([-100, -200]);
  });

  test("ignora movimentos sem data válida ou sem valor, mas lê os outros", () => {
    const t = (d: string, v: string) => `<STMTTRN><DTPOSTED>${d}<TRNAMT>${v}</STMTTRN>`;
    const r = lerExtratoOfx(
      `<OFX>${t("20261301", "-1.00")}${t("20261101", "abc")}${t("20261101", "0.00")}${t("20261102", "-3.00")}</OFX>`,
    );
    expect(r.ok && r.linhas).toEqual([{ data: "2026-11-02", descricao: "", valor: -300 }]);
  });

  test("ficheiro vazio, inválido ou sem movimentos dá a frase, sem lançar", () => {
    expect(lerExtratoOfx("")).toEqual({ ok: false, erro: MSG_OFX_INVALIDO });
    expect(lerExtratoOfx("Data;Valor\n01/01/2026;5")).toEqual({
      ok: false,
      erro: MSG_OFX_INVALIDO,
    });
    expect(lerExtratoOfx("<OFX><BANKTRANLIST></BANKTRANLIST></OFX>")).toEqual({
      ok: false,
      erro: MSG_OFX_SEM_MOVIMENTOS,
    });
    expect(lerExtratoOfx("<OFX><STMTTRN><TRNAMT>")).toEqual({
      ok: false,
      erro: MSG_OFX_SEM_MOVIMENTOS,
    });
  });
});

describe("centimosDoOfx", () => {
  test.each([
    ["-45.90", -4590],
    ["1850", 185000],
    ["+0.5", 50],
    ["-1.250,00", -125000],
    ["-89,90", -8990],
    ["12.5000", 1250],
    ["0.10", 10],
    ["19.99", 1999],
    ["1,234.56", 123456],
    ["1.234.567,89", 123456789],
    ["1,234.56", 123456],
  ])("%s", (texto, esperado) => expect(centimosDoOfx(texto)).toBe(esperado));
  test.each([
    "",
    "abc",
    "1.234x",
    "12.345",
    "-",
    "1,2,3x",
    "1.2.3",
    "1,2,3",
    "1.234.56",
    "1,234,56",
    "1.234",
    "12,345",
    "1.23,4",
  ])("recusa %j", (t) => expect(centimosDoOfx(t)).toBeNull());
});

describe("CSV de bancos brasileiros (parser partilhado)", () => {
  test("Nubank cartão: valor positivo é compra (despesa); título é a descrição", () => {
    expect(csv("nubank-cartao.csv")).toEqual([
      { data: "2026-11-03", descricao: "Padaria do Bairro", valor: -2450 },
      { data: "2026-11-05", descricao: "Corrida Exemplo", valor: -1890 },
      // Pagamento da fatura: negativo no ficheiro, fica como entrada para a pessoa rever.
      { data: "2026-11-20", descricao: "Pagamento recebido", valor: 50000 },
    ]);
  });

  test("Nubank conta com BOM: valor negativo é despesa; data DD/MM/AAAA", () => {
    const bytes = bytesDe("nubank-conta.csv");
    expect(bytes[0]).toBe(0xef); // a BOM está no ficheiro
    expect(csv("nubank-conta.csv")).toEqual([
      { data: "2026-11-03", descricao: "Compra no débito - Mercado Exemplo", valor: -4590 },
      { data: "2026-11-05", descricao: "Transferência recebida - Fulano Fictício", valor: 250000 },
    ]);
  });

  test("; com vírgula decimal, milhar com ponto, aspas e coluna Histórico", () => {
    expect(csv("ponto-e-virgula.csv")).toEqual([
      { data: "2026-11-03", descricao: 'Mercado "Exemplo" Ltda', valor: -123456 },
      { data: "2026-11-05", descricao: "Salário", valor: 300000 },
    ]);
  });

  test("um CSV antigo (Data;Descrição;Valor) continua igual", () => {
    expect(parseExtratoCsv("Data;Descrição;Valor\n10/07/2026;Mercado;-45,90")).toEqual([
      { data: "2026-07-10", descricao: "Mercado", valor: -4590 },
    ]);
  });

  test("um CSV com date e amount mas sem category e title não inverte o sinal", () => {
    expect(parseExtratoCsv("date,description,amount\n2026-11-03,Loja,-10.00")).toEqual([
      { data: "2026-11-03", descricao: "Loja", valor: -1000 },
    ]);
  });
});

// Entradas hostis: a leitura tem de ser linear (um ficheiro de 2 MB não pode travar a app). Os
// limites são folgados, só apanham o tempo quadrático (que levava segundos ou minutos).
describe("lerExtratoOfx: entradas hostis", () => {
  const MAX_MS = 1000;
  const MB2 = 2 * 1024 * 1024;
  const casos: [string, string][] = [
    ["`<A ` repetido", "<OFX>" + "<A ".repeat(MB2 / 3)],
    ["`<A` e 2 MB de b", "<OFX><A" + "b".repeat(MB2)],
    ["`<` repetido", "<OFX>" + "<".repeat(MB2)],
    ["`<A b` repetido sem fecho", "<OFX>" + "<A b".repeat(MB2 / 4)],
    ["`<STMTTRN>` repetido", "<OFX>" + "<STMTTRN>".repeat(MB2 / 9)],
    ["etiqueta sem fim com nome enorme", "<OFX><" + "A".repeat(MB2)],
  ];
  test.each(casos)("%s: termina depressa e sem lançar", (_nome, texto) => {
    const inicio = Date.now();
    const r = lerExtratoOfx(texto);
    expect(Date.now() - inicio).toBeLessThan(MAX_MS);
    expect(r.ok).toBe(false);
  });
});
