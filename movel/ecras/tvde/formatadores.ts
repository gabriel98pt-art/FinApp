import { VALOR_OCULTO_LIDO } from "@partilhado/utils/analise/textosAnalise";
import { FORMATADORES_TVDE, type Formatadores } from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";

/** O dinheiro do TVDE: SEMPRE em euros e com `eurTvde` (nunca `formatMoney`, que escreve mal as
 *  frações de cêntimo), seja qual for a moeda da conta. No modo discreto vê-se `••••` e o leitor de
 *  ecrã diz «valor oculto»; horas, viagens, números de semana, datas e percentagens nunca passam
 *  por aqui. (A web mostra tudo no modo discreto; a nativa esconde os euros todos.) */
export function formatadoresDoTvde(discreto: boolean): Formatadores {
  return discreto ? { ver: () => VALOR_DISCRETO, ler: () => VALOR_OCULTO_LIDO } : FORMATADORES_TVDE;
}
