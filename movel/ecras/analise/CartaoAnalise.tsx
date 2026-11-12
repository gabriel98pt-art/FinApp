import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { estiloVidro, numeros } from "../../componentes/base";
import { letra, useTema } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";

/** O cartão de vidro da Análise: título, o apoio à direita (quando há) e o conteúdo por baixo
 *  (porte do `.cartao` de `Analise.module.css`). */
export default function CartaoAnalise({
  titulo,
  apoio,
  apoioLido,
  children,
}: {
  titulo: string;
  apoio?: string | null;
  apoioLido?: string;
  children: ReactNode;
}) {
  const tema = useTema();
  return (
    <View style={[estiloVidro(tema), { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8 }]}>
      <CabecalhoSecao titulo={titulo}>
        {apoio ? (
          <Text
            accessibilityLabel={apoioLido}
            style={{ fontSize: letra.rotulo, color: tema.textoSuave, ...numeros }}
          >
            {apoio}
          </Text>
        ) : null}
      </CabecalhoSecao>
      {children}
    </View>
  );
}
