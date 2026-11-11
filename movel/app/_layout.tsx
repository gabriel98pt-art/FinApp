import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useSyncConta } from "@partilhado/hooks/useSyncConta";
import Toast from "../componentes/Toast";
import { useTema } from "../tema";

export default function Layout() {
  const tema = useTema();
  // Liga as stores à conta com sessão, como o App.tsx da web.
  useSyncConta();
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: tema.fundo } }}
      />
      <Toast />
    </SafeAreaProvider>
  );
}
