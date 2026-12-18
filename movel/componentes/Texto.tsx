import { Children, type ReactNode } from "react";
import { StyleSheet, Text, type TextProps } from "react-native";
import { useIdioma } from "../idioma/idioma";
import { fontePorPeso } from "../tema";

/** O `Text` do React Native com o idioma e a tipografia da app (`Plus Jakarta Sans`): com PT-BR, os
 *  filhos que são texto passam por `adaptarPtBr`; com PT-PT ficam iguais. Só adapta filhos string
 *  (números e elementos passam). `literal` para dados da pessoa (descrições, categorias, nomes de
 *  bancos), que nunca se adaptam. Repassa todas as props; o nome acessível, se for texto, adapta-se
 *  da mesma forma. */
export default function Texto({
  literal = false,
  children,
  accessibilityLabel,
  style,
  ...props
}: TextProps & { literal?: boolean }) {
  const { efetivo, adaptar } = useIdioma();
  const adaptarAqui = !literal && efetivo === "pt-BR";
  const filhos: ReactNode = adaptarAqui
    ? Children.map(children, (f) => (typeof f === "string" ? adaptar(f) : f))
    : children;
  const achatado = style ? StyleSheet.flatten(style) : undefined;
  const estiloFinal =
    achatado?.fontFamily !== undefined
      ? style
      : { fontFamily: fontePorPeso(achatado?.fontWeight), ...achatado };
  return (
    <Text
      {...props}
      style={estiloFinal}
      accessibilityLabel={
        adaptarAqui && accessibilityLabel ? adaptar(accessibilityLabel) : accessibilityLabel
      }
    >
      {filhos}
    </Text>
  );
}
