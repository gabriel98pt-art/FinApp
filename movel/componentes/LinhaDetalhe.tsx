import { View } from "react-native";
import { alvo, espaco, letra, peso, useTema } from "../tema";
import { numeros } from "./base";
import { VALOR_DISCRETO } from "./KpiCard";
import { useLetraGrande } from "./useLetraGrande";
import Texto from "./Texto";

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
  const letraGrande = useLetraGrande();
  return (
    <View
      accessible
      accessibilityLabel={`${rotulo}: ${valor === VALOR_DISCRETO ? "valor oculto" : valor}`}
      style={{
        minHeight: alvo,
        // Letra muito grande: o valor passa para baixo do rótulo, que assim não parte a meio da palavra.
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        justifyContent: letraGrande ? "center" : "space-between",
        gap: letraGrande ? espaco.fino : espaco.bloco,
        ...(letraGrande ? { paddingVertical: espaco.medio } : {}),
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <Texto
        style={{
          ...(letraGrande ? {} : { flex: 1 }),
          color: tema.textoSuave,
          fontSize: letra.corpo,
        }}
      >
        {rotulo}
      </Texto>
      <Texto
        literal
        style={{
          color: cor ?? tema.texto,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          textAlign: letraGrande ? "left" : "right",
          flexShrink: 1,
          ...numeros,
        }}
      >
        {valor}
      </Texto>
    </View>
  );
}
