import { Tabs } from "expo-router";
import { BarraAbas } from "../../../componentes/BarraAbas";
import TopoApp from "../../../componentes/TopoApp";
import { ORIGEM_DA_SUBPAGINA } from "../../../navegacao/abas";
import { irPara } from "../../../navegacao/irPara";

/** As abas: cabeçalho (perfil, mês e sino), avisos de sincronização e da caixa de saída, o ecrã da
 *  aba e a barra flutuante. A sessão e a espera pela conta pronta são do layout de `(conta)`. */
export default function LayoutAbas() {
  return (
    <Tabs
      // Voltar das sub-páginas leva ao ecrã de onde se veio.
      backBehavior="history"
      tabBar={(props) => <BarraAbas {...props} />}
      screenOptions={{
        // Trocar de aba faz-se dezenas de vezes por dia, entre ecrãs iguais: não anima (P10). Só o
        // círculo da barra desliza (e respeita o movimento reduzido).
        animation: "none",
        // Transparente: o fundo (mesh) é do layout de `(conta)`, atrás de tudo.
        sceneStyle: { backgroundColor: "transparent" },
        // O topo flutua por cima do ecrã (com vidro ao rolar): o ecrã começa por baixo dele.
        headerTransparent: true,
        header: ({ route, navigation }) => (
          <TopoApp
            rota={route.name}
            irPara={irPara}
            aoVoltar={() =>
              navigation.canGoBack()
                ? navigation.goBack()
                : navigation.navigate(ORIGEM_DA_SUBPAGINA[route.name] ?? "index")
            }
          />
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
      <Tabs.Screen name="importar" options={{ title: "Importar extrato" }} />
    </Tabs>
  );
}
