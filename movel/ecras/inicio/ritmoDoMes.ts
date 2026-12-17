// Cálculo puro do «ritmo do mês» para o cartão principal do Início (inspirado no Copilot Money):
// compara a percentagem das receitas já gasta com a percentagem de dias já passados no mês atual.
import type { Cents, IsoDate, YearMonth } from "@partilhado/types";
import { mesDe } from "@partilhado/utils/lancamentos/calculos";

export interface RitmoDoMes {
  /** Percentagem preenchida na barra (0..100). */
  pctBarra: number;
  /** Posição do marcador do dia atual na barra (0..100), ou `null` fora do mês corrente. */
  pctDia: number | null;
  /** Rótulo principal curto à esquerda (ex.: «No ritmo do mês · dia 17 de 31»). */
  rotulo: string;
  /** Rótulo curto à direita (ex.: «52% gasto»), omitido quando vazio. */
  detalhe: string | null;
  /** Verdadeiro quando as despesas já ultrapassaram as receitas do mês. */
  estourou: boolean;
}

/** Número de dias de um `YearMonth` (lida com anos bissextos). */
export function diasNoMes(mes: YearMonth): number {
  const ano = Number(mes.slice(0, 4));
  const m = Number(mes.slice(5, 7));
  return new Date(ano, m, 0).getDate();
}

export function calcularRitmoDoMes({
  receitas,
  despesas,
  mes,
  hoje,
}: {
  receitas: Cents;
  despesas: Cents;
  mes: YearMonth;
  hoje: IsoDate;
}): RitmoDoMes | null {
  if (receitas <= 0 && despesas <= 0) return null;

  const estourou = despesas > receitas;
  const pctReal = receitas > 0 ? Math.round((despesas / receitas) * 100) : 100;
  const pctBarra = receitas > 0 ? Math.min(100, (despesas / receitas) * 100) : 100;
  const mesCorrente = mes === mesDe(hoje);

  if (mesCorrente) {
    const totalDias = diasNoMes(mes);
    const dia = Math.max(1, Math.min(totalDias, Number(hoje.slice(8, 10))));
    const pctDia = (dia / totalDias) * 100;
    const diaTexto = `dia ${dia} de ${totalDias}`;
    const estado = estourou
      ? "Acima das receitas"
      : pctReal <= pctDia + 5
        ? "No ritmo do mês"
        : "Ritmo acelerado";
    return {
      pctBarra,
      pctDia,
      rotulo: `${estado} · ${diaTexto}`,
      detalhe: receitas > 0 ? `${pctReal}% gasto` : null,
      estourou,
    };
  }

  return {
    pctBarra,
    pctDia: null,
    rotulo: estourou ? "Acima das receitas" : `${pctReal}% das receitas gasto`,
    detalhe: null,
    estourou,
  };
}
