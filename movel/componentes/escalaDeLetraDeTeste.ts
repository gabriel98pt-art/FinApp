// Só para testes: fixa a escala de letra do sistema (`Dimensions`). O setup do jest arranca com 1.
import { Dimensions } from "react-native";
import { act } from "@testing-library/react-native";

export const ESCALA_NORMAL = 1;
/** Uma escala de Tamanhos de Acessibilidade (≥ 1,5) em que `useLetraGrande()` é verdadeiro. */
export const ESCALA_GRANDE = 2.35;

export async function definirEscalaDeLetra(fontScale: number) {
  const medida = { width: 390, height: 844, scale: 3, fontScale };
  await act(async () => Dimensions.set({ window: medida, screen: medida }));
}
