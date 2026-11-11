// Gera assets/prova/extrato-teste.pdf: um extrato ActivoBank FICTÍCIO de uma página, com as
// mesmas coordenadas dos testes de `src/utils/importacao/extrairExtratoPdf.test.ts`. Serve à
// prova da leitura de PDF na WebView (P0). Sem dependências; PDF 1.4 só com texto Helvetica.
import { writeFileSync } from "node:fs";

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

writeFileSync(new URL("../assets/prova/extrato-teste.pdf", import.meta.url), pdf, "latin1");
