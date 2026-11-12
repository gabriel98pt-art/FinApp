import type { Currency } from "@partilhado/types";
import { VALOR_OCULTO_LIDO } from "@partilhado/utils/analise/textosAnalise";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import type { Formatadores } from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";

/** O dinheiro do Veículo: no modo discreto vê-se `••••` e o leitor de ecrã diz «valor oculto»
 *  (também nos preços por kWh e por litro). Km, kWh, litros e datas nunca passam por aqui. */
export function formatadoresDoVeiculo(moeda: Currency, discreto: boolean): Formatadores {
  return {
    ver: (c) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda)),
    ler: (c) => (discreto ? VALOR_OCULTO_LIDO : formatMoney(c, moeda)),
  };
}
