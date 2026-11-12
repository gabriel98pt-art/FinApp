// Gera PDFs FICTÍCIOS de extratos, só com texto (PDF 1.4, Helvetica), para provar a leitura de PDF
// da app nativa. Sem dependências. Uso (em `movel/`):
//
//   node scripts/gerar-pdf-teste.mjs                  os casos de paridade, em build/pdfs-teste/
//   node scripts/gerar-pdf-teste.mjs --esforco <ttf>  e os dois PDFs de esforço (uma fonte TrueType
//                                                     do sistema embutida em CADA página)
//   node scripts/gerar-pdf-teste.mjs --prova          (re)gera assets/prova/extrato-teste.pdf, o
//                                                     ÚNICO PDF que vai para o git
//
// `build/` está fora do git: nenhum PDF gerado aqui se versiona (a fonte do esforço tem licença).
// As páginas, as coordenadas e as linhas esperadas vêm de `src/testes/casosPdf.ts` (as mesmas dos
// testes); o PDF é montado por `src/testes/construirPdf.ts`. Precisa de Node ≥ 22.18 (corre `.ts`
// sem compilar; os dois ficheiros só usam sintaxe apagável).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { CASOS_PDF } from "../../src/testes/casosPdf.ts";
import { construirPdf as construir } from "../../src/testes/construirPdf.ts";

/** Constrói um PDF a partir de `ItemTexto[][]`. `fontes`: TrueType em bruto (uma por página; a
 *  última repete-se), embutidas e comprimidas em cada página. Devolve os bytes. */
export function construirPdf(paginas, { fontes } = {}) {
  return construir(paginas, {
    fontes: fontes?.map((f) => new Uint8Array(f)),
    comprimir: (dados) => new Uint8Array(deflateSync(dados)),
  });
}

const pasta = (relativo) => fileURLToPath(new URL(relativo, import.meta.url));
const item = (str, x, y) => ({ str, transform: [1, 0, 0, 1, x, y] });

/** Uma página de texto livre com `n` movimentos fictícios (data, descrição e valor por linha). */
function paginaDeMovimentos(n, deslocamento = 0) {
  const itens = [item("Banco Exemplo - Extrato", 50, 820)];
  for (let i = 0; i < n; i++) {
    const k = deslocamento + i;
    const dia = String((k % 28) + 1).padStart(2, "0");
    const cents = String((k * 37) % 100).padStart(2, "0");
    const y = 800 - i * 12;
    itens.push(
      item(`${dia}/07/2026`, 50, y),
      item(`Compra Exemplo numero ${k + 1}`, 130, y),
      item(`-${(k % 90) + 1},${cents}`, 400, y),
    );
  }
  return itens;
}

/** Uma página com `n` itens curtos numa grelha (o pdf.js não devolve texto fora da folha). */
function paginaDeCelulas(n) {
  return Array.from({ length: n }, (_, i) =>
    item("a", 20 + (i % 40) * 13.5, 820 - Math.floor(i / 40) * 12),
  );
}

/** Os PDFs de paridade e de limites, por nome de ficheiro. */
export function pdfsDeParidade() {
  const saida = new Map();
  for (const c of CASOS_PDF) saida.set(c.ficheiro, construirPdf(c.paginas));
  // `%PDF-` seguido de lixo: o pdf.js recusa («Não foi possível processar este PDF.»).
  saida.set(
    "lixo.pdf",
    new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1, 2, 3, 4, 5, 250, 251, 252, 253, 254, 255]),
  );
  // 61 páginas: acima do limite de 60, recusa antes de ler qualquer página.
  saida.set(
    "61-paginas.pdf",
    construirPdf(Array.from({ length: 61 }, () => CASOS_PDF[4].paginas[0])),
  );
  // 60 páginas com 2600 itens cada = 156000 itens: acima do limite de 150000.
  saida.set(
    "itens-demais.pdf",
    construirPdf(Array.from({ length: 60 }, () => paginaDeCelulas(2600))),
  );
  return saida;
}

/** Os dois PDFs de esforço: 40 páginas e perto de 10 MB, com ~60 movimentos por página e uma
 *  fonte TrueType embutida em cada. Os movimentos são fictícios; a fonte NÃO se versiona. */
export function pdfsDeEsforco(caminhoDaFonte) {
  const fonte = readFileSync(caminhoDaFonte);
  const paginas = (n) => Array.from({ length: n }, (_, p) => paginaDeMovimentos(60, p * 60));
  const quarenta = construirPdf(paginas(40), { fontes: [fonte] });
  // Páginas até ~9,5 MB (cada página custa o mesmo, por causa da fonte), no máximo 60.
  const porPagina = quarenta.length / 40;
  const n = Math.max(1, Math.min(60, Math.floor((9.5 * 1024 * 1024) / porPagina)));
  return new Map([
    ["esforco-40-paginas.pdf", quarenta],
    ["esforco-perto-de-10mb.pdf", construirPdf(paginas(n), { fontes: [fonte] })],
  ]);
}

/** O PDF da prova da P0 (assets/prova/extrato-teste.pdf): o texto vai em Helvetica sem o
 *  `/Encoding`, byte a byte como foi versionado. */
function pdfDaProva() {
  const itens = [
    ["ActivoBank EXTRATO COMBINADO 2026/003", 60, 780],
    ["SALDO INICIAL", 46, 500],
    ["190.14", 528, 500],
    ["3.02", 56.7, 396],
    ["3.02", 87.3, 396],
    ["340.00", 356.3, 396],
    ["530.14", 528, 396],
    ["TRF. P/O ALGUEM", 114.5, 396.8],
    ["3.02", 56.7, 386.6],
    ["3.02", 87.3, 386.6],
    ["275.00", 356.3, 386.6],
    ["255.14", 528, 386.6],
    ["TRF P/ OUTREM LDA", 114.5, 387.4],
    ["3.03", 56.7, 377.2],
    ["3.03", 87.3, 377.2],
    ["0.48", 356.3, 377.2],
    ["255.62", 528, 377.2],
    ["CASHBACK LOJA", 114.5, 378],
  ];

  const escapar = (s) => s.replace(/[\\()]/g, "\\$&");
  const conteudo = `BT\n/F1 8 Tf\n${itens
    .map(([s, x, y]) => `1 0 0 1 ${x} ${y} Tm (${escapar(s)}) Tj`)
    .join("\n")}\nET`;

  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${conteudo.length} >>\nstream\n${conteudo}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  let pdf = "%PDF-1.4\n";
  const posicoes = [];
  objetos.forEach((o, i) => {
    posicoes.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  for (const p of posicoes) pdf += `${String(p).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

  return pdf;
}

function escrever(destino, pdfs) {
  mkdirSync(destino, { recursive: true });
  for (const [nome, bytes] of pdfs) {
    writeFileSync(`${destino}/${nome}`, bytes);
    console.log(`${nome}: ${(bytes.length / 1024).toFixed(0)} KB`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const destino = pasta("../build/pdfs-teste");
  if (args.includes("--prova")) {
    writeFileSync(pasta("../assets/prova/extrato-teste.pdf"), pdfDaProva(), "latin1");
  } else {
    escrever(destino, pdfsDeParidade());
    const i = args.indexOf("--esforco");
    if (i >= 0) escrever(destino, pdfsDeEsforco(args[i + 1]));
  }
}
