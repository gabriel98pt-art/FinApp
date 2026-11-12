// A WebView é uma fronteira de confiança: o que ela envia é validado aqui antes de entrar na lógica.

import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import type { ItemTexto } from "@partilhado/utils/importacao/extrairExtratoPdf";

/** Um item de texto maior que isto não é de um extrato (um único campo). */
export const MAX_CARACTERES_ITEM = 1000;
/** Teto do texto de uma mensagem ANTES do `JSON.parse` (20 MB): um extrato real dá poucos MB
 *  (150000 itens de ~60 bytes são ~9 MB). Os limites de itens e de caracteres juntos permitiriam
 *  mais; este teto limita o total e uma mensagem maior é recusada sem ser lida. */
export const MAX_BYTES_MENSAGEM = 20 * 1024 * 1024;
/** A mensagem de erro da página só serve a quem depura: corta-se. */
const MAX_CARACTERES_ERRO = 200;

export type CodigoDaPagina = "paginas" | "itens" | "invalido";

export type MensagemLeitor =
  | { tipo: "pronto" }
  | { tipo: "progresso"; id: number; pagina: number; total: number }
  | { tipo: "itens"; id: number; paginas: ItemTexto[][] }
  | { tipo: "erro"; id: number; mensagem: string; codigo?: CodigoDaPagina };

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function ehItem(v: unknown): v is ItemTexto {
  return (
    ehObjeto(v) &&
    typeof v.str === "string" &&
    v.str.length <= MAX_CARACTERES_ITEM &&
    Array.isArray(v.transform) &&
    v.transform.length >= 6 &&
    v.transform.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

/** Páginas dentro dos limites: no máximo 60 páginas e 150000 itens no documento inteiro. */
function ehListaDePaginas(v: unknown): v is ItemTexto[][] {
  if (!Array.isArray(v) || v.length > LIMITES_IMPORTACAO.paginasPdf) return false;
  let itens = 0;
  for (const pagina of v) {
    if (!Array.isArray(pagina)) return false;
    itens += pagina.length;
    if (itens > LIMITES_IMPORTACAO.itensPdf) return false;
    if (!pagina.every(ehItem)) return false;
  }
  return true;
}

const ehInteiro = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

/** Interpreta o texto de uma mensagem da WebView; `null` quando não é uma mensagem válida. */
export function lerMensagem(texto: string): MensagemLeitor | null {
  if (texto.length > MAX_BYTES_MENSAGEM) return null;
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!ehObjeto(bruto)) return null;
  if (bruto.tipo === "pronto") return { tipo: "pronto" };
  if (!ehInteiro(bruto.id)) return null;
  if (bruto.tipo === "erro" && typeof bruto.mensagem === "string") {
    const codigo = bruto.codigo;
    return {
      tipo: "erro",
      id: bruto.id,
      mensagem: bruto.mensagem.slice(0, MAX_CARACTERES_ERRO),
      ...(codigo === "paginas" || codigo === "itens" || codigo === "invalido" ? { codigo } : {}),
    };
  }
  if (bruto.tipo === "progresso") {
    const { pagina, total } = bruto;
    if (!ehInteiro(pagina) || !ehInteiro(total)) return null;
    if (total < 1 || total > LIMITES_IMPORTACAO.paginasPdf || pagina < 1 || pagina > total) {
      return null;
    }
    return { tipo: "progresso", id: bruto.id, pagina, total };
  }
  if (bruto.tipo === "itens" && ehListaDePaginas(bruto.paginas)) {
    // Só `{ str, transform }`: campos a mais (`hasEOL`, `fontName`...) não passam.
    const paginas = bruto.paginas.map((p) => p.map(({ str, transform }) => ({ str, transform })));
    return { tipo: "itens", id: bruto.id, paginas };
  }
  return null;
}
