import { Text, View } from "react-native";
import { alvo, espaco, letra, peso, useTema } from "../tema";
import { numeros } from "./base";
import { VALOR_DISCRETO } from "./KpiCard";

/** Uma linha «rótulo e valor» das folhas de detalhe: o rótulo suave à esquerda, o valor à direita,
 *  alvo de 44 e um fio por cima (menos na primeira). Para o leitor de ecrã é uma só frase; um valor
 *  escondido pelo modo discreto diz «valor oculto». */
export default function LinhaDetalhe({
  rotulo,
  valor,
  primeira = false,
  cor,
}: {
  rotulo: string;
  valor: string;
  primeira?: boolean;
  /** Só quando o valor tem de ter cor (verde se está pago). */
  cor?: string;
}) {
  const tema = useTema();
  return (
    <View
      accessible
      accessibilityLabel={`${rotulo}: ${valor === VALOR_DISCRETO ? "valor oculto" : valor}`}
      style={{
        minHeight: alvo,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <Text style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Text>
      <Text
        style={{
          color: cor ?? tema.texto,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          textAlign: "right",
          flexShrink: 1,
          ...numeros,
        }}
      >
        {valor}
      </Text>
    </View>
  );
}
