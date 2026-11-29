import { useCallback, useRef, type ReactNode } from "react";
import { useFocusEffect } from "expo-router";
import { ScrollView, View, type StyleProp, type ViewStyle } from "react-native";
import { espaco, letra, useTema, peso } from "../tema";
import { LIMITE_ROLADO, useTopoStore } from "./topoEstado";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import Texto from "./Texto";

/** Esqueleto de todo o ecrã (porte de `src/components/Pagina.tsx`): título em letra grande,
 *  um controlo da página por baixo (o seletor de período) e o conteúdo, tudo numa coluna que
 *  rola, com margem lateral de 16 e 16 de espaço entre secções. Título escondido à vista por omissão (a barra
 *  de abas já diz onde se está) mas deixado ao leitor de ecrã; `tituloVisivel` mostra-o. O espaço no fim
 *  (acima da barra de abas) entra por `style.paddingBottom`. */
export default function Pagina({
  titulo,
  tituloVisivel = false,
  acao,
  children,
  style,
  testID,
}: {
  titulo: string;
  tituloVisivel?: boolean;
  acao?: ReactNode;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const tema = useTema();
  // O cabeçalho flutua por cima: o conteúdo começa por baixo dele e diz-lhe quando já rolou.
  const alturaTopo = useTopoStore((s) => s.altura);
  const definirRolado = useTopoStore((s) => s.definirRolado);
  // O estado `rolado` é partilhado por todos os ecrãs montados (abas + Caixa): cada página guarda
  // o seu próprio scroll e só escreve no topo enquanto está em foco; ao ganhar foco repõe-no.
  const offset = useRef(0);
  const emFoco = useRef(false);
  useFocusEffect(
    useCallback(() => {
      emFoco.current = true;
      definirRolado(offset.current > LIMITE_ROLADO);
      return () => {
        emFoco.current = false;
      };
    }, [definirRolado]),
  );
  return (
    <ScrollView
      testID={testID}
      style={{ flex: 1, backgroundColor: tema.fundo }}
      // O cabeçalho flutua por cima: o recuo de cima é o dele (`altura`), não o automático do iOS.
      contentContainerStyle={[
        { padding: espaco.margem, paddingTop: alturaTopo + espaco.bloco, gap: espaco.margem },
        style,
      ]}
      scrollEventThrottle={16}
      onScroll={(e) => {
        offset.current = e.nativeEvent.contentOffset.y;
        if (emFoco.current) definirRolado(offset.current > LIMITE_ROLADO);
      }}
      contentInsetAdjustmentBehavior="never"
      keyboardShouldPersistTaps="handled"
    >
      {tituloVisivel || acao ? (
        <View style={{ gap: espaco.bloco }}>
          {tituloVisivel ? (
            <Texto
              accessibilityRole="header"
              maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
              style={{
                color: tema.texto,
                fontSize: letra.pagina,
                fontWeight: peso.forte,
                letterSpacing: -0.85,
                lineHeight: 38,
              }}
            >
              {titulo}
            </Texto>
          ) : (
            <TituloEscondido titulo={titulo} />
          )}
          {acao}
        </View>
      ) : (
        // Sem nada à vista, o título não ocupa vaga na coluna (não paga o `gap` entre secções).
        <TituloEscondido titulo={titulo} />
      )}
      {children}
    </ScrollView>
  );
}

/** Título só para o leitor de ecrã: absoluto e invisível, fora do fluxo da coluna. */
function TituloEscondido({ titulo }: { titulo: string }) {
  return (
    <Texto
      accessibilityRole="header"
      maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
      style={{ position: "absolute", width: 1, height: 1, opacity: 0 }}
    >
      {titulo}
    </Texto>
  );
}
