import { describe, expect, test } from "vitest";
import { LIMITES_IMPORTACAO, decodificarTexto, tipoDoFicheiro } from "./ficheiroImportacao";

const bytes = (...b: number[]) => new Uint8Array(b);
const ascii = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));
const PDF = ascii("%PDF-1.7\n");

describe("LIMITES_IMPORTACAO", () => {
  test("texto 2 MB, PDF 10 MB, 2000 linhas", () => {
    expect(LIMITES_IMPORTACAO).toEqual({
      bytesTexto: 2 * 1024 * 1024,
      bytesPdf: 10 * 1024 * 1024,
      linhas: 2000,
    });
  });
});

describe("tipoDoFicheiro", () => {
  const texto = (nome: string, extra: Partial<Parameters<typeof tipoDoFicheiro>[0]> = {}) =>
    tipoDoFicheiro({ nome, tamanho: 100, primeirosBytes: ascii("Data;De"), ...extra });

  test("CSV e TXT pela extensão ou pelo tipo do sistema", () => {
    expect(texto("extrato.csv")).toBe("texto");
    expect(texto("Extrato.TXT")).toBe("texto");
    expect(texto("sem-extensao", { mime: "text/csv" })).toBe("texto");
    expect(texto("x.dat", { mime: "text/plain; charset=utf-8" })).toBe("texto");
    expect(texto("sem-extensao")).toBe("texto");
  });

  test("um ficheiro vazio ainda é texto (a análise diz que não há linhas)", () => {
    expect(texto("vazio.csv", { tamanho: 0, primeirosBytes: new Uint8Array() })).toBe("texto");
  });

  test("PDF: tem de começar por %PDF-", () => {
    expect(texto("e.pdf", { primeirosBytes: PDF, mime: "application/pdf" })).toBe("pdf");
    // Pelo conteúdo, mesmo com outro nome.
    expect(texto("e.csv", { primeirosBytes: PDF })).toBe("pdf");
    expect(texto("e.pdf", { primeirosBytes: ascii("Data;Valor") })).toEqual({
      erro: "Este ficheiro não é um PDF válido.",
    });
    expect(texto("e.pdf", { primeirosBytes: new Uint8Array(), tamanho: 0 })).toEqual({
      erro: "Este ficheiro não é um PDF válido.",
    });
    expect(texto("e.bin", { mime: "application/pdf", primeirosBytes: ascii("%PDF") })).toEqual({
      erro: "Este ficheiro não é um PDF válido.",
    });
  });

  test("outros tipos são recusados", () => {
    const frase = { erro: "Escolha um ficheiro CSV, TXT ou PDF." };
    expect(texto("folha.xlsx")).toEqual(frase);
    expect(texto("foto.png", { mime: "image/png" })).toEqual(frase);
  });

  test("limites de tamanho: 2 MB no texto, 10 MB no PDF (o limite exato ainda cabe)", () => {
    const { bytesTexto, bytesPdf } = LIMITES_IMPORTACAO;
    expect(texto("a.csv", { tamanho: bytesTexto })).toBe("texto");
    expect(texto("a.csv", { tamanho: bytesTexto + 1 })).toEqual({
      erro: "O ficheiro é grande demais (máximo 2 MB).",
    });
    expect(texto("a.pdf", { primeirosBytes: PDF, tamanho: bytesPdf })).toBe("pdf");
    expect(texto("a.pdf", { primeirosBytes: PDF, tamanho: bytesPdf + 1 })).toEqual({
      erro: "O PDF é grande demais (máximo 10 MB).",
    });
    // Um PDF de 3 MB cabe (o limite do texto não lhe serve).
    expect(texto("a.pdf", { primeirosBytes: PDF, tamanho: 3 * 1024 * 1024 })).toBe("pdf");
  });
});

describe("decodificarTexto", () => {
  test("UTF-8 simples, com acentos e emoji", () => {
    expect(decodificarTexto(ascii("Data;Valor"))).toBe("Data;Valor");
    expect(decodificarTexto(new TextEncoder().encode("Pão;Água €;😀"))).toBe("Pão;Água €;😀");
  });

  test("tira a BOM UTF-8", () => {
    expect(decodificarTexto(bytes(0xef, 0xbb, 0xbf, 0x41))).toBe("A");
  });

  test("UTF-16 com BOM, little e big endian", () => {
    expect(decodificarTexto(bytes(0xff, 0xfe, 0x41, 0x00, 0xe9, 0x00))).toBe("Aé");
    expect(decodificarTexto(bytes(0xfe, 0xff, 0x00, 0x41, 0x00, 0xe9))).toBe("Aé");
  });

  test("um byte Latin-1 sozinho vira U+FFFD (como o FileReader)", () => {
    expect(decodificarTexto(bytes(0x43, 0x61, 0x66, 0xe9, 0x3b))).toBe("Caf�;");
  });

  test("vazio", () => {
    expect(decodificarTexto(new Uint8Array())).toBe("");
  });

  test("igual ao TextDecoder do Node em muitos casos ao acaso (UTF-8 inválido incluído)", () => {
    // Gerador fixo: o teste é repetível.
    let semente = 12345;
    const proximo = () => (semente = (semente * 1103515245 + 12345) & 0x7fffffff);
    const interessantes = [0x00, 0x41, 0x7f, 0x80, 0xbf, 0xc0, 0xc1, 0xc2, 0xdf, 0xe0, 0xe1, 0xed];
    interessantes.push(0xef, 0xf0, 0xf1, 0xf4, 0xf5, 0xff, 0x9f, 0xa0, 0x8f, 0x90);
    for (let n = 0; n < 3000; n++) {
      const comp = proximo() % 12;
      const b = new Uint8Array(comp);
      for (let i = 0; i < comp; i++) {
        b[i] = proximo() % 2 ? interessantes[proximo() % interessantes.length] : proximo() % 256;
      }
      // Sem BOM no início, para comparar só o desenho dos erros.
      if (b[0] === 0xef || b[0] === 0xff || b[0] === 0xfe) b[0] = 0x41;
      expect(decodificarTexto(b), Array.from(b).join(",")).toBe(
        new TextDecoder("utf-8", { ignoreBOM: true }).decode(b),
      );
    }
  });

  test("UTF-16 igual ao TextDecoder, com pares, unidades soltas e byte a mais", () => {
    const casos = [
      [0xff, 0xfe, 0x3d, 0xd8, 0x00, 0xde],
      [0xff, 0xfe, 0x3d, 0xd8, 0x41, 0x00],
      [0xff, 0xfe, 0x00, 0xde],
      [0xff, 0xfe, 0x41, 0x00, 0x42],
      [0xfe, 0xff, 0xd8, 0x3d, 0xde, 0x00],
      [0xfe, 0xff, 0xd8, 0x3d],
    ];
    for (const c of casos) {
      const b = Uint8Array.from(c);
      const esperado = new TextDecoder(c[0] === 0xff ? "utf-16le" : "utf-16be").decode(b);
      expect(decodificarTexto(b), c.join(",")).toBe(esperado);
    }
  });

  test("textos longos (acima do limite de argumentos de fromCharCode)", () => {
    const longo = "é€x".repeat(50000);
    expect(decodificarTexto(new TextEncoder().encode(longo))).toBe(longo);
  });
});
