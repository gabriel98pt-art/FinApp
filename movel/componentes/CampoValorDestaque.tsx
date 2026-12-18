import { useRef, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, View, type TextStyle } from "react-native";
import type { Cents } from "@partilhado/types";
import { formatCents } from "@partilhado/utils/dinheiro/money";
import { espaco, fonte, letra, raio, useTema, peso } from "../tema";
import { numeros } from "./base";
import CampoMoeda from "./CampoMoeda";
import { ESCALA_MAXIMA_NUMERO } from "./useLetraGrande";
import Texto from "./Texto";

const numeroGrande: TextStyle = {
  fontFamily: fonte.extra,
  fontSize: letra.numero,
  lineHeight: 48,
  fontWeight: peso.extra,
  textAlign: "center",
  ...numeros,
};

/** Porte de `src/components/CampoValorDestaque.tsx`: rótulo pequeno em cima e o número grande
 *  e centrado. O espelho invisível (Text) dá ao campo a largura do número sem medir nada em JS,
 *  para o conjunto ficar centrado. Sem símbolo de moeda, como na web. */
export default function CampoValorDestaque({
  rotulo = "Quanto?",
  valor,
  aoMudar,
  tom,
  disabled,
}: {
  /** Por omissão «Quanto?»: trocar só quando o campo pergunta outra coisa. */
  rotulo?: string;
  valor: Cents | null;
  aoMudar: (v: Cents | null) => void;
  /** «receita» pinta o número de verde: nunca fora de um lançamento de receita. */
  tom?: "receita";
  disabled?: boolean;
}) {
  const tema = useTema();
  const entrada = useRef<ComponentRef<typeof TextInput>>(null);
  const cor = valor === null ? tema.textoSuave : tom === "receita" ? tema.verde : tema.texto;

  return (
    <Pressable
      accessible={false}
      onPress={() => entrada.current?.focus()}
      style={[estilos.campo, { backgroundColor: tema.superficie, borderRadius: raio.pequeno }]}
    >
      <Texto style={[estilos.rotulo, { color: tema.textoSuave }]}>{rotulo}</Texto>
      <View style={estilos.conjunto}>
        <View style={estilos.medida}>
          <Texto
            literal
            maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
            style={[numeroGrande, estilos.espelho]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            {formatCents(valor ?? 0)}
          </Texto>
          <CampoMoeda
            ref={entrada}
            valor={valor}
            aoMudar={aoMudar}
            disabled={disabled}
            zeroVisivel
            escalaMaxima={ESCALA_MAXIMA_NUMERO}
            accessibilityLabel={rotulo}
            estilo={[numeroGrande, estilos.entrada, { color: cor }]}
          />
        </View>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  campo: {
    alignItems: "center",
    gap: espaco.fino,
    paddingTop: espaco.bloco,
    paddingBottom: espaco.medio,
    paddingHorizontal: espaco.margem,
  },
  rotulo: { fontSize: letra.rotulo, lineHeight: 16, fontWeight: peso.medio },
  conjunto: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    maxWidth: "100%",
  },
  medida: { minWidth: 0, flexShrink: 1 },
  // Invisível mas com tamanho: o campo por cima ocupa exatamente o mesmo espaço.
  espelho: { opacity: 0, paddingHorizontal: espaco.fino, paddingVertical: espaco.fino },
  entrada: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    padding: 0,
    paddingHorizontal: espaco.fino,
    minHeight: 0,
  },
});
