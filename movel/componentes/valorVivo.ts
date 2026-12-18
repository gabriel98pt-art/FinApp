// Interpolação pura de valores monetários formatados para a animação de «números vivos»
// (`ValorGrande` em `QuadroResumo.tsx`). Sem estado nem efeitos: fácil de testar e reutilizar.
import { formatCents, parseMoney } from "@partilhado/utils/dinheiro/money";
import { partirValor } from "@partilhado/utils/dinheiro/partirValor";

export interface ValorExtraido {
  /** Valor em cêntimos com sinal (negativo se tiver `−` ou `-`). */
  centimos: number;
  /** Prefixo sem sinal, ex.: `"€"` ou `"R$"`. */
  simbolo: string;
  /** Sufixo eventual (ex.: `"%"`). */
  sufixo: string;
  /** Se o texto original inclui vírgula decimal (ex.: `",38"`). */
  temCentavos: boolean;
}

/** Extrai o valor em cêntimos e o símbolo de um texto formatado (ex.: `"−€ 1.234,56"`).
 *  Devolve `null` se não for um valor monetário reconhecível (ex.: nome de categoria ou `"••••"`). */
export function extrairValorNumerico(texto: string): ValorExtraido | null {
  const p = partirValor(texto);
  if (!p) return null;
  const trimPrefixo = p.prefixo.trim();
  const negativo = trimPrefixo.startsWith("−") || trimPrefixo.startsWith("-");
  const simbolo = trimPrefixo.replace(/^[−-]\s*/, "").trim();
  const numeroBruto = `${p.inteiro}${p.centavos}`;
  const abs = parseMoney(numeroBruto);
  if (abs === null || !Number.isFinite(abs)) return null;
  return {
    centimos: negativo ? -abs : abs,
    simbolo,
    sufixo: p.sufixo,
    temCentavos: p.centavos !== "",
  };
}

/** Curva cúbica de desaceleração (arranca depressa e assenta sem saltar). */
export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 3;
}

/** Formata um quadro intermédio entre `deTexto` e `paraTexto` no instante `t` (0..1).
 *  No fim (`t >= 1`) ou se os símbolos diferirem, devolve `paraTexto` exato. */
export function interpolarValorTexto(deTexto: string, paraTexto: string, t: number): string {
  if (t >= 1 || deTexto === paraTexto) return paraTexto;
  const de = extrairValorNumerico(deTexto);
  const para = extrairValorNumerico(paraTexto);
  if (!de || !para || de.simbolo !== para.simbolo || de.sufixo !== para.sufixo) {
    return paraTexto;
  }
  const e = easeOutCubic(t);
  const atual = Math.round(de.centimos + (para.centimos - de.centimos) * e);
  const sinal = atual < 0 ? "−" : "";
  const corpo = para.temCentavos
    ? formatCents(Math.abs(atual))
    : formatCents(Math.round(Math.abs(atual) / 100) * 100).slice(0, -3);
  const prefixo = para.simbolo ? `${sinal}${para.simbolo} ` : sinal;
  return `${prefixo}${corpo}${para.sufixo}`;
}
