// Lê o ficheiro que a pessoa escolheu para importar (cópia na cache feita pelo seletor): vê o
// tamanho ANTES de ler, decide o tipo pelo nome e pelos primeiros bytes e só então lê o texto.
// Apaga a cópia da cache no fim, qualquer que seja o resultado. Nunca regista o conteúdo nem o
// nome do ficheiro. A lógica de tipo, limites e descodificação é a de
// `src/utils/importacao/ficheiroImportacao.ts` (pura, testada e igual à da web).
import { File } from "expo-file-system";
import {
  LIMITES_IMPORTACAO,
  decodificarTexto,
  tipoDoFicheiro,
  type TipoFicheiro,
} from "@partilhado/utils/importacao/ficheiroImportacao";
import { decodificarOfx } from "./lerOfx";

export interface FicheiroEscolhido {
  uri: string;
  name: string;
  mimeType?: string;
}

export type LeituraFicheiro =
  | { tipo: "texto"; texto: string }
  /** Um PDF dentro do limite, em base64, para a WebView do pdf.js (ver `pdf/useLeitorPdf.tsx`). */
  | { tipo: "pdf"; base64: string }
  /** Os carregamentos da Meu TVDE (ver `carregamentosTvde.ts`). */
  | { tipo: "json"; texto: string }
  /** Um extrato OFX/QFX já descodificado (Windows-1252 ou UTF-8; ver `lerOfx.ts`). */
  | { tipo: "ofx"; texto: string }
  | { tipo: "erro"; erro: string };

/** Um JSON pela extensão ou pelo tipo do sistema (o `tipoDoFicheiro` partilhado só aceita CSV, TXT
 *  e PDF, e é da web, que está congelada). */
const pareceJson = (e: FicheiroEscolhido) =>
  e.name.trim().toLowerCase().endsWith(".json") ||
  (e.mimeType ?? "").toLowerCase().split(";")[0].trim() === "application/json";

/** Um OFX ou QFX pela extensão ou pelo tipo do sistema (o `tipoDoFicheiro` partilhado não o conhece). */
const pareceOfx = (e: FicheiroEscolhido) =>
  /\.(ofx|qfx)$/.test(e.name.trim().toLowerCase()) ||
  ["application/x-ofx", "application/ofx", "application/vnd.intu.qfx"].includes(
    (e.mimeType ?? "").toLowerCase().split(";")[0].trim(),
  );

/** Um PDF pelo nome ou pelo tipo do sistema (o conteúdo é que o confirma, em `tipoDoFicheiro`). */
const dizPdf = (e: FicheiroEscolhido) =>
  e.name.trim().toLowerCase().endsWith(".pdf") ||
  (e.mimeType ?? "").toLowerCase().split(";")[0].trim() === "application/pdf";

const BYTES_A_VER = 4096;
const MSG_FOLHA_DE_CALCULO =
  "Este ficheiro é uma folha de cálculo. Exporte o extrato em CSV ou PDF.";
const MSG_GRANDE = `O ficheiro é grande demais (máximo ${LIMITES_IMPORTACAO.bytesTexto / (1024 * 1024)} MB).`;

/** Quando o nome e o tipo do sistema não dizem o que o ficheiro é (partilhado de outra app, sem
 *  extensão ou com uma estranha), decide-se pelo conteúdo. `null` = continua recusado.
 *  `PK` é um zip (xlsx e afins); NUL nos primeiros 4 KB é binário; o resto é texto, e `OFXHEADER`
 *  ou `<OFX>` mandam-no pelo caminho do OFX. */
function tipoPeloConteudo(
  bytes: Uint8Array,
  tamanho: number,
): "texto" | "ofx" | { erro: string } | null {
  if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b)
    return { erro: MSG_FOLHA_DE_CALCULO };
  if (bytes.length === 0 || bytes.includes(0)) return null;
  if (tamanho > LIMITES_IMPORTACAO.bytesTexto) return { erro: MSG_GRANDE };
  const inicio = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return /OFXHEADER|<OFX>/i.test(inicio) ? "ofx" : "texto";
}

/** Os primeiros bytes (chegam 5 para reconhecer um PDF; 4 KB para o `tipoPeloConteudo`), sem ler o
 *  ficheiro todo. */
function primeirosBytes(ficheiro: File, tamanho: number): Uint8Array {
  if (tamanho === 0) return new Uint8Array();
  const alca = ficheiro.open();
  try {
    return alca.readBytesSync(Math.min(BYTES_A_VER, tamanho));
  } finally {
    alca.close();
  }
}

/** As únicas razões que vão para `erros_app`: frases fixas, escolhidas por reconhecer partes da
 *  mensagem do sistema. Nunca se copia texto livre (pode trazer o nome do ficheiro e, por ele, o
 *  banco). Sem correspondência: «outra». */
const RAZOES_CONHECIDAS: [RegExp, string][] = [
  [/no such file|not exist|not found|n[aã]o existe/i, "ficheiro inexistente"],
  [/permission|not permitted|operation not permitted|n[aã]o tem permiss/i, "sem permissão"],
  [/memory|mem[oó]ria/i, "sem memória"],
  [/network request failed/i, "pedido falhou"],
  [/cancel/i, "cancelado"],
  [/couldn.?t be opened|could not be opened|n[aã]o foi poss[ií]vel abrir/i, "não abriu"],
];

export function sanearRazao(mensagem: string): string {
  const razoes = RAZOES_CONHECIDAS.filter(([padrao]) => padrao.test(mensagem)).map(([, r]) => r);
  return razoes.length > 0 ? razoes.join(", ") : "outra";
}

/** Uma falha de leitura pela via do `File`, com a etapa (tamanho, abrir, bytes, base64) e o tamanho
 *  que se sabia. `razao` já vem saneada: é a única parte que vai para `erros_app`. */
export class ErroLeituraFicheiro extends Error {
  readonly razao: string;
  readonly code?: string;
  /** Porque falhou também a segunda via (o `fetch`), se foi tentada. */
  razaoAlternativa?: string;
  constructor(
    readonly etapa: string,
    readonly tamanho: number,
    causa: unknown,
  ) {
    super(causa instanceof Error ? causa.message : String(causa));
    if (causa instanceof Error) this.name = causa.name;
    const codigo = typeof causa === "object" && causa !== null && "code" in causa ? causa.code : "";
    if (typeof codigo === "string") this.code = codigo;
    this.razao = sanearRazao(this.message);
  }
}

/** O que a decisão do tipo precisa de um ficheiro, venha de onde vier. */
interface Fonte {
  tamanho: number;
  inicio: () => Uint8Array;
  bytes: () => Promise<Uint8Array>;
  base64: () => Promise<string>;
}

function fonteDoFicheiro(ficheiro: File): Fonte {
  const na = <T>(etapa: string, tamanho: number, f: () => T): T => {
    try {
      return f();
    } catch (e) {
      throw new ErroLeituraFicheiro(etapa, tamanho, e);
    }
  };
  const tamanho = na("tamanho", 0, () => ficheiro.size);
  return {
    tamanho,
    inicio: () => na("abrir", tamanho, () => primeirosBytes(ficheiro, tamanho)),
    bytes: async () => {
      try {
        return await ficheiro.bytes();
      } catch (e) {
        throw new ErroLeituraFicheiro("bytes", tamanho, e);
      }
    },
    base64: async () => {
      try {
        return await ficheiro.base64();
      } catch (e) {
        throw new ErroLeituraFicheiro("base64", tamanho, e);
      }
    },
  };
}

function bytesParaBase64(bytes: Uint8Array): string {
  let texto = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    texto += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(texto);
}

/** A segunda via, independente do `File` do expo: o `fetch` do React Native lê um `file://`. */
async function fonteAlternativa(uri: string): Promise<Fonte> {
  const bytes = new Uint8Array(await (await fetch(uri)).arrayBuffer());
  return {
    tamanho: bytes.length,
    inicio: () => bytes.slice(0, BYTES_A_VER),
    bytes: async () => bytes,
    base64: async () => bytesParaBase64(bytes),
  };
}

async function ler(escolhido: FicheiroEscolhido, fonte: Fonte): Promise<LeituraFicheiro> {
  const { tamanho } = fonte;
  if (pareceJson(escolhido)) {
    if (tamanho > LIMITES_IMPORTACAO.bytesTexto) return { tipo: "erro", erro: MSG_GRANDE };
    return { tipo: "json", texto: decodificarTexto(await fonte.bytes()) };
  }
  if (pareceOfx(escolhido)) {
    if (tamanho > LIMITES_IMPORTACAO.bytesTexto) return { tipo: "erro", erro: MSG_GRANDE };
    return { tipo: "ofx", texto: decodificarOfx(await fonte.bytes()) };
  }
  const inicio = tamanho === 0 ? new Uint8Array() : fonte.inicio();
  let tipo: TipoFicheiro | "ofx" = tipoDoFicheiro({
    nome: escolhido.name,
    mime: escolhido.mimeType,
    tamanho,
    primeirosBytes: inicio,
  });
  // Nome e tipo desconhecidos (ex. o extrato do Revolut partilhado): vê-se pelo conteúdo. Um
  // `.pdf` que não é PDF mantém a sua frase.
  if (typeof tipo === "object" && !dizPdf(escolhido))
    tipo = tipoPeloConteudo(inicio, tamanho) ?? tipo;
  if (typeof tipo === "object") return { tipo: "erro", erro: tipo.erro };
  if (tipo === "ofx") return { tipo: "ofx", texto: decodificarOfx(await fonte.bytes()) };
  // Só um PDF válido e dentro do limite de tamanho chega a ser lido (10 MB, ~13 MB em base64).
  if (tipo === "pdf") return { tipo: "pdf", base64: await fonte.base64() };
  return { tipo: "texto", texto: decodificarTexto(await fonte.bytes()) };
}

/** Uma falha de leitura (ou um ficheiro que não existe) lança (quem chama regista só a etapa, o
 *  tipo do erro e a razão saneada, e avisa). Se a via do `File` falhar, tenta-se o `fetch`; só se
 *  lança quando as duas falham. */
export async function lerFicheiroEscolhido(escolhido: FicheiroEscolhido): Promise<LeituraFicheiro> {
  const ficheiro = new File(escolhido.uri);
  try {
    // Sem `ficheiro.exists`: no simulador (SDK 58) dava `false` para um ficheiro que se lia bem. Um
    // ficheiro que não existe falha em `bytes()` (ou dá tamanho 0 e `bytes()` lança).
    try {
      return await ler(escolhido, fonteDoFicheiro(ficheiro));
    } catch (e) {
      if (!(e instanceof ErroLeituraFicheiro)) throw e;
      try {
        return await ler(escolhido, await fonteAlternativa(escolhido.uri));
      } catch (e2) {
        e.razaoAlternativa = sanearRazao(e2 instanceof Error ? e2.message : String(e2));
        throw e;
      }
    }
  } finally {
    try {
      ficheiro.delete();
    } catch {
      // A cópia fica na cache do sistema, que a limpa sozinho; não há conteúdo a registar.
      console.warn("Não foi possível apagar a cópia temporária do extrato.");
    }
  }
}
