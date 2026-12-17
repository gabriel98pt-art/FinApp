// Painel flutuante com véu escurecido instantâneo, para seletores e menus curtos (sem abrir folha
// por cima de folha). Recua imediatamente a qualquer toque fora do cartão, usa mola suave (ou
// desvanecimento rápido com movimento reduzido) e funciona tanto nos ecrãs principais como por cima
// das folhas de registo graças ao Modal transparente.
//
// Se um painel abrir dentro de outro (ex.: escolher Categoria dentro de «Editar linha» da
// Importação), o filho publica-se numa camada irmã (`CamadaDeFilhos`) dentro do MESMO Modal do pai
// — no iOS, abrir um segundo Modal nativo por cima de outro é ignorado pelo sistema.
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import { ArrowLeft, X } from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { adaptarAoIdioma } from "../idioma/idioma";
import { alvo, duracao, espaco, icones, letra, mola, peso, raio, useTema } from "../tema";
import { useReduzirMovimento } from "./base";
import { registarFolhaAberta } from "./folhasAbertas";
import Texto from "./Texto";

/** Tempo de saída antes de desmontar o Modal transparente. */
export const TEMPO_SAIDA_PAINEL_MS = duracao.rapido;

interface AnfitriaoFilhos {
  itens: Record<string, ReactNode>;
  ouvintes: Set<() => void>;
  assinar: (fn: () => void) => () => void;
  obter: () => Record<string, ReactNode>;
  publicar: (id: string, elemento: ReactNode) => void;
  retirar: (id: string) => void;
}

function criarAnfitriao(): AnfitriaoFilhos {
  const estado: AnfitriaoFilhos = {
    itens: {},
    ouvintes: new Set(),
    assinar(fn) {
      estado.ouvintes.add(fn);
      return () => {
        estado.ouvintes.delete(fn);
      };
    },
    obter() {
      return estado.itens;
    },
    publicar(id, elemento) {
      estado.itens = { ...estado.itens, [id]: elemento };
      for (const fn of estado.ouvintes) fn();
    },
    retirar(id) {
      if (!(id in estado.itens)) return;
      const resto = { ...estado.itens };
      delete resto[id];
      estado.itens = resto;
      for (const fn of estado.ouvintes) fn();
    },
  };
  return estado;
}

const ContextoPainelPai = createContext<AnfitriaoFilhos | null>(null);

/** Camada irmã dentro do Modal do pai: só esta vista redesenha quando um painel filho abre/muda,
 *  sem fazer o pai nem os filhos entrarem em ciclo. */
function CamadaDeFilhos({ anfitriao }: { anfitriao: AnfitriaoFilhos }) {
  const itens = useSyncExternalStore(anfitriao.assinar, anfitriao.obter, anfitriao.obter);
  const entradas = Object.entries(itens);
  if (entradas.length === 0) return null;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {entradas.map(([filhoId, elemento]) => (
        <View key={filhoId} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {elemento}
        </View>
      ))}
    </View>
  );
}

export default function PainelFlutuante({
  aberta,
  aoFechar,
  aoFicarFechada,
  aoVoltar,
  rotuloVoltar = "Voltar",
  temAlteracoes = false,
  titulo,
  tituloFixo = false,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  /** Corre uma só vez quando a saída acaba. */
  aoFicarFechada?: () => void;
  /** Seta de voltar a um passo anterior do mesmo painel, no lugar de fechar. */
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  /** Fechar com alterações por gravar pergunta antes de sair. */
  temAlteracoes?: boolean;
  titulo: string;
  /** O título é texto fixo da app (adapta-se ao idioma); nomes da pessoa não se adaptam. */
  tituloFixo?: boolean;
  /** Compatível com `BottomSheet`: o painel ajusta-se ao conteúdo e rola quando precisa. */
  tamanho?: "conteudo" | "grande";
  children: ReactNode;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const { width, height } = useWindowDimensions();
  const pai = useContext(ContextoPainelPai);
  const id = useId();
  const [anfitriao] = useState(criarAnfitriao);

  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  useEffect(() => (montada ? registarFolhaAberta() : undefined), [montada]);

  const aoFicarFechadaRef = useRef(aoFicarFechada);
  useEffect(() => {
    aoFicarFechadaRef.current = aoFicarFechada;
  });

  const p = useSharedValue(aberta ? 1 : 0);
  const veu = useSharedValue(aberta ? 1 : 0);

  useEffect(() => {
    if (!montada) return undefined;
    if (aberta) {
      veu.set(withTiming(1, { duration: duracao.rapido }));
      p.set(reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao));
      return undefined;
    }
    veu.set(withTiming(0, { duration: TEMPO_SAIDA_PAINEL_MS }));
    p.set(withTiming(0, { duration: TEMPO_SAIDA_PAINEL_MS }));
    const t = setTimeout(() => {
      setMontada(false);
      aoFicarFechadaRef.current?.();
    }, TEMPO_SAIDA_PAINEL_MS);
    return () => clearTimeout(t);
  }, [aberta, montada, reduzir, p, veu]);

  const estiloVeu = useAnimatedStyle(() => ({
    opacity: veu.get(),
  }));

  const estiloCartao = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: reduzir
      ? []
      : [{ translateY: (1 - p.get()) * 14 }, { scale: 0.94 + p.get() * 0.06 }],
  }));

  const larguraCartao = Math.min(width - espaco.margem * 2, 420);
  const alturaMaxima = Math.round(height * 0.76);

  const tentarFechar = () => {
    if (temAlteracoes) {
      Alert.alert(adaptarAoIdioma("Descartar alterações?"), undefined, [
        { text: adaptarAoIdioma("Continuar a editar"), style: "cancel" },
        { text: adaptarAoIdioma("Descartar"), style: "destructive", onPress: aoFechar },
      ]);
    } else {
      aoFechar();
    }
  };

  const escapar = () => {
    if (aoVoltar) aoVoltar();
    else tentarFechar();
  };

  const camada = montada ? (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      accessibilityViewIsModal={aberta}
      accessibilityElementsHidden={!aberta}
      importantForAccessibility={aberta ? "auto" : "no-hide-descendants"}
      onAccessibilityEscape={escapar}
      style={[
        pai ? StyleSheet.absoluteFill : { flex: 1 },
        {
          alignItems: "center",
          justifyContent: "center",
          padding: espaco.margem,
        },
      ]}
    >
      {/* Véu liso escurecido por baixo do cartão: resposta imediata, qualquer toque fora fecha. */}
      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: tema.veu }, estiloVeu]}
      />
      <Pressable
        testID="painel-flutuante-veu"
        accessibilityRole="button"
        accessibilityLabel={adaptarAoIdioma("Fechar")}
        onPress={tentarFechar}
        style={StyleSheet.absoluteFill}
      />

      <Animated.View
        testID="painel-flutuante"
        style={[
          {
            width: larguraCartao,
            maxHeight: alturaMaxima,
            borderRadius: raio.cartao,
            borderWidth: 1,
            borderColor: tema.contorno,
            backgroundColor: tema.superficie,
            overflow: "hidden",
            ...tema.sombraCartao,
          },
          estiloCartao,
        ]}
      >
        <View
          style={{
            minHeight: alvo + espaco.pequeno * 2,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: espaco.margem,
            paddingVertical: espaco.pequeno,
          }}
        >
          {aoVoltar && (
            <Pressable
              onPress={aoVoltar}
              accessibilityRole="button"
              accessibilityLabel={adaptarAoIdioma(rotuloVoltar)}
              style={{
                position: "absolute",
                left: espaco.pequeno,
                width: alvo,
                height: alvo,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: alvo / 2,
              }}
            >
              <ArrowLeft size={icones.medio} color={tema.textoSuave} />
            </Pressable>
          )}
          <Texto
            literal={!tituloFixo}
            accessibilityRole="header"
            numberOfLines={2}
            style={{
              color: tema.texto,
              fontSize: letra.destaque,
              fontWeight: peso.forte,
              textAlign: "center",
              paddingHorizontal: alvo,
            }}
          >
            {titulo}
          </Texto>
          <Pressable
            onPress={tentarFechar}
            accessibilityRole="button"
            accessibilityLabel={adaptarAoIdioma("Fechar")}
            style={{
              position: "absolute",
              right: espaco.pequeno,
              width: alvo,
              height: alvo,
              alignItems: "center",
              justifyContent: "center",
              borderRadius: alvo / 2,
            }}
          >
            <X size={icones.medio} color={tema.textoSuave} />
          </Pressable>
        </View>
        <View style={{ height: 1, backgroundColor: tema.separador }} />
        <ScrollView
          bounces={false}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: espaco.margem }}
        >
          {children}
        </ScrollView>
      </Animated.View>
      {!pai && <CamadaDeFilhos anfitriao={anfitriao} />}
    </KeyboardAvoidingView>
  ) : null;

  // Filho dentro de outro painel: publica-se na camada irmã do pai (sem abrir segundo Modal no iOS).
  useLayoutEffect(() => {
    if (!pai) return;
    if (camada) pai.publicar(id, camada);
    else pai.retirar(id);
  });
  useEffect(() => {
    if (!pai) return undefined;
    return () => pai.retirar(id);
  }, [pai, id]);

  if (pai) return null;
  if (!montada) return null;

  return (
    <Modal
      transparent
      animationType="none"
      statusBarTranslucent
      visible={montada}
      onRequestClose={escapar}
    >
      <ContextoPainelPai.Provider value={anfitriao}>{camada}</ContextoPainelPai.Provider>
    </Modal>
  );
}
