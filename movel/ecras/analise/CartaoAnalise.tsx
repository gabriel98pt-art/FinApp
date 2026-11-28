import type { ReactNode } from "react";
import { View } from "react-native";
import { estiloVidro, numeros } from "../../componentes/base";
import { letra, useTema, espaco } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import Texto from "../../componentes/Texto";

/** O cartão de vidro da Análise: título, o apoio à direita (quando há) e o conteúdo por baixo
 *  (porte do `.cartao` de `Analise.module.css`). */
export default function CartaoAnalise({
  titulo,
  apoio,
  apoioLido,
  acao,
  children,
}: {
  titulo: string;
  apoio?: string | null;
  apoioLido?: string;
  /** O que mexe no cartão, ao lado do título (o «+» do Orçamento). */
  acao?: ReactNode;
  children: ReactNode;
}) {
  const tema = useTema();
  return (
    <View
      style={[
        estiloVidro(tema),
        {
          paddingHorizontal: espaco.margem,
          paddingTop: espaco.margem,
          paddingBottom: espaco.medio,
        },
      ]}
    >
      <CabecalhoSecao titulo={titulo}>
        {apoio ? (
          <Texto
            accessibilityLabel={apoioLido}
            style={{ fontSize: letra.rotulo, color: tema.textoSuave, ...numeros }}
          >
            {apoio}
          </Texto>
        ) : null}
        {acao}
      </CabecalhoSecao>
      {children}
    </View>
  );
}
