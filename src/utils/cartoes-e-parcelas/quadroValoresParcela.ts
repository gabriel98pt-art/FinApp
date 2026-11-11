// O quadro de «Valores por mês» de uma parcela (`pages/FolhaValoresParcela.tsx`), em função pura
// para a app nativa. NÃO há cálculo novo: são as contas que a folha da web faz dentro do
// componente, com o mesmo critério. A web continua com a sua cópia.
//
// A soma dos meses que não bate com o total é só um AVISO (a web nunca impede de guardar: um
// serviço como a Klarna pode cobrar um total um pouco diferente do registado). Cada mês grava-se
// sozinho, por isso nem faria sentido recusar uma soma a meio do acerto.

import type { Cents, DespesaCorrente, IsoDate, Parcela, YearMonth } from "../../types";
import { espelhosDoMes } from "./acoesParcela";
import {
  estaEfetivamentePaga,
  mesesDaParcela,
  valorBaseDaParcela,
  valorDaParcela,
} from "./parcelas";

/** O que a nota de um mês já pago diz: o lançamento em Despesas é corrigido junto; pago pelo
 *  cartão (débito direto) só muda o cálculo da parcela; pago sem lançamento ligado também. */
export type AvisoMesPago = "espelho" | "debitoDireto" | "semEspelho";

export interface MesDoQuadro {
  mes: YearMonth;
  /** O que vale hoje (o ajuste, se houver; senão a divisão automática). */
  atual: Cents;
  ajustado: boolean;
  /** O que vale sem ajuste. */
  automatico: Cents;
  paga: boolean;
  aviso: AvisoMesPago | null;
}

export interface QuadroValores {
  meses: MesDoQuadro[];
  total: Cents;
  /** A soma do que vale em cada mês. */
  soma: Cents;
  /** `soma - total`: positivo = acima do total. */
  diferenca: Cents;
}

export function quadroDeValores(
  p: Parcela,
  despesas: DespesaCorrente[],
  mesRef: YearMonth,
  hoje: IsoDate,
): QuadroValores {
  const meses = mesesDaParcela(p).map((mes, idx): MesDoQuadro => {
    const paga = estaEfetivamentePaga(p, mes, mesRef, hoje);
    return {
      mes,
      atual: valorDaParcela(p, mes),
      ajustado: p.overridePorMes?.[mes] != null,
      automatico: valorBaseDaParcela(p, idx),
      paga,
      aviso: !paga
        ? null
        : espelhosDoMes(p, mes, despesas).length > 0
          ? "espelho"
          : p.autoDebit
            ? "debitoDireto"
            : "semEspelho",
    };
  });
  const soma = meses.reduce((s, m) => s + m.atual, 0);
  return { meses, total: p.total, soma, diferenca: soma - p.total };
}

/** O botão Guardar de um mês só acende com um valor positivo e diferente do que já vale. */
export function podeGuardarValor(rascunho: Cents | null, atual: Cents): boolean {
  return rascunho !== null && Number.isInteger(rascunho) && rascunho > 0 && rascunho !== atual;
}
