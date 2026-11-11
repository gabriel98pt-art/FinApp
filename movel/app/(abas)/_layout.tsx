import { ActivityIndicator, View } from "react-native";
import { Redirect, Tabs } from "expo-router";
import { useAuthStore } from "@partilhado/stores/authStore";
import { BarraAbas } from "../../componentes/BarraAbas";
import CabecalhoApp from "../../componentes/CabecalhoApp";
import FaixaSync from "../../componentes/FaixaSync";
import { irPara } from "../../navegacao/irPara";
import { useContaPronta } from "../../sessao/syncEstado";
import { espaco, useTema } from "../../tema";

/** A casca da app com sessão: cabeçalho (perfil, mês e sino), avisos de sincronização e da caixa
 *  de saída, o ecrã da aba e a barra flutuante. Sem sessão vai para o login; antes de a conta
 *  estar pronta (espelhos verificados) não mostra nada dela. */
export default function LayoutAbas() {
  const tema = useTema();
  const status = useAuthStore((s) => s.status);
  const pronta = useContaPronta();
  if (!pronta) return <ActivityIndicator style={{ flex: 1 }} color={tema.destaque} />;
  if (status === "deslogado") return <Redirect href="/login" />;
  return (
    <Tabs
      // Voltar das sub-páginas leva ao ecrã de onde se veio.
      backBehavior="history"
      tabBar={(props) => <BarraAbas {...props} />}
      screenOptions={{
        // Só um fade rápido entre abas; o círculo da barra é que desliza.
        animation: "fade",
        sceneStyle: { backgroundColor: tema.fundo },
        header: ({ route, navigation }) => (
          <View style={{ backgroundColor: tema.fundo }}>
            <CabecalhoApp
              rota={route.name}
              irPara={irPara}
              aoVoltar={() =>
                navigation.canGoBack()
                  ? navigation.goBack()
                  : navigation.navigate(route.name === "caixa" ? "definicoes" : "index")
              }
            />
            <FaixaSync style={{ marginHorizontal: espaco.margem, marginBottom: espaco.medio }} />
          </View>
        ),
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Início" }} />
      <Tabs.Screen name="receitas" options={{ title: "Receitas" }} />
      <Tabs.Screen name="despesas" options={{ title: "Despesas" }} />
      <Tabs.Screen name="cartoes" options={{ title: "Cartões" }} />
      <Tabs.Screen name="planeamento" options={{ title: "Planeamento" }} />
      <Tabs.Screen name="analise" options={{ title: "Análise" }} />
      <Tabs.Screen name="veiculo" options={{ title: "Veículo" }} />
      <Tabs.Screen name="tvde" options={{ title: "TVDE" }} />
      <Tabs.Screen name="definicoes" options={{ title: "Definições" }} />
      <Tabs.Screen name="caixa" options={{ title: "Caixa de saída" }} />
    </Tabs>
  );
}
