// Vitrine dos componentes base, só na variante development (a produção redireciona para /).
import { Pressable, ScrollView, Text, View } from "react-native";
import Constants from "expo-constants";
import { Redirect, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { seccoes } from "../dev/vitrine/indice";
import Botao from "../componentes/Botao";
import { alvo, espaco, letra, useModoTema, useTema } from "../tema";
import { useTemaEscolhidoStore } from "../temaEscolhido";

export default function Vitrine() {
  const tema = useTema();
  const { top } = useSafeAreaInsets();
  // Cada tema é claro ou escuro: o botão alterna entre o par do Anel.
  const escuro = useModoTema() === "dark";
  const definirTema = useTemaEscolhidoStore((s) => s.definirTema);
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
          aoTocar={() => definirTema(escuro ? "anel-claro" : "anel-laranja")}
        >
          {escuro ? "Tema claro" : "Tema escuro"}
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
