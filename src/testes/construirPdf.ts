// Constrói um PDF só com texto a partir de `ItemTexto[][]` (o que os leitores por banco esperam).
// Serve aos testes: os PDFs FICTÍCIOS de `movel/scripts/gerar-pdf-teste.mjs` e a prova com o
// pdf.js verdadeiro em Node (`construirPdf.test.ts`). Pura (sem Node): quem quer comprimir passa
// `comprimir`. Só usa a posição X e Y de cada item (`transform[4]` e `transform[5]`), em letra de
// 8 pontos; PDF 1.4, uma página A4 por entrada.
import type { ItemTexto } from "../utils/importacao/extrairExtratoPdf";

export interface OpcoesPdf {
  /** Uma fonte TrueType por página (repete-se a última se faltarem), embutida em cada página: é o
   *  que pesa na memória do leitor (teste de esforço). Sem isto o texto usa a Helvetica. */
  fontes?: Uint8Array[];
  /** Comprime um fluxo (Flate); sem isto as fontes vão em bruto. */
  comprimir?: (dados: Uint8Array) => Uint8Array;
}

/** Texto em WinAnsi (um byte por carácter): o suficiente para PT-PT e o euro (0x80). */
function paraWinAnsi(texto: string): string {
  let saida = "";
  for (const c of texto) {
    const codigo = c.codePointAt(0) ?? 63;
    if (c === "€") saida += "\x80";
    else if (codigo < 0x80 || (codigo >= 0xa0 && codigo <= 0xff)) saida += c;
    else saida += "?";
  }
  return saida;
}

const escapar = (s: string) => s.replace(/[\\()]/g, "\\$&");

/** Cada carácter (já em Latin-1) como um byte. */
function bytesDe(texto: string): Uint8Array {
  const b = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i++) b[i] = texto.charCodeAt(i) & 0xff;
  return b;
}

function juntar(partes: Uint8Array[]): Uint8Array {
  const total = partes.reduce((n, p) => n + p.length, 0);
  const saida = new Uint8Array(total);
  let pos = 0;
  for (const p of partes) {
    saida.set(p, pos);
    pos += p.length;
  }
  return saida;
}

export function construirPdf(paginas: ItemTexto[][], opcoes: OpcoesPdf = {}): Uint8Array {
  const fontes = opcoes.fontes ?? [];
  const corpos: Uint8Array[][] = []; // objeto n (1-based) = corpos[n - 1]
  const novo = (...partes: (string | Uint8Array)[]) => {
    corpos.push(partes.map((p) => (typeof p === "string" ? bytesDe(p) : p)));
    return corpos.length; // o número do objeto
  };

  // 1 e 2 reservam-se já (o catálogo aponta para as páginas); preenchem-se no fim.
  corpos.push([], []);
  const nPagina: number[] = [];

  paginas.forEach((itens, i) => {
    const conteudo = `BT\n/F1 8 Tf\n${itens
      .map(
        (it) =>
          `1 0 0 1 ${it.transform[4]} ${it.transform[5]} Tm (${escapar(paraWinAnsi(it.str))}) Tj`,
      )
      .join("\n")}\nET`;
    const nConteudo = novo(`<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`);

    let nFonte: number;
    if (fontes.length > 0) {
      const ttf = fontes[Math.min(i, fontes.length - 1)];
      const fluxo = opcoes.comprimir ? opcoes.comprimir(ttf) : ttf;
      const filtro = opcoes.comprimir ? " /Filter /FlateDecode" : "";
      const nFicheiro = novo(
        `<< /Length ${fluxo.length} /Length1 ${ttf.length}${filtro} >>\nstream\n`,
        fluxo,
        "\nendstream",
      );
      const nome = `FonteTeste${i + 1}`;
      const nDescritor = novo(
        `<< /Type /FontDescriptor /FontName /${nome} /Flags 32 /FontBBox [-200 -250 1200 950] ` +
          `/ItalicAngle 0 /Ascent 900 /Descent -200 /CapHeight 700 /StemV 80 /FontFile2 ${nFicheiro} 0 R >>`,
      );
      nFonte = novo(
        `<< /Type /Font /Subtype /TrueType /BaseFont /${nome} /FirstChar 32 /LastChar 255 ` +
          `/Widths [${new Array(224).fill(600).join(" ")}] /Encoding /WinAnsiEncoding ` +
          `/FontDescriptor ${nDescritor} 0 R >>`,
      );
    } else {
      nFonte = novo(
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      );
    }
    nPagina.push(
      novo(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${nConteudo} 0 R ` +
          `/Resources << /Font << /F1 ${nFonte} 0 R >> >> >>`,
      ),
    );
  });

  corpos[0] = [bytesDe("<< /Type /Catalog /Pages 2 0 R >>")];
  corpos[1] = [
    bytesDe(
      `<< /Type /Pages /Kids [${nPagina.map((n) => `${n} 0 R`).join(" ")}] /Count ${nPagina.length} >>`,
    ),
  ];

  const partes: Uint8Array[] = [bytesDe("%PDF-1.4\n")];
  let tamanho = partes[0].length;
  const posicoes: number[] = [];
  corpos.forEach((corpo, i) => {
    posicoes.push(tamanho);
    const objeto = juntar([bytesDe(`${i + 1} 0 obj\n`), ...corpo, bytesDe("\nendobj\n")]);
    partes.push(objeto);
    tamanho += objeto.length;
  });
  const xref =
    `xref\n0 ${corpos.length + 1}\n0000000000 65535 f \n` +
    posicoes.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${corpos.length + 1} /Root 1 0 R >>\nstartxref\n${tamanho}\n%%EOF\n`;
  partes.push(bytesDe(xref));
  return juntar(partes);
}
