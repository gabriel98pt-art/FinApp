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

/** Os primeiros bytes (chegam 5 para reconhecer um PDF), sem ler o ficheiro todo. */
function primeirosBytes(ficheiro: File, tamanho: number): Uint8Array {
  if (tamanho === 0) return new Uint8Array();
  const alca = ficheiro.open();
  try {
    return alca.readBytesSync(Math.min(8, tamanho));
  } finally {
    alca.close();
  }
}

/** Uma falha de leitura (ou um ficheiro que não existe) lança (quem chama regista só o tipo do erro e avisa). */
export async function lerFicheiroEscolhido(escolhido: FicheiroEscolhido): Promise<LeituraFicheiro> {
  const ficheiro = new File(escolhido.uri);
  try {
    // Sem `ficheiro.exists`: no simulador (SDK 58) dava `false` para um ficheiro que se lia bem. Um
    // ficheiro que não existe falha em `bytes()` (ou dá tamanho 0 e `bytes()` lança).
    const tamanho = ficheiro.size;
    if (pareceJson(escolhido)) {
      if (tamanho > LIMITES_IMPORTACAO.bytesTexto) {
        const mb = LIMITES_IMPORTACAO.bytesTexto / (1024 * 1024);
        return { tipo: "erro", erro: `O ficheiro é grande demais (máximo ${mb} MB).` };
      }
      return { tipo: "json", texto: decodificarTexto(await ficheiro.bytes()) };
    }
    if (pareceOfx(escolhido)) {
      if (tamanho > LIMITES_IMPORTACAO.bytesTexto) {
        const mb = LIMITES_IMPORTACAO.bytesTexto / (1024 * 1024);
        return { tipo: "erro", erro: `O ficheiro é grande demais (máximo ${mb} MB).` };
      }
      return { tipo: "ofx", texto: decodificarOfx(await ficheiro.bytes()) };
    }
    const tipo = tipoDoFicheiro({
      nome: escolhido.name,
      mime: escolhido.mimeType,
      tamanho,
      primeirosBytes: primeirosBytes(ficheiro, tamanho),
    });
    if (typeof tipo === "object") return { tipo: "erro", erro: tipo.erro };
    // Só um PDF válido e dentro do limite de tamanho chega a ser lido (10 MB, ~13 MB em base64).
    if (tipo === "pdf") return { tipo: "pdf", base64: await ficheiro.base64() };
    return { tipo: "texto", texto: decodificarTexto(await ficheiro.bytes()) };
  } finally {
    try {
      ficheiro.delete();
    } catch {
      // A cópia fica na cache do sistema, que a limpa sozinho; não há conteúdo a registar.
      console.warn("Não foi possível apagar a cópia temporária do extrato.");
    }
  }
}
