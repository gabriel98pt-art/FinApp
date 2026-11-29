import { useEffect } from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import { Redirect, router, Stack } from "expo-router";
import { useAuthStore } from "@partilhado/stores/authStore";
import FundoMesh from "../../componentes/FundoMesh";
import { FolhasDaConta } from "../../componentes/BotaoPerfil";
import EsqueletoArranque from "../../componentes/EsqueletoArranque";
import TopoApp from "../../componentes/TopoApp";
import { useFicheiroRecebidoStore } from "../../navegacao/ficheiroRecebido";
import { irPara } from "../../navegacao/irPara";
import { rotaDeArranque } from "../../sessao/modoDemo";
import { useContaPronta } from "../../sessao/syncEstado";
import { duracao, useTema } from "../../tema";

// Abertura a frio por link direto para /definicoes ou /caixa: a pilha começa nas abas e o ecrã
// vai por cima.
export const unstable_settings = { anchor: "(abas)" };

/** «Voltar» da Caixa: com histórico recua; aberta a frio (link) não há para onde recuar e vai
 *  para as Definições, de onde ela se abre. */
function voltarDaCaixa(): void {
  if (router.canGoBack()) router.back();
  else router.replace("/definicoes");
}

/** «Voltar» das Definições: com histórico recua para a aba de onde se tocou no avatar; abertas a
 *  frio (link, `-finappRota`) vão para o Início. */
function voltarDasDefinicoes(): void {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** A casca da app com sessão: sem sessão vai para o login; antes de a conta estar pronta
 *  (espelhos verificados) não mostra nada dela. Dentro, as abas e, por cima delas, as Definições
 *  (abrem do avatar) e a Caixa de saída, que deslizam da direita e voltam com o gesto da borda (a
 *  barra de abas fica por baixo). */
export default function LayoutConta() {
  const tema = useTema();
  const status = useAuthStore((s) => s.status);
  const pronta = useContaPronta();
  const dentro = pronta && status !== "deslogado";
  // Modo demo com `-finappRota` (ver `sessao/modoDemo.ts`): abre esse ecrã quando a conta aparece.
  // Um ficheiro recebido antes do login (ver `navegacao/ficheiroRecebido.ts`) abre o Importar.
  useEffect(() => {
    if (!dentro) return;
    const rota = useFicheiroRecebidoStore.getState().ficheiro ? "importar" : rotaDeArranque();
    if (rota) irPara(rota);
  }, [dentro]);
  if (!pronta) return <EsqueletoArranque />;
  if (status === "deslogado") return <Redirect href="/login" />;
  return (
    // Passa do esqueleto ao conteúdo com um desvanecer curto.
    <Animated.View style={{ flex: 1 }} entering={FadeIn.duration(duracao.rapido)}>
      {/* Montado uma vez, atrás da pilha: as abas são transparentes e deixam vê-lo. */}
      <FundoMesh />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: tema.fundo },
        }}
      >
        <Stack.Screen
          name="(abas)"
          options={{ contentStyle: { backgroundColor: "transparent" } }}
        />
        <Stack.Screen
          name="definicoes"
          options={{
            headerShown: true,
            headerTransparent: true,
            animation: "default",
            gestureEnabled: true,
            header: () => (
              <TopoApp rota="definicoes" irPara={irPara} aoVoltar={voltarDasDefinicoes} />
            ),
          }}
        />
        <Stack.Screen
          name="caixa"
          options={{
            headerShown: true,
            headerTransparent: true,
            animation: "default",
            gestureEnabled: true,
            header: () => <TopoApp rota="caixa" irPara={irPara} aoVoltar={voltarDaCaixa} />,
          }}
        />
      </Stack>
      {/* Uma só vez, fora dos cabeçalhos: abrem das Definições (sem avatar no topo), por cima de tudo. */}
      <FolhasDaConta />
    </Animated.View>
  );
}
