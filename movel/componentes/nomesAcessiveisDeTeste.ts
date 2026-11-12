import { CORES_GRELHA_FONTE } from "@partilhado/utils/dados/montarDefinicoes";
import { nomeDaCor } from "./nomesAcessiveis";

/** Apanha só os botões das cores da grelha («Cor vermelho», «Cor azul, já usada…»), não os outros
 *  botões que começam por «Cor» («Cor automática», «Cor de Destaque»). */
export const BOTAO_DE_COR = new RegExp(`^Cor (${CORES_GRELHA_FONTE.map(nomeDaCor).join("|")})`);
