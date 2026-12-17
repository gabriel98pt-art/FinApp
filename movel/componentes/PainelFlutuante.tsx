// Painel flutuante com véu desfocado, para seletores e menus curtos (sem abrir folha por cima de
// folha). Recua imediatamente a qualquer toque fora do cartão, usa mola suave (ou desvanecimento
// rápido com movimento reduzido) e funciona tanto nos ecrãs principais como por cima das folhas de
// registo graças ao Modal transparente.
import { useEffect, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { BlurView } from "expo-blur";
import { X } from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { adaptarAoIdioma } from "../idioma/idioma";
import {
  alvo,
  duracao,
  espaco,
  icones,
  letra,
  mola,
  peso,
  raio,
  useModoTema,
  useTema,
} from "../tema";
import { useReduzirMovimento } from "./base";
import { useVidroAtivo } from "./FundoVidro";
import Texto from "./Texto";

const VeuDesfocado = Animated.createAnimatedComponent(BlurView);

/** Desfoque suave por trás do painel (um pouco menos forte que o leque para manter o contexto). */
const INTENSIDADE_VEU = 28;
/** Tempo de saída antes de desmontar o Modal transparente. */
export const TEMPO_SAIDA_PAINEL_MS = duracao.rapido;

export default function PainelFlutuante({
  aberta,
  aoFechar,
  titulo,
  tituloFixo = false,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** O título é texto fixo da app (adapta-se ao idioma); nomes da pessoa não se adaptam. */
  tituloFixo?: boolean;
  children: ReactNode;
}) {
  const tema = useTema();
  const modo = useModoTema();
  const reduzir = useReduzirMovimento();
  const vidro = useVidroAtivo();
  const { width, height } = useWindowDimensions();

  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);

  const p = useSharedValue(aberta ? 1 : 0);

  useEffect(() => {
    if (!montada) return undefined;
    if (aberta) {
      p.set(reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao));
      return undefined;
    }
    p.set(withTiming(0, { duration: TEMPO_SAIDA_PAINEL_MS }));
    const t = setTimeout(() => setMontada(false), TEMPO_SAIDA_PAINEL_MS);
    return () => clearTimeout(t);
  }, [aberta, montada, reduzir, p]);

  const estiloVeu = useAnimatedStyle(() => ({
    opacity: p.get(),
  }));

  const estiloCartao = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: reduzir
      ? []
      : [{ translateY: (1 - p.get()) * 14 }, { scale: 0.94 + p.get() * 0.06 }],
  }));

  if (!montada) return null;

  const larguraCartao = Math.min(width - espaco.margem * 2, 420);
  const alturaMaxima = Math.round(height * 0.72);

  return (
    <Modal
      transparent
      animationType="none"
      statusBarTranslucent
      visible={montada}
      onRequestClose={aoFechar}
    >
      <View
        accessibilityViewIsModal={aberta}
        accessibilityElementsHidden={!aberta}
        importantForAccessibility={aberta ? "auto" : "no-hide-descendants"}
        onAccessibilityEscape={aoFechar}
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: espaco.margem,
        }}
      >
        {/* Véu por baixo do cartão: qualquer toque fora recolhe o painel. */}
        {vidro ? (
          <VeuDesfocado
            intensity={INTENSIDADE_VEU}
            tint={modo === "dark" ? "dark" : "light"}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, estiloVeu]}
          />
        ) : null}
        <Animated.View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: tema.veu }, estiloVeu]}
        />
        <Pressable
          testID="painel-flutuante-veu"
          accessibilityRole="button"
          accessibilityLabel={adaptarAoIdioma("Fechar")}
          onPress={aoFechar}
          style={StyleSheet.absoluteFill}
        />

        <Animated.View
          testID="painel-flutuante"
          style={[
            {
              width: larguraCartao,
              maxHeight: alturaMaxima,
              borderRadius: raio.cartao,
              borderWidth: 1,
              borderColor: tema.contorno,
              backgroundColor: tema.superficie,
              overflow: "hidden",
              ...tema.sombraCartao,
            },
            estiloCartao,
          ]}
        >
          <View
            style={{
              minHeight: alvo + espaco.pequeno * 2,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: espaco.margem,
              paddingVertical: espaco.pequeno,
            }}
          >
            <Texto
              literal={!tituloFixo}
              accessibilityRole="header"
              numberOfLines={2}
              style={{
                color: tema.texto,
                fontSize: letra.destaque,
                fontWeight: peso.forte,
                textAlign: "center",
                paddingHorizontal: alvo,
              }}
            >
              {titulo}
            </Texto>
            <Pressable
              onPress={aoFechar}
              accessibilityRole="button"
              accessibilityLabel={adaptarAoIdioma("Fechar")}
              style={{
                position: "absolute",
                right: espaco.pequeno,
                width: alvo,
                height: alvo,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: alvo / 2,
              }}
            >
              <X size={icones.medio} color={tema.textoSuave} />
            </Pressable>
          </View>
          <View style={{ height: 1, backgroundColor: tema.separador }} />
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ padding: espaco.margem }}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
