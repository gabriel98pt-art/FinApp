import { useEffect } from "react";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LucideProvider } from "lucide-react-native";
import Toast from "../componentes/Toast";
import { entrarNoDemo } from "../dev/demo/demo";
import { demoLigado } from "../sessao/modoDemo";
import { useCapturarErros } from "../sessao/useCapturarErros";
import { useSessaoConta } from "../sessao/useSessaoConta";
import { definirLocalAtual } from "../substitutos/localAtual.native";
import { estiloBarraDeEstado, icones, useModoTema, useTema, useTemaNoSistema } from "../tema";

// Modo demo (só na FinApp Dev, ver `sessao/modoDemo.ts`): sessão inventada antes do primeiro ecrã.
if (demoLigado()) entrarNoDemo();

export default function Layout() {
  const tema = useTema();
  const modo = useModoTema();
  useTemaNoSistema();
  // Liga as stores à conta com sessão (como o `useSyncConta` da web) e guarda os espelhos por conta.
  useSessaoConta();
  // Erros que ninguém tratou vão para `erros_app` da conta, com a rota em que aconteceram.
  useCapturarErros();
  const rota = usePathname();
  useEffect(() => definirLocalAtual(rota), [rota]);
  return (
    <SafeAreaProvider>
      {/* Um traço só para todos os ícones Lucide (DESIGN.md): nenhum ícone escreve o seu. */}
      <LucideProvider strokeWidth={icones.traco}>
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
      </LucideProvider>
    </SafeAreaProvider>
  );
}
