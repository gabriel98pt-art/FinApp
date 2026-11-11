import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "../componentes/Toast";
import { useSessaoConta } from "../sessao/useSessaoConta";
import { useTema } from "../tema";

export default function Layout() {
  const tema = useTema();
  // Liga as stores à conta com sessão (como o `useSyncConta` da web) e guarda os espelhos por conta.
  useSessaoConta();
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
