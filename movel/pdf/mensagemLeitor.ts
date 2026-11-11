// A WebView é uma fronteira de confiança: o que ela envia é validado aqui antes de entrar na lógica.

import type { ItemTexto } from "@partilhado/utils/importacao/extrairExtratoPdf";

export type MensagemLeitor =
  | { tipo: "pronto" }
  | { tipo: "itens"; id: number; paginas: ItemTexto[][] }
  | { tipo: "erro"; id: number; mensagem: string };

const ehObjeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function ehItem(v: unknown): v is ItemTexto {
  return (
    ehObjeto(v) &&
    typeof v.str === "string" &&
    Array.isArray(v.transform) &&
    v.transform.length >= 6 &&
    v.transform.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

/** Interpreta o texto de uma mensagem da WebView; `null` quando não é uma mensagem válida. */
export function lerMensagem(texto: string): MensagemLeitor | null {
  let bruto: unknown;
  try {
    bruto = JSON.parse(texto);
  } catch {
    return null;
  }
  if (!ehObjeto(bruto)) return null;
  if (bruto.tipo === "pronto") return { tipo: "pronto" };
  if (typeof bruto.id !== "number") return null;
  if (bruto.tipo === "erro" && typeof bruto.mensagem === "string") {
    return { tipo: "erro", id: bruto.id, mensagem: bruto.mensagem };
  }
  if (
    bruto.tipo === "itens" &&
    Array.isArray(bruto.paginas) &&
    bruto.paginas.every((p) => Array.isArray(p) && p.every(ehItem))
  ) {
    return { tipo: "itens", id: bruto.id, paginas: bruto.paginas as ItemTexto[][] };
  }
  return null;
}
