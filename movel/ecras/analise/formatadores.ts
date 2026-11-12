import type { Currency } from "@partilhado/types";
import { formatMoneyInteiro, formatMoneySinal } from "@partilhado/utils/dinheiro/money";
import { VALOR_OCULTO_LIDO, type Formatar } from "@partilhado/utils/analise/textosAnalise";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";

/** Os quatro modos de dizer um valor na Análise. No modo discreto o ecrã mostra `••••` e o leitor
 *  de ecrã diz «valor oculto» (também nos resumos dos gráficos). `inteiro` são euros inteiros
 *  (resumos, médias), `exato` leva os cêntimos (categorias e maiores gastos). */
export function formatadoresDaAnalise(moeda: Currency, discreto: boolean) {
  const oculto: Formatar = () => VALOR_DISCRETO;
  const lidoOculto: Formatar = () => VALOR_OCULTO_LIDO;
  return {
    inteiro: discreto ? oculto : (c: number) => formatMoneyInteiro(c, moeda),
    exato: discreto ? oculto : (c: number) => formatMoneySinal(c, moeda),
    lidoInteiro: discreto ? lidoOculto : (c: number) => formatMoneyInteiro(c, moeda),
    lidoExato: discreto ? lidoOculto : (c: number) => formatMoneySinal(c, moeda),
  };
}
