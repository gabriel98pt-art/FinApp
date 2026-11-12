import { useWindowDimensions } from "react-native";

/** A partir deste fator de escala (Tamanhos de Acessibilidade do iOS) uma linha com nome e valor lado
 *  a lado já não cabe: o valor passa para baixo do nome, em vez de o partir a meio da palavra. */
export const ESCALA_LETRA_GRANDE = 1.5;

/** Teto da escala nas letras de «cromo» de altura fixa: o título da página (que se parte a meio da
 *  palavra com a letra no máximo) e o mês do cabeçalho (que de outro modo cobre o perfil e o sino). O
 *  resto do texto cresce até ao fim. */
export const ESCALA_MAXIMA_CROMO = 1.5;

/** Teto da escala no número grande («0,00» do registo, valores do quadro de resumo): já é grande de
 *  origem e, com letra de acessibilidade (até 3x), partia-se por mais linhas ou saía do ecrã (no
 *  iPhone SE, estreito, já aos 3x do máximo). Cresce no máximo 20%. */
export const ESCALA_MAXIMA_NUMERO = 1.2;

/** `true` quando a pessoa usa letra muito grande (acessibilidade). No telemóvel normal e nas letras
 *  grandes do sistema (até ~1,4) a linha continua lado a lado. */
export function useLetraGrande(): boolean {
  return useWindowDimensions().fontScale >= ESCALA_LETRA_GRANDE;
}
