// O ficheiro que chegou de fora (Partilhar › FinApp, app Ficheiros). O iOS faz uma CÓPIA na pasta da
// própria app (`Documents/Inbox/` ou, ao partilhar a partir de outra app, `tmp/<id>-Inbox/`) e abre-a
// com um URL `file://` (ver `INFO_PLIST_FICHEIROS` em `app.config.ts`). O URL chega antes de haver conta (arranque a frio, login): fica aqui e o ecrã
// Importar toma-o quando a conta estiver carregada. Só vive na memória e caduca em 10 min. A cópia
// que já não vai ser lida (substituída, caducada, descartada) apaga-se do disco.
import { File, Paths } from "expo-file-system";
import { create } from "zustand";

export const VALIDADE_FICHEIRO_MS = 10 * 60 * 1000;

/** De que pasta da app veio a cópia. Serve só para o registo de erros (nunca o caminho). */
export type PastaRecebido = "Documents/Inbox" | "tmp/Inbox";

export interface FicheiroRecebido {
  uri: string;
  name: string;
  pasta: PastaRecebido;
}

/** No aparelho o mesmo caminho pode vir com ou sem `/private` à frente (`/private/var` = `/var`). */
const semPrivate = (caminho: string) => caminho.replace(/^\/private(?=\/)/, "");

function caminhoDe(url: string): string | null {
  if (!/^file:\/\//i.test(url)) return null;
  try {
    return semPrivate(decodeURIComponent(url.replace(/^file:\/\//i, "").split(/[?#]/)[0]));
  } catch {
    // Um `%` mal formado: não é um ficheiro que o iOS nos tenha dado.
    return null;
  }
}

/** Só um `file://` dentro da própria app, sem `..`: `Documents/Inbox/` ou `tmp/<id>-Inbox/` (o
 *  contentor é a pasta acima de `Documents`). Qualquer outro caminho é recusado.
 *  Devolve o endereço, o nome (último segmento, descodificado) e a pasta, ou `null`. */
export function lerFicheiroRecebido(
  url: string,
  pastaDocumentos: string = Paths.document.uri,
): FicheiroRecebido | null {
  const caminho = caminhoDe(url);
  const documentos = caminhoDe(pastaDocumentos)?.replace(/\/+$/, "");
  if (!caminho || !documentos) return null;
  const contentor = documentos.slice(0, documentos.lastIndexOf("/"));
  const pasta = (base: string, qual: PastaRecebido): FicheiroRecebido | null => {
    if (!caminho.startsWith(base)) return null;
    const segmentos = caminho.slice(base.length).split("/");
    if (segmentos.some((s) => s === "" || s === "." || s === "..")) return null;
    return { uri: url, name: segmentos[segmentos.length - 1], pasta: qual };
  };
  const noTmp = caminho.startsWith(`${contentor}/tmp/`)
    ? /^\/tmp\/[^/]+-Inbox\//.exec(caminho.slice(contentor.length))
    : null;
  return (
    pasta(`${documentos}/Inbox/`, "Documents/Inbox") ??
    (noTmp ? pasta(contentor + noTmp[0], "tmp/Inbox") : null)
  );
}

/** Apaga a cópia; nunca regista o nome nem o caminho (podem dizer de que banco é o extrato). */
export function apagarCopia(ficheiro: FicheiroRecebido): void {
  try {
    new File(ficheiro.uri).delete();
  } catch {
    // Fica na Inbox da própria app (nada sai dela); a próxima chegada não depende desta.
    console.warn("Não foi possível apagar a cópia do ficheiro recebido.");
  }
}

interface Estado {
  ficheiro: FicheiroRecebido | null;
  recebidoEm: number;
  /** Um ficheiro novo substitui (e apaga) o que ainda esperava. */
  guardar: (ficheiro: FicheiroRecebido, agora: number) => void;
  /** Devolve o ficheiro (se ainda for válido) e esvazia; o caducado apaga-se. Uma só vez. */
  tomar: (agora: number) => FicheiroRecebido | null;
  /** Deita fora (e apaga) o que esperava: troca de conta ou sair. */
  descartar: () => void;
}

export const useFicheiroRecebidoStore = create<Estado>((set, get) => ({
  ficheiro: null,
  recebidoEm: 0,
  guardar: (ficheiro, agora) => {
    const antes = get().ficheiro;
    if (antes && antes.uri !== ficheiro.uri) apagarCopia(antes);
    set({ ficheiro, recebidoEm: agora });
  },
  tomar: (agora) => {
    const { ficheiro, recebidoEm } = get();
    set({ ficheiro: null });
    if (ficheiro === null) return null;
    if (agora - recebidoEm <= VALIDADE_FICHEIRO_MS) return ficheiro;
    apagarCopia(ficheiro);
    return null;
  },
  descartar: () => {
    const { ficheiro } = get();
    set({ ficheiro: null });
    if (ficheiro) apagarCopia(ficheiro);
  },
}));
