import { useEffect, useState } from "react";
import Animated, { FadeIn } from "react-native-reanimated";
import { Redirect, router, Stack, usePathname } from "expo-router";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { usePedidoLembretesStore } from "../../agendadas/pedidoLembretes";
import FundoMesh from "../../componentes/FundoMesh";
import AvisoDaContagem from "../../componentes/AvisoDaContagem";
import EsqueletoArranque from "../../componentes/EsqueletoArranque";
import TopoApp from "../../componentes/TopoApp";
import { useFicheiroRecebidoStore } from "../../navegacao/ficheiroRecebido";
import { irPara } from "../../navegacao/irPara";
import { estadoDoCadastro } from "../../registo/cadastroPerfil";
import { demoLigado, rotaDeArranque } from "../../sessao/modoDemo";
import { useContaPronta, useSyncEstadoStore } from "../../sessao/syncEstado";
import { duracao, useTema } from "../../tema";

// Abertura a frio por link direto para /definicoes, /conta ou /caixa: a pilha começa nas abas e o
// ecrã vai por cima.
export const unstable_settings = { anchor: "(abas)" };

/** «Voltar» da Caixa e da Minha conta: com histórico recua; abertas a frio (link) não há para onde
 *  recuar e vão para as Definições, de onde se abrem. */
function voltarParaDefinicoes(): void {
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
 *  (abrem do avatar), a Minha conta (abre das Definições) e a Caixa de saída, que deslizam da direita e voltam com o gesto da borda (a
 *  barra de abas fica por baixo). */
export default function LayoutConta() {
  const tema = useTema();
  const status = useAuthStore((s) => s.status);
  const pronta = useContaPronta();
  const dentro = pronta && status !== "deslogado";
  // O cadastro do perfil (ver `registo/cadastroPerfil.ts`). Só se decide com a conta lida: antes
  // disso a marca não se conhece e uma conta já feita veria o cadastro outra vez.
  const contaLida = useCfgStore((s) => s.carregado || s.erro);
  const estado = useCfgStore((s) => (s.carregado && !s.erro ? estadoDoCadastro(s.cfg) : null));
  const ligado = useSyncEstadoStore((s) => s.ligado);
  const ligacaoConfirmada = useSyncEstadoStore((s) => s.ligacaoConfirmada);
  const caminho = usePathname();
  const noCadastro = caminho === "/cadastro";
  const porFazer = estado === "novo" || estado === "antigo";
  // Sem rede ao abrir, o cadastro fica para a próxima abertura com rede: o Concluir e o Saltar
  // pedem rede e a pessoa ficava presa nele. Decidido uma vez por abertura (não volta a meio).
  const [adiado, setAdiado] = useState(false);
  if (porFazer && !ligado && !noCadastro && !adiado) setAdiado(true);
  const cadastro = porFazer && !adiado;
  // Ainda sem saber se há rede (até `ATRASO_SEM_LIGACAO_MS`): espera em vez de decidir.
  const esperar = dentro && (!contaLida || (cadastro && !ligacaoConfirmada && !noCadastro));
  // Modo demo com `-finappRota` (ver `sessao/modoDemo.ts`): abre esse ecrã quando a conta aparece.
  // Um ficheiro recebido antes do login (ver `navegacao/ficheiroRecebido.ts`) abre o Importar.
  // Ambos esperam pela marca e pelo fim do cadastro.
  const livre = dentro && contaLida && !cadastro && !noCadastro;
  useEffect(() => {
    if (!livre) return;
    const rota = useFicheiroRecebidoStore.getState().ficheiro ? "importar" : rotaDeArranque();
    if (rota) irPara(rota);
  }, [livre]);
  // Toque num aviso de um agendado: com a conta pronta, atende-o o sino do ecrã à vista (todos os
  // ecrãs daqui, fora o cadastro, têm sino), sem mudar de ecrã nem largar o que se estava a fazer.
  const pedidoLembretes = usePedidoLembretesStore((s) => s.pedido);
  useEffect(() => {
    if (livre && pedidoLembretes) usePedidoLembretesStore.getState().entregar(caminho);
  }, [livre, pedidoLembretes, caminho]);
  if (!pronta) return <EsqueletoArranque />;
  if (status === "deslogado") return <Redirect href="/login" />;
  if (esperar) return <EsqueletoArranque />;
  if (cadastro && !noCadastro) return <Redirect href="/cadastro" />;
  // Feito noutro aparelho enquanto este estava no cadastro: sai para o Início.
  if (noCadastro && estado === "feito") return <Redirect href="/" />;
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
        {/* Sem gesto de voltar: o cadastro só sai pelo Concluir. */}
        <Stack.Screen name="cadastro" options={{ gestureEnabled: false }} />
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
            header: () => <TopoApp rota="caixa" irPara={irPara} aoVoltar={voltarParaDefinicoes} />,
          }}
        />
        <Stack.Screen
          name="conta"
          options={{
            headerShown: true,
            headerTransparent: true,
            animation: "default",
            gestureEnabled: true,
            header: () => <TopoApp rota="conta" irPara={irPara} aoVoltar={voltarParaDefinicoes} />,
          }}
        />
      </Stack>
      {/* Uma vez por conta: o aviso da contagem do cartão e os débitos automáticos vencidos. */}
      <AvisoDaContagem ativo={livre && !demoLigado()} />
    </Animated.View>
  );
}
