// O vidro fosco da barra de abas e do cabeçalho (`--vidro-bg-blur` + `backdrop-filter: blur(20px)
// saturate(160%)` da web no telemóvel). Só no iOS e só se a pessoa não pediu «Reduzir transparência»:
// com isso, e no Android (onde o desfoque é mais fraco e pesado), o fundo é sólido e não há
// desfoque. Movimento reduzido NÃO desliga o vidro (não é movimento). Os cartões e as folhas não
// usam vidro por agora: são sólidos.
import { useEffect, useState } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { escuro, useTema } from "../tema";

/** A pessoa pediu «Reduzir transparência» no iOS (e a mudança em direto). No Android não há. */
export function useReduzirTransparencia(): boolean {
  const [reduzir, setReduzir] = useState(false);
  useEffect(() => {
    let vivo = true;
    AccessibilityInfo.isReduceTransparencyEnabled().then(
      (v) => vivo && setReduzir(v),
      () => {},
    );
    const sub = AccessibilityInfo.addEventListener("reduceTransparencyChanged", setReduzir);
    return () => {
      vivo = false;
      sub.remove();
    };
  }, []);
  return reduzir;
}

/** Há desfoque a desenhar: iOS e sem «Reduzir transparência». */
export function useVidroAtivo(): boolean {
  const reduzir = useReduzirTransparencia();
  return Platform.OS === "ios" && !reduzir;
}

/** Fundo que enche o pai: desfoque com `corVidro` por cima, ou `corSolida` sem vidro. O pai
 *  decide o canto (`overflow: "hidden"` e `borderRadius`). Não apanha toques. */
export default function FundoVidro({
  corVidro,
  corSolida,
}: {
  corVidro: string;
  corSolida: string;
}) {
  const tema = useTema();
  const ativo = useVidroAtivo();
  if (!ativo) {
    return (
      <View
        testID="fundo-solido"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: corSolida }]}
      />
    );
  }
  return (
    <>
      <BlurView
        testID="fundo-desfocado"
        pointerEvents="none"
        // 20px de desfoque da web.
        intensity={60}
        tint={tema === escuro ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: corVidro }]} />
    </>
  );
}
