import { useWindowDimensions } from "react-native";

/** A partir deste fator de escala (Tamanhos de Acessibilidade do iOS) uma linha com nome e valor lado
 *  a lado já não cabe: o valor passa para baixo do nome, em vez de o partir a meio da palavra. */
export const ESCALA_LETRA_GRANDE = 1.5;

/** `true` quando a pessoa usa letra muito grande (acessibilidade). No telemóvel normal e nas letras
 *  grandes do sistema (até ~1,4) a linha continua lado a lado. */
export function useLetraGrande(): boolean {
  return useWindowDimensions().fontScale >= ESCALA_LETRA_GRANDE;
}
