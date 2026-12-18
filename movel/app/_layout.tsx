import { useEffect, useState } from "react";
import { useFonts } from "expo-font";
import { Stack, usePathname } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LucideProvider } from "lucide-react-native";
import PainelCategorizarAtalho from "../atalho/PainelCategorizarAtalho";
import ArranqueAnimado from "../componentes/ArranqueAnimado";
import { AnfitriaoSobrepostos } from "../componentes/EcraSobreposto";
import { AnfitriaoPaineis } from "../componentes/PainelFlutuante";
import Toast from "../componentes/Toast";
import { entrarNoDemo } from "../dev/demo/demo";
import { demoLigado } from "../sessao/modoDemo";
import { useCapturarErros } from "../sessao/useCapturarErros";
import { useSessaoConta } from "../sessao/useSessaoConta";
import { definirLocalAtual } from "../substitutos/localAtual.native";
import { estiloBarraDeEstado, icones, useModoTema, useTema, useTemaNoSistema } from "../tema";
import PlusJakartaSansRegular from "../assets/fonts/PlusJakartaSans-Regular.ttf";
import PlusJakartaSansMedium from "../assets/fonts/PlusJakartaSans-Medium.ttf";
import PlusJakartaSansSemiBold from "../assets/fonts/PlusJakartaSans-SemiBold.ttf";
import PlusJakartaSansBold from "../assets/fonts/PlusJakartaSans-Bold.ttf";
import PlusJakartaSansExtraBold from "../assets/fonts/PlusJakartaSans-ExtraBold.ttf";

// Modo demo (só na FinApp Dev, ver `sessao/modoDemo.ts`): sessão inventada antes do primeiro ecrã.
if (demoLigado()) entrarNoDemo();

export default function Layout() {
  const [fontesProntas] = useFonts({
    "PlusJakartaSans-Regular": PlusJakartaSansRegular,
    "PlusJakartaSans-Medium": PlusJakartaSansMedium,
    "PlusJakartaSans-SemiBold": PlusJakartaSansSemiBold,
    "PlusJakartaSans-Bold": PlusJakartaSansBold,
    "PlusJakartaSans-ExtraBold": PlusJakartaSansExtraBold,
  });
  const tema = useTema();
  const modo = useModoTema();
  useTemaNoSistema();
  // Liga as stores à conta com sessão (como o `useSyncConta` da web) e guarda os espelhos por conta.
  useSessaoConta();
  // Erros que ninguém tratou vão para `erros_app` da conta, com a rota em que aconteceram.
  useCapturarErros();
  const rota = usePathname();
  // O arranque animado tem fundo escuro mesmo nos temas claros: enquanto se vê, a barra de estado
  // leva letra clara; ao começar a desvanecer volta ao que o tema manda.
  const [arranque, setArranque] = useState(true);
  const barra = arranque ? "light" : estiloBarraDeEstado(modo);
  useEffect(() => definirLocalAtual(rota), [rota]);
  return (
    <SafeAreaProvider>
      {/* Um traço só para todos os ícones Lucide (DESIGN.md): nenhum ícone escreve o seu. */}
      <LucideProvider strokeWidth={icones.traco}>
        <StatusBar style={barra} />
        {fontesProntas ? (
          <>
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: tema.fundo },
                // Com o Info.plist em UIViewControllerBasedStatusBarAppearance, quem manda na barra é o
                // ecrã da pilha nativa; sem isto segue o tema do telemóvel e ignora o `StatusBar` acima.
                statusBarStyle: barra,
              }}
            />
            {/* Os ecrãs sobrepostos (detalhe de conta, serviços...) ficam por cima das abas e da barra. */}
            <AnfitriaoSobrepostos />
            <PainelCategorizarAtalho />
            {/* Os painéis flutuantes fora das folhas nativas ficam acima das páginas e sobrepostos, e abaixo do Toast. */}
            <AnfitriaoPaineis />
          </>
        ) : null}
        <ArranqueAnimado aoSair={() => setArranque(false)} />
        <Toast />
      </LucideProvider>
    </SafeAreaProvider>
  );
}
