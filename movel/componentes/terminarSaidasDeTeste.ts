// Só para testes: faz de conta que o sistema acabou a animação de saída de todas as folhas. Uma folha
// pedida de novo durante a saída espera por este fim (`BottomSheet`). Só funciona nos ficheiros que
// usam o mock de `mockScreensComControlo.ts`.
import { act } from "@testing-library/react-native";
import { terminarSaidas } from "./mockScreensComControlo";

export async function terminarSaidasDeTeste() {
  await act(async () => terminarSaidas());
}
