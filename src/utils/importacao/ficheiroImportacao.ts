// Ler um ficheiro de extrato escolhido no telemóvel: que tipo é, se cabe nos limites e como se
// passa dos bytes a texto. É puro (sem APIs do browser nem do telemóvel): a app nativa lê os bytes
// com o expo-file-system e chama estas funções. A web não a usa (tem o `FileReader`); a paridade
// entre as duas está em `src/testes/casosImportacao.ts`.

export const LIMITES_IMPORTACAO = {
  /** CSV e TXT: 2 MB. */
  bytesTexto: 2 * 1024 * 1024,
  /** PDF: 10 MB. */
  bytesPdf: 10 * 1024 * 1024,
  /** PDF: páginas (acima disto recusa-se antes de ler qualquer uma). */
  paginasPdf: 60,
  /** PDF: itens de texto no documento inteiro (acima disto a leitura para). */
  itensPdf: 150000,
  /** PDF: tempo máximo de leitura, em ms. */
  msPdf: 90000,
  /** Linhas de extrato reconhecidas numa só importação. */
  linhas: 2000,
} as const;

export interface EntradaTipoFicheiro {
  nome: string;
  /** O tipo que o sistema diz (pode faltar ou vir errado). */
  mime?: string;
  /** Tamanho em bytes. */
  tamanho: number;
  /** Os primeiros bytes do ficheiro (bastam 5 para reconhecer um PDF). */
  primeirosBytes: Uint8Array;
}

export type TipoFicheiro = "texto" | "pdf" | { erro: string };

const MIME_TEXTO = new Set([
  "text/csv",
  "text/plain",
  "text/tab-separated-values",
  "text/comma-separated-values",
  "application/csv",
  "application/vnd.ms-excel",
]);
const EXTENSOES_TEXTO = new Set(["csv", "txt", "tsv", "text"]);

const MAX_TEXTO_MB = LIMITES_IMPORTACAO.bytesTexto / (1024 * 1024);
const MAX_PDF_MB = LIMITES_IMPORTACAO.bytesPdf / (1024 * 1024);

/** `%PDF-` (25 50 44 46 2D): o PDF começa sempre assim. */
function comecaPorPdf(b: Uint8Array): boolean {
  return (
    b.length >= 5 &&
    b[0] === 0x25 &&
    b[1] === 0x50 &&
    b[2] === 0x44 &&
    b[3] === 0x46 &&
    b[4] === 0x2d
  );
}

/** O tipo vê-se pela extensão e pelo conteúdo. Um PDF tem de começar por `%PDF-` (o nome não
 *  chega: um `.pdf` que é outra coisa não se lê). Um ficheiro que começa por `%PDF-` é PDF mesmo
 *  com outro nome. CSV e TXT veem-se pela extensão ou pelo tipo do sistema. Os limites de
 *  tamanho valem para cada tipo. */
export function tipoDoFicheiro(e: EntradaTipoFicheiro): TipoFicheiro {
  const nome = e.nome.trim().toLowerCase();
  const extensao = nome.includes(".") ? nome.slice(nome.lastIndexOf(".") + 1) : "";
  const mime = (e.mime ?? "").toLowerCase().split(";")[0].trim();
  const dizPdf = extensao === "pdf" || mime === "application/pdf";

  if (comecaPorPdf(e.primeirosBytes)) {
    return e.tamanho > LIMITES_IMPORTACAO.bytesPdf
      ? { erro: `O PDF é grande demais (máximo ${MAX_PDF_MB} MB).` }
      : "pdf";
  }
  if (dizPdf) return { erro: "Este ficheiro não é um PDF válido." };

  const ehTexto =
    EXTENSOES_TEXTO.has(extensao) || MIME_TEXTO.has(mime) || (extensao === "" && mime === "");
  if (!ehTexto) return { erro: "Escolha um ficheiro CSV, TXT, OFX ou PDF." };
  return e.tamanho > LIMITES_IMPORTACAO.bytesTexto
    ? { erro: `O ficheiro é grande demais (máximo ${MAX_TEXTO_MB} MB).` }
    : "texto";
}

/** Descodifica UTF-8 como o `TextDecoder` e o `FileReader` do browser: byte inválido vira U+FFFD,
 *  cada sequência truncada ou inválida dá UM U+FFFD (a regra do padrão WHATWG). Não tira a BOM
 *  (quem chama já a tirou). */
function utf8(bytes: Uint8Array, de: number): string {
  const partes: string[] = [];
  let pendente: number[] = [];
  const despejar = () => {
    if (pendente.length) {
      partes.push(String.fromCharCode(...pendente));
      pendente = [];
    }
  };
  let i = de;
  while (i < bytes.length) {
    // `fromCharCode(...)` tem limite de argumentos: despeja aos poucos, a cada volta (um bloco
    // grande de bytes inválidos nunca chega ao ramo do carácter válido).
    if (pendente.length >= 4096) despejar();
    const b = bytes[i];
    let codigo: number;
    let falta = 0;
    let baixo = 0x80;
    let alto = 0xbf;
    if (b < 0x80) {
      codigo = b;
    } else if (b >= 0xc2 && b <= 0xdf) {
      falta = 1;
      codigo = b & 0x1f;
    } else if (b >= 0xe0 && b <= 0xef) {
      falta = 2;
      codigo = b & 0x0f;
      if (b === 0xe0) baixo = 0xa0;
      if (b === 0xed) alto = 0x9f;
    } else if (b >= 0xf0 && b <= 0xf4) {
      falta = 3;
      codigo = b & 0x07;
      if (b === 0xf0) baixo = 0x90;
      if (b === 0xf4) alto = 0x8f;
    } else {
      pendente.push(0xfffd);
      i++;
      continue;
    }
    i++;
    let valida = true;
    while (falta > 0) {
      const c = bytes[i];
      if (c === undefined || c < baixo || c > alto) {
        valida = false;
        break;
      }
      baixo = 0x80;
      alto = 0xbf;
      codigo = (codigo << 6) | (c & 0x3f);
      i++;
      falta--;
    }
    if (!valida) {
      pendente.push(0xfffd);
      continue;
    }
    if (codigo > 0xffff) {
      codigo -= 0x10000;
      pendente.push(0xd800 + (codigo >> 10), 0xdc00 + (codigo & 0x3ff));
    } else {
      pendente.push(codigo);
    }
  }
  despejar();
  return partes.join("");
}

/** UTF-16: um par de bytes por unidade de código. Um byte a mais no fim vira U+FFFD, como no
 *  browser. Unidades isoladas ficam como estão (o `FileReader` mantém-nas; o `TextDecoder` troca
 *  por U+FFFD: aqui segue-se o `TextDecoder`, que é o que o padrão manda). */
function utf16(bytes: Uint8Array, de: number, littleEndian: boolean): string {
  const unidades: number[] = [];
  let i = de;
  for (; i + 1 < bytes.length; i += 2) {
    unidades.push(littleEndian ? bytes[i] | (bytes[i + 1] << 8) : (bytes[i] << 8) | bytes[i + 1]);
  }
  // Byte a mais no fim: um U+FFFD, mas se a última unidade é uma alta solta ela já vira U+FFFD
  // (abaixo) e o padrão dá um só, não dois.
  if (i < bytes.length) {
    const ultima = unidades[unidades.length - 1];
    if (ultima === undefined || ultima < 0xd800 || ultima > 0xdbff) unidades.push(0xfffd);
  }
  // Troca unidades soltas (meio par) por U+FFFD, como o padrão.
  for (let k = 0; k < unidades.length; k++) {
    const u = unidades[k];
    if (u >= 0xd800 && u <= 0xdbff) {
      const seguinte = unidades[k + 1];
      if (seguinte !== undefined && seguinte >= 0xdc00 && seguinte <= 0xdfff) k++;
      else unidades[k] = 0xfffd;
    } else if (u >= 0xdc00 && u <= 0xdfff) {
      unidades[k] = 0xfffd;
    }
  }
  const partes: string[] = [];
  for (let k = 0; k < unidades.length; k += 4096) {
    partes.push(String.fromCharCode(...unidades.slice(k, k + 4096)));
  }
  return partes.join("");
}

/** Os bytes de um ficheiro de texto como o `FileReader.readAsText`: a BOM manda (UTF-8, UTF-16LE
 *  ou UTF-16BE), sem BOM é UTF-8, byte inválido vira U+FFFD (um Latin-1 «é» sozinho NÃO se
 *  recupera, tal como na web) e a BOM sai do texto. Escrito à mão porque não se pode contar com o
 *  `TextDecoder` no Hermes; o teste compara-o com o do Node em muitos casos. */
export function decodificarTexto(bytes: Uint8Array): string {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return utf8(bytes, 3);
  }
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return utf16(bytes, 2, true);
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return utf16(bytes, 2, false);
  return utf8(bytes, 0);
}
