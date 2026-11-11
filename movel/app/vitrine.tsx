// Vitrine dos componentes base, só na variante development (a produção redireciona para /).
import { Pressable, ScrollView, Text, View } from "react-native";
import Constants from "expo-constants";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { seccoes } from "../dev/vitrine/indice";
import Botao from "../componentes/Botao";
import { alvo, espaco, letra, useTema } from "../tema";

export default function Vitrine() {
  const tema = useTema();
  const { top } = useSafeAreaInsets();
  const escolha = useThemeStore((s) => s.theme);
  const definirTema = useThemeStore((s) => s.definirTema);
  if (Constants.expoConfig?.extra?.variante !== "development") return <Redirect href="/" />;
  return (
    <ScrollView
      contentContainerStyle={{ paddingTop: top, paddingBottom: 80, gap: espaco.secao }}
      style={{ flex: 1, backgroundColor: tema.fundo }}
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          paddingHorizontal: espaco.margem,
        }}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={{ minHeight: alvo, justifyContent: "center" }}
        >
          <Text style={{ color: tema.destaqueTexto, fontSize: letra.cabecalho }}>Voltar</Text>
        </Pressable>
        <Botao
          variante="neutro"
          tamanho="pequeno"
          aoTocar={() => definirTema(escolha === "dark" ? "light" : "dark")}
        >
          {escolha === "dark" ? "Tema claro" : "Tema escuro"}
        </Botao>
      </View>
      {seccoes.map((s) => (
        <View key={s.titulo} style={{ gap: espaco.bloco, paddingHorizontal: espaco.margem }}>
          <Text
            accessibilityRole="header"
            style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: "700" }}
          >
            {s.titulo}
          </Text>
          {s.render()}
        </View>
      ))}
    </ScrollView>
  );
}
