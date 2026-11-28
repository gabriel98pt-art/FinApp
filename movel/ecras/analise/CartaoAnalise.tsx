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
  subtitulo,
  apoio,
  apoioLido,
  acao,
  children,
}: {
  titulo: string;
  /** Segunda linha por baixo do título (o período do gráfico de linhas), em rótulo secundário. */
  subtitulo?: string;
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
          padding: espaco.margem,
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
      {subtitulo ? (
        <Texto style={{ fontSize: letra.rotulo, color: tema.textoSuave }}>{subtitulo}</Texto>
      ) : null}
      {children}
    </View>
  );
}
