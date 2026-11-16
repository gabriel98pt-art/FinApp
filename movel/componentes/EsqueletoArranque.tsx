import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alvo, espaco, raio, useTema } from "../tema";
import { EsqueletoBloco, EsqueletoLista, EsqueletoRegiao } from "./Esqueleto";

/** O que se vê enquanto a conta não está pronta: o esqueleto do Início (cartão grande e três
 *  linhas) em vez de uma rodinha num ecrã vazio. */
export default function EsqueletoArranque() {
  const tema = useTema();
  const { top } = useSafeAreaInsets();
  return (
    <View
      testID="esqueleto-arranque"
      style={{ flex: 1, backgroundColor: tema.fundo, paddingTop: top + alvo + espaco.bloco }}
    >
      <EsqueletoRegiao rotulo="a app">
        <View style={{ paddingHorizontal: espaco.margem, gap: espaco.bloco }}>
          <EsqueletoBloco altura={140} canto={raio.cartao} />
          <EsqueletoLista linhas={3} />
        </View>
      </EsqueletoRegiao>
    </View>
  );
}
