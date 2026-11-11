// Copia o pdf.js (leitor e worker) para assets/pdfjs/, com a extensão `.pdfjs` que o Metro trata
// como recurso. A WebView escondida recebe-os como texto (ver pdf/htmlLeitorPdf.ts). Corre no
// `postinstall`; a pasta não vai para o git (é gerada a partir de node_modules).
import { copyFileSync, mkdirSync } from "node:fs";

const origem = new URL("../node_modules/pdfjs-dist/build/", import.meta.url);
const destino = new URL("../assets/pdfjs/", import.meta.url);
mkdirSync(destino, { recursive: true });
copyFileSync(new URL("pdf.min.mjs", origem), new URL("leitor.pdfjs", destino));
copyFileSync(new URL("pdf.worker.min.mjs", origem), new URL("trabalhador.pdfjs", destino));
