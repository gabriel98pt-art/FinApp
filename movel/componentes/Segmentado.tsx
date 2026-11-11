import { Pressable, Text, View } from "react-native";
import { raio, useTema } from "../tema";

export interface OpcaoSegmentada<T extends string> {
  valor: T;
  rotulo: string;
}

/** Os dois desenhos de escolha entre poucas opções que a web usa:
 *  `abas` (`styles/segmentado.module.css`): pílula de vidro, a aba ativa em branco (creme no
 *  escuro), para trocar de secção (Correntes e Fixas, Orçamento, Metas e Calendário);
 *  `pilulas` (`styles/pilulas.module.css`): pílulas soltas, a ativa preenchida com a cor do
 *  texto, para o período (Mês e Semana).
 *  O tamanho de letra 13 é a exceção aceite para pílulas e segmentados. Cada opção tem alvo de 44. */
export default function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  estilo = "abas",
}: {
  opcoes: readonly OpcaoSegmentada<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  /** Nome acessível do grupo. */
  rotulo: string;
  estilo?: "abas" | "pilulas";
}) {
  const tema = useTema();
  const abas = estilo === "abas";

  const itens = opcoes.map((o) => {
    const ativa = o.valor === valor;
    return (
      <Pressable
        key={o.valor}
        accessibilityRole={abas ? "tab" : "radio"}
        accessibilityLabel={o.rotulo}
        accessibilityState={{ selected: ativa, checked: ativa }}
        onPress={() => aoMudar(o.valor)}
        // O desenho tem 30 de altura; `hitSlop` completa os 44 de alvo.
        hitSlop={{ top: 7, bottom: 7 }}
        style={{
          flex: abas ? 1 : undefined,
          height: 30,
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
          numberOfLines={1}
          style={{
            fontSize: 13,
            fontWeight: ativa ? "600" : "500",
            color: ativa ? (abas ? tema.sobreAbaAtiva : tema.fundo) : tema.textoSuave,
          }}
        >
          {o.rotulo}
        </Text>
      </Pressable>
    );
  });

  if (!abas) {
    return (
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={rotulo}
        style={{ flexDirection: "row", gap: 6, alignItems: "center" }}
      >
        {itens}
      </View>
    );
  }
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={rotulo}
      style={{
        flexDirection: "row",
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
}
