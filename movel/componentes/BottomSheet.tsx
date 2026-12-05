import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { Screen, ScreenStack, ScreenStackItem } from "react-native-screens";
import { ArrowLeft } from "lucide-react-native";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { adaptarAoIdioma } from "../idioma/idioma";
import { registarFolhaAberta } from "./folhasAbertas";
import Texto from "./Texto";

/** Se o sistema não avisar que a saída acabou (`onFinishTransitioning`), a folha dá-se por fechada
 *  passado este tempo. A saída do iOS dura menos de meio segundo; sem esta rede, um aviso perdido
 *  deixava a folha «aberta» para sempre e o link do registo recusado («Já há uma folha aberta»). */
export const TEMPO_MAXIMO_DA_SAIDA_MS = 1500;

/** Janela entre o aviso de fecho barrado e o de desaparecer que, juntos, dizem que o sistema tirou
 *  a folha do ecrã apesar de `temAlteracoes` (ver `aoDesaparecer`). */
const JANELA_FECHO_FORCADO_MS = 500;

/** Cada folha diz às folhas abertas dentro dela (um `Seletor` no Registo rápido) onde contar-se. */
const ContextoFolhaMae = createContext<((mais: number) => void) | null>(null);

/** Folha inferior (porte de `src/components/BottomSheet.tsx`) sobre a folha NATIVA do iOS:
 *  `formSheet` do react-native-screens. O arrasto para fechar, a mola, o véu, o pegador, o
 *  teclado e o movimento reduzido são do sistema, por isso aqui não há gestos nem animações
 *  próprios. Folhas abertas de dentro de outra empilham-se sozinhas (a web precisava de `nivel`).
 *
 *  - `tamanho="conteudo"` (omissão): a folha tem a altura do conteúdo, que não rola (tem de ser
 *    curto). `"grande"`: quase o ecrã todo, com rolagem (o Registo rápido, listas longas).
 *  - `temAlteracoes`: arrastar para fechar fica barrado e pergunta «Descartar alterações?».
 *  - `aoVoltar`: seta de voltar no canto, no lugar de fechar.
 *  - `aoFicarFechada`: corre depois de a folha sair de vez (ver a prop).
 *
 *  O ScreenStack não ocupa espaço no layout: serve só de anfitrião da folha. Precisa de um
 *  primeiro ecrã vazio, porque o primeiro de uma pilha nunca é apresentado como folha. */
export default function BottomSheet({
  aberta,
  aoFechar,
  titulo,
  children,
  aoVoltar,
  tituloFixo = false,
  rotuloVoltar = "Voltar",
  tamanho = "conteudo",
  temAlteracoes = false,
  aoFicarFechada,
  refRolagem,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** O título é texto fixo da app (adapta-se ao idioma). Sem isto fica como veio: muitos títulos
   *  levam o nome de uma conta, categoria ou descrição, que nunca se adapta. */
  tituloFixo?: boolean;
  children: ReactNode;
  aoVoltar?: () => void;
  /** Nome acessível da seta de `aoVoltar` (diz para onde volta). */
  rotuloVoltar?: string;
  tamanho?: "conteudo" | "grande";
  temAlteracoes?: boolean;
  /** Corre quando o sistema acaba de a fechar. Quem precisa de abrir outra coisa por cima do
   *  ecrã (um alerta) espera por isto: apresentar durante a saída da folha falha no iOS. */
  aoFicarFechada?: () => void;
  /** A lista que rola de uma folha `grande`, para quem precisa de levar a pessoa a um sítio dela. */
  refRolagem?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  const tema = useTema();
  const idEcra = useId();
  // A pilha fica montada enquanto a folha sai: desmontá-la a meio cortava a animação de saída.
  // Fechar é tirar o ecrã da pilha (o `activityState` não pode baixar numa pilha nativa).
  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  // `saindo`: a folha já saiu da pilha e o sistema ainda anima. Se `aberta` voltar a true nesse
  // intervalo, não se volta a pôr o mesmo ecrã (o iOS recusa e a folha deixava de abrir até
  // reiniciar a app): espera-se pelo fim da saída e só então entra uma folha com chave nova.
  const [saindo, setSaindo] = useState(false);
  if (!aberta && montada && !saindo) setSaindo(true);
  // Os eventos do sistema chegam depois do desenho: leem o estado mais recente por refs.
  const abertaRef = useRef(aberta);
  const montadaRef = useRef(montada);
  const saindoRef = useRef(saindo);
  useEffect(() => {
    abertaRef.current = aberta;
    montadaRef.current = montada;
    saindoRef.current = saindo;
  }, [aberta, montada, saindo]);

  // Conta como aberta enquanto a pilha está montada (inclui a animação de saída, em que a folha
  // ainda está no ecrã) e deixa de contar se o componente desaparecer com ela aberta.
  useEffect(() => (montada ? registarFolhaAberta() : undefined), [montada]);

  // Folhas filhas no ecrã agora, incluindo a saída animada. Um toque logo a seguir a escolher num
  // `Seletor` (a folha dele ainda a sair) chegava a esta como toque fora dela e pedia
  // «Descartar alterações?» sem a pessoa ter tentado fechar (teste de toques 3).
  const filhas = useRef(0);
  const contarFilha = useCallback((mais: number) => {
    filhas.current += mais;
  }, []);
  const contarNaMae = useContext(ContextoFolhaMae);
  useEffect(() => {
    if (!montada || !contarNaMae) return undefined;
    contarNaMae(1);
    return () => contarNaMae(-1);
  }, [montada, contarNaMae]);

  // Se o sistema tirar a folha com alterações (o fecho barrado não pegou), o pai ainda a julga
  // aberta: reabri-la com outra chave mantém os dados (vivem em quem a abre) e não deixa o estado
  // preso, sem folha no ecrã e o «+» a não abrir mais nada.
  const [apresentacao, setApresentacao] = useState(0);
  const fechoBarradoEm = useRef(0);
  const temAlteracoesRef = useRef(temAlteracoes);
  useEffect(() => {
    temAlteracoesRef.current = temAlteracoes;
  }, [temAlteracoes]);

  /** A folha já saiu de vez: desmonta a pilha e avisa, uma só vez. Se entretanto foi pedida de
   *  novo (`aberta`), a pilha fica, a folha volta a entrar com a chave seguinte e NÃO se avisa: a
   *  folha não chegou a fechar (uma ação pendente de quem a abriu não pode correr por cima dela). */
  const terminar = useCallback(() => {
    if (!montadaRef.current) return;
    const reaberta = saindoRef.current && abertaRef.current;
    saindoRef.current = false;
    setSaindo(false);
    if (reaberta) {
      setApresentacao((n) => n + 1);
      return;
    }
    montadaRef.current = false;
    setMontada(false);
    aoFicarFechada?.();
  }, [aoFicarFechada]);

  // Soltar o arrasto com alterações por gravar: a folha volta e pergunta.
  const pedirDescarte = useCallback(() => {
    if (filhas.current > 0) return;
    Alert.alert(adaptarAoIdioma("Descartar alterações?"), undefined, [
      { text: adaptarAoIdioma("Continuar a editar"), style: "cancel" },
      { text: adaptarAoIdioma("Descartar"), style: "destructive", onPress: aoFechar },
    ]);
  }, [aoFechar]);

  // Gesto de escape do VoiceOver (dois dedos em Z): o formSheet do react-native-screens não o
  // trata, por isso cada vista da folha responde-lhe. Volta um passo se houver seta, senão fecha
  // como o arrasto (com alterações por gravar, pergunta antes).
  const escapar = () => {
    if (aoVoltar) aoVoltar();
    else if (temAlteracoes) pedirDescarte();
    else aoFechar();
  };

  // Rede de segurança da saída: ver `TEMPO_MAXIMO_DA_SAIDA_MS`. `terminar` é idempotente, por isso
  // o aviso normal e este não se pisam. Usa a ref para o temporizador não recomeçar a cada desenho.
  const terminarRef = useRef(terminar);
  useEffect(() => {
    terminarRef.current = terminar;
  }, [terminar]);
  useEffect(() => {
    if (!saindo) return undefined;
    const t = setTimeout(() => terminarRef.current(), TEMPO_MAXIMO_DA_SAIDA_MS);
    return () => clearTimeout(t);
  }, [saindo]);

  if (!montada) return null;

  const cabecalho = (
    <>
      {/* O `minHeight` conta as folgas: o título fica numa faixa de `alvo`, à altura da seta. */}
      <View
        style={{
          minHeight: alvo + espaco.secao + espaco.bloco,
          justifyContent: "center",
          paddingTop: espaco.secao,
          paddingBottom: espaco.bloco,
        }}
      >
        <Texto
          literal={!tituloFixo}
          accessibilityRole="header"
          style={{
            color: tema.texto,
            fontSize: letra.destaque,
            fontWeight: peso.forte,
            textAlign: "center",
            paddingHorizontal: aoVoltar ? alvo : 0,
          }}
        >
          {titulo}
        </Texto>
        {aoVoltar ? (
          <Pressable
            onPress={aoVoltar}
            accessibilityRole="button"
            accessibilityLabel={rotuloVoltar}
            style={{
              position: "absolute",
              left: -espaco.medio,
              top: espaco.secao,
              width: alvo,
              height: alvo,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: alvo / 2,
            }}
          >
            <ArrowLeft size={icones.medio} color={tema.textoSuave} />
          </Pressable>
        ) : null}
      </View>
      {/* A linha que separa o título do conteúdo vai de borda a borda da folha. */}
      <View
        style={{ height: 1, backgroundColor: tema.separador, marginHorizontal: -espaco.margem }}
      />
    </>
  );

  return (
    <ScreenStack
      style={{ position: "absolute", width: 0, height: 0 }}
      // Acaba a animação de entrar ou de sair; só interessa a de sair.
      onFinishTransitioning={() => {
        if (saindoRef.current) terminar();
      }}
    >
      <Screen style={{ position: "absolute", width: 0, height: 0 }} />
      {aberta && !saindo && (
        <ScreenStackItem
          key={apresentacao}
          screenId={`${idEcra}-${apresentacao}`}
          headerConfig={{ hidden: true }}
          stackPresentation="formSheet"
          sheetAllowedDetents={tamanho === "grande" ? [0.94] : "fitToContents"}
          sheetGrabberVisible
          sheetCornerRadius={raio.folha}
          sheetExpandsWhenScrolledToEdge={false}
          preventNativeDismiss={temAlteracoes}
          onNativeDismissCancelled={() => {
            fechoBarradoEm.current = Date.now();
            pedirDescarte();
          }}
          // O iOS avisa «fecho barrado» e logo «desapareceu» quando tira a folha à força; uma
          // folha tapada (câmara) só desaparece, sem o primeiro aviso, e volta sozinha.
          onDisappear={() => {
            const forcado = Date.now() - fechoBarradoEm.current < JANELA_FECHO_FORCADO_MS;
            if (abertaRef.current && temAlteracoesRef.current && forcado) {
              setApresentacao((n) => n + 1);
            }
          }}
          // Arrastar para fechar: o sistema já fechou; o pai passa a `aberta=false`.
          onDismissed={() => {
            aoFechar();
            terminar();
          }}
          contentStyle={{ backgroundColor: tema.superficie }}
        >
          {tamanho === "grande" ? (
            // O react-native-screens procura a lista que rola dentro do formSheet e ajusta-lhe o
            // tamanho; só encaixa bem com a lista sozinha ou com um título e a lista LIGADOS
            // DIRETAMENTE à folha (`RNSScreenContentWrapper.mm`). Dentro de uma caixa com margens,
            // a lista ficava na origem da folha, por cima do título. Por isso aqui há exatamente
            // dois filhos (o título, sem `collapsable`, e a ScrollView) e as margens vão no
            // `contentContainerStyle`, não numa caixa de fora.
            <>
              <View
                collapsable={false}
                onAccessibilityEscape={escapar}
                style={{ paddingHorizontal: espaco.margem }}
              >
                {cabecalho}
              </View>
              <ScrollView
                ref={refRolagem}
                // Só o iOS usa; no Android o sistema já encolhe o ecrã com o teclado.
                automaticallyAdjustKeyboardInsets
                onAccessibilityEscape={escapar}
                style={{ flex: 1 }}
                contentContainerStyle={{
                  paddingHorizontal: espaco.margem,
                  paddingTop: espaco.bloco,
                  paddingBottom: espaco.margem,
                }}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <ContextoFolhaMae.Provider value={contarFilha}>
                  {children}
                </ContextoFolhaMae.Provider>
              </ScrollView>
            </>
          ) : (
            // Sem ScrollView: dentro de uma folha que ajusta a altura ao conteúdo o iOS desloca
            // o conteúdo da ScrollView para cima do título (visto no simulador). Conteúdo que
            // pode ser longo pede `tamanho="grande"`.
            <View
              onAccessibilityEscape={escapar}
              style={{
                backgroundColor: tema.superficie,
                paddingHorizontal: espaco.margem,
                paddingBottom: espaco.margem,
              }}
            >
              {cabecalho}
              <View style={{ paddingTop: espaco.bloco }}>
                <ContextoFolhaMae.Provider value={contarFilha}>
                  {children}
                </ContextoFolhaMae.Provider>
              </View>
            </View>
          )}
        </ScreenStackItem>
      )}
    </ScreenStack>
  );
}
