import { ScrollView, Text, View } from "react-native";
import { alvo, raio, useTema } from "../tema";
import { useLetraGrande } from "./useLetraGrande";
import { vibrarSelecao } from "./vibrar";
import Toque from "./Toque";

/** A aba desenha 30 de altura; o resto do alvo de 44 é folga de toque, para cima e para baixo. */
const ALTURA_ABA = 30;
const FOLGA_DO_ALVO = (alvo - ALTURA_ABA) / 2;

export interface OpcaoSegmentada<T extends string> {
  valor: T;
  rotulo: string;
}

/** Os dois desenhos de escolha entre poucas opções que a web usa:
 *  `abas` (`styles/segmentado.module.css`): pílula de vidro, a aba ativa em branco (creme no
 *  escuro), para trocar de secção (Correntes e Fixas, Orçamento, Metas e Calendário);
 *  `pilulas` (`styles/pilulas.module.css`): pílulas soltas, a ativa preenchida com a cor do
 *  texto, para o período (Mês e Semana).
 *  O tamanho de letra 13 é a exceção aceite para pílulas e segmentados. Cada opção tem alvo de 44.
 *  `rolavel` (só nas abas): para mais opções do que cabem na largura (as 5 do Veículo, com
 *  «Abastecimentos»), a fila rola na horizontal e cada opção ocupa o que o texto pede, em vez de
 *  se dividirem a largura e cortarem o rótulo; como na web, onde a fila também rola. */
export default function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  estilo = "abas",
  rolavel = false,
}: {
  opcoes: readonly OpcaoSegmentada<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  /** Nome acessível do grupo. */
  rotulo: string;
  estilo?: "abas" | "pilulas";
  rolavel?: boolean;
}) {
  const tema = useTema();
  const abas = estilo === "abas";
  // Letra muito grande: as opções não cabem lado a lado com o texto inteiro; ficam em coluna e a
  // pílula cresce com o texto (nas pílulas, que já quebram de linha, só cresce).
  const letraGrande = useLetraGrande();

  const itens = opcoes.map((o) => {
    const ativa = o.valor === valor;
    return (
      <Toque
        resposta="encolher"
        key={o.valor}
        accessibilityRole={abas ? "tab" : "radio"}
        accessibilityLabel={o.rotulo}
        accessibilityState={{ selected: ativa, checked: ativa }}
        onPress={() => {
          // Só vibra quando o valor muda: tocar no já escolhido não faz nada.
          if (!ativa) vibrarSelecao();
          aoMudar(o.valor);
        }}
        // O desenho tem 30 de altura; `hitSlop` completa os 44 de alvo.
        hitSlop={{ top: FOLGA_DO_ALVO, bottom: FOLGA_DO_ALVO }}
        style={{
          flex: abas && !rolavel && !letraGrande ? 1 : undefined,
          // Rolável: com letra grande a aba cresce com o texto em vez de o cortar.
          height: rolavel || letraGrande ? undefined : ALTURA_ABA,
          minHeight: ALTURA_ABA,
          paddingHorizontal: 12,
          borderRadius: raio.capsula,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: ativa ? (abas ? tema.abaAtiva : tema.texto) : "transparent",
          borderWidth: !abas && !ativa ? 1 : 0,
          borderColor: tema.contorno,
          ...(abas && ativa ? tema.sombraCartao : {}),
        }}
      >
        <Text
          numberOfLines={letraGrande ? undefined : 1}
          style={{
            fontSize: 13,
            fontWeight: ativa ? "600" : "500",
            color: ativa ? (abas ? tema.sobreAbaAtiva : tema.fundo) : tema.textoSuave,
          }}
        >
          {o.rotulo}
        </Text>
      </Toque>
    );
  });

  if (!abas) {
    return (
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={rotulo}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, alignItems: "center" }}
      >
        {itens}
      </View>
    );
  }
  const fila = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={rotulo}
      style={{
        flexDirection: letraGrande && !rolavel ? "column" : "row",
        gap: 2,
        padding: 3,
        borderRadius: raio.capsula,
        backgroundColor: tema.vidro,
        borderWidth: 1,
        borderColor: tema.vidroContorno,
      }}
    >
      {itens}
    </View>
  );
  return rolavel ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
      // O `hitSlop` das abas fica fora dos limites da fila e a ScrollView corta o toque nesse sítio
      // (o alvo ficava em ~38): a folga passa para dentro da ScrollView. Também deixa a sombra
      // da aba ativa respirar.
      contentContainerStyle={{ paddingVertical: FOLGA_DO_ALVO }}
    >
      {fila}
    </ScrollView>
  ) : (
    fila
  );
}
