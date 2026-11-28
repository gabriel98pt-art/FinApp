import { useEffect } from "react";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Toast from "../componentes/Toast";
import { useCapturarErros } from "../sessao/useCapturarErros";
import { useSessaoConta } from "../sessao/useSessaoConta";
import { definirLocalAtual } from "../substitutos/localAtual.native";
import { estiloBarraDeEstado, useModoTema, useTema } from "../tema";

export default function Layout() {
  const tema = useTema();
  const modo = useModoTema();
  // Liga as stores à conta com sessão (como o `useSyncConta` da web) e guarda os espelhos por conta.
  useSessaoConta();
  // Erros que ninguém tratou vão para `erros_app` da conta, com a rota em que aconteceram.
  useCapturarErros();
  const rota = usePathname();
  useEffect(() => definirLocalAtual(rota), [rota]);
  return (
    <SafeAreaProvider>
      <StatusBar style={estiloBarraDeEstado(modo)} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: tema.fundo },
          // Com o Info.plist em UIViewControllerBasedStatusBarAppearance, quem manda na barra é o
          // ecrã da pilha nativa; sem isto segue o tema do telemóvel e ignora o `StatusBar` acima.
          statusBarStyle: estiloBarraDeEstado(modo),
        }}
      />
      <Toast />
    </SafeAreaProvider>
  );
}
