// Painel flutuante com véu escurecido instantâneo, para seletores e menus curtos (sem abrir folha
// por cima de folha). Recua imediatamente a qualquer toque fora do cartão, usa mola suave (ou
// desvanecimento rápido com movimento reduzido) e desenha-se no anfitrião da raiz (`AnfitriaoPaineis`,
// acima das abas e dos ecrãs sobrepostos e abaixo do Toast) — sem `<Modal>` nativo nos ecrãs normais,
// para nunca tapar avisos nem bloquear a abertura da folha nativa (`RegistoRapido`) ou de alertas ao sair.
//
// Quando aberto DENTRO de uma folha nativa (`BottomSheet` / `ContextoFolhaMae`), usa `<Modal>` transparente
// para aparecer acima da folha do sistema e espera pelo `onDismiss` do iOS antes de avisar `aoFicarFechada`.
// Se um painel abrir dentro de outro `PainelFlutuante` (ex.: escolher Categoria, Conta, Data, Mês, Cor ou
// Ícone dentro de qualquer cartão de edição ou importação), o filho entra como PASSO INTERNO do próprio
// cartão pai (deslizando na horizontal com seta `←` de voltar, sem empilhar cartão sobre cartão).
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  Alert,
  BackHandler,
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
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { create } from "zustand";
import { adaptarAoIdioma } from "../idioma/idioma";
import { alvo, duracao, espaco, icones, letra, mola, peso, raio, useTema } from "../tema";
import { useReduzirMovimento } from "./base";
import { ContextoFolhaMae, registarFolhaAberta } from "./folhasAbertas";
import Texto from "./Texto";

/** Tempo de saída antes de desmontar o painel. */
export const TEMPO_SAIDA_PAINEL_MS = duracao.rapido;

interface EstadoAnfitriaoPaineis {
  itens: Record<string, ReactNode>;
  anfitrioes: number;
  publicar: (id: string, elemento: ReactNode) => void;
  retirar: (id: string) => void;
  registar: (mais: number) => void;
}

const useAnfitriaoPaineis = create<EstadoAnfitriaoPaineis>((set) => ({
  itens: {},
  anfitrioes: 0,
  publicar: (id, elemento) => set((s) => ({ itens: { ...s.itens, [id]: elemento } })),
  retirar: (id) =>
    set((s) => {
      if (!(id in s.itens)) return s;
      const resto = { ...s.itens };
      delete resto[id];
      return { itens: resto };
    }),
  registar: (mais) => set((s) => ({ anfitrioes: s.anfitrioes + mais })),
}));

/** Monta-se UMA vez na raiz (`app/_layout.tsx`), acima do `AnfitriaoSobrepostos` e abaixo do `Toast`. */
export function AnfitriaoPaineis() {
  const itens = useAnfitriaoPaineis((s) => s.itens);
  useEffect(() => {
    useAnfitriaoPaineis.getState().registar(1);
    return () => useAnfitriaoPaineis.getState().registar(-1);
  }, []);
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {Object.entries(itens).map(([id, elemento]) => (
        <View key={id} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
          {elemento}
        </View>
      ))}
    </View>
  );
}

interface PassoFilho {
  titulo: string;
  tituloFixo: boolean;
  aoVoltar: () => void;
  rotuloVoltar: string;
  temAlteracoes: boolean;
  corpo: ReactNode;
}

interface AnfitriaoFilhos {
  ordem: string[];
  itens: Record<string, PassoFilho>;
  ouvintes: Set<() => void>;
  assinar: (fn: () => void) => () => void;
  obterAtivo: () => { id: string; passo: PassoFilho } | null;
  publicar: (id: string, passo: PassoFilho) => void;
  retirar: (id: string) => void;
}

function criarAnfitriao(): AnfitriaoFilhos {
  let ativoCache: { id: string; passo: PassoFilho } | null = null;
  const recalcular = (ordem: string[], itens: Record<string, PassoFilho>) => {
    const ultimoId = ordem[ordem.length - 1];
    ativoCache = ultimoId && itens[ultimoId] ? { id: ultimoId, passo: itens[ultimoId] } : null;
  };
  const estado: AnfitriaoFilhos = {
    ordem: [],
    itens: {},
    ouvintes: new Set(),
    assinar(fn) {
      estado.ouvintes.add(fn);
      return () => {
        estado.ouvintes.delete(fn);
      };
    },
    obterAtivo() {
      return ativoCache;
    },
    publicar(id, passo) {
      if (!estado.ordem.includes(id)) estado.ordem = [...estado.ordem, id];
      estado.itens = { ...estado.itens, [id]: passo };
      recalcular(estado.ordem, estado.itens);
      for (const fn of estado.ouvintes) fn();
    },
    retirar(id) {
      if (!(id in estado.itens)) return;
      const resto = { ...estado.itens };
      delete resto[id];
      estado.itens = resto;
      estado.ordem = estado.ordem.filter((x) => x !== id);
      recalcular(estado.ordem, estado.itens);
      for (const fn of estado.ouvintes) fn();
    },
  };
  return estado;
}

const ContextoPainelPai = createContext<AnfitriaoFilhos | null>(null);

export default function PainelFlutuante({
  aberta,
  aoFechar,
  aoFicarFechada,
  aoVoltar,
  rotuloVoltar = "Voltar",
  temAlteracoes = false,
  titulo,
  tituloFixo = false,
  tamanho = "conteudo",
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
  const insets = useContext(SafeAreaInsetsContext);
  const pai = useContext(ContextoPainelPai);
  const contarNaMae = useContext(ContextoFolhaMae);
  const comAnfitriao = useAnfitriaoPaineis((s) => s.anfitrioes > 0);
  // Só usa Modal nativo quando está dentro de uma folha nativa (`BottomSheet`), para subir acima dela.
  const usaModal = !pai && contarNaMae !== null;
  const id = useId();
  const [anfitriao] = useState(criarAnfitriao);
  const filhoAtivo = useSyncExternalStore(
    anfitriao.assinar,
    anfitriao.obterAtivo,
    anfitriao.obterAtivo,
  );
  const passoFilho = !pai ? (filhoAtivo?.passo ?? null) : null;
  const passoFilhoId = !pai ? (filhoAtivo?.id ?? null) : null;

  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  const [visivelModal, setVisivelModal] = useState(aberta);
  if (aberta && !visivelModal) setVisivelModal(true);

  useEffect(() => (montada ? registarFolhaAberta() : undefined), [montada]);
  useEffect(() => {
    if (!montada || !contarNaMae) return undefined;
    contarNaMae(1);
    return () => contarNaMae(-1);
  }, [montada, contarNaMae]);

  const aoFicarFechadaRef = useRef(aoFicarFechada);
  useEffect(() => {
    aoFicarFechadaRef.current = aoFicarFechada;
  });
  const concluirModalRef = useRef<(() => void) | null>(null);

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
    if (!usaModal) {
      const t = setTimeout(() => {
        setMontada(false);
        aoFicarFechadaRef.current?.();
      }, TEMPO_SAIDA_PAINEL_MS);
      return () => clearTimeout(t);
    }
    let concluido = false;
    const concluir = () => {
      if (concluido) return;
      concluido = true;
      concluirModalRef.current = null;
      setMontada(false);
      aoFicarFechadaRef.current?.();
    };
    let tFallback: ReturnType<typeof setTimeout> | null = null;
    const t = setTimeout(() => {
      concluirModalRef.current = concluir;
      setVisivelModal(false);
      tFallback = setTimeout(concluir, TEMPO_SAIDA_PAINEL_MS);
    }, TEMPO_SAIDA_PAINEL_MS);
    return () => {
      clearTimeout(t);
      if (tFallback) clearTimeout(tFallback);
      concluirModalRef.current = null;
    };
  }, [aberta, montada, reduzir, usaModal, p, veu]);

  const estiloVeu = useAnimatedStyle(() => ({
    opacity: veu.get(),
  }));

  const estiloCartao = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: reduzir
      ? []
      : [{ translateY: (1 - p.get()) * 14 }, { scale: 0.94 + p.get() * 0.06 }],
  }));

  const tituloEfetivo = passoFilho ? passoFilho.titulo : titulo;
  const tituloFixoEfetivo = passoFilho ? passoFilho.tituloFixo : tituloFixo;
  const aoVoltarEfetivo = passoFilho ? passoFilho.aoVoltar : aoVoltar;
  const rotuloVoltarEfetivo = passoFilho ? passoFilho.rotuloVoltar : rotuloVoltar;
  const temAlteracoesEfetivo = temAlteracoes || Boolean(passoFilho?.temAlteracoes);

  // Transição lateral suave quando o conteúdo troca para um passo interno (próprio ou de um seletor
  // filho) e quando regressa ao passo principal, tudo dentro do mesmo cartão flutuante.
  const chavePasso = passoFilhoId ?? (aoVoltar ? "__proprio" : "");
  const prevChavePasso = useRef(chavePasso);
  const passoProgresso = useSharedValue(1);
  const passoDirecao = useSharedValue(1);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  useEffect(() => {
    if (!aberta) {
      prevChavePasso.current = "";
      passoProgresso.set(1);
      return;
    }
    if (prevChavePasso.current === chavePasso) return;
    const entrando = chavePasso !== "";
    prevChavePasso.current = chavePasso;
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    passoDirecao.set(entrando ? 1 : -1);
    passoProgresso.set(0);
    passoProgresso.set(
      reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao),
    );
  }, [aberta, chavePasso, reduzir, passoProgresso, passoDirecao]);

  const estiloPasso = useAnimatedStyle(() => ({
    opacity: passoProgresso.get(),
    transform: reduzir
      ? []
      : [{ translateX: (1 - passoProgresso.get()) * passoDirecao.get() * 56 }],
  }));

  const larguraCartao = Math.min(width - espaco.margem * 2, 420);
  const alturaMaxima = Math.round(height * (tamanho === "grande" ? 0.84 : 0.76));

  const tentarFechar = () => {
    if (temAlteracoesEfetivo) {
      Alert.alert(adaptarAoIdioma("Descartar alterações?"), undefined, [
        { text: adaptarAoIdioma("Continuar a editar"), style: "cancel" },
        { text: adaptarAoIdioma("Descartar"), style: "destructive", onPress: aoFechar },
      ]);
    } else {
      aoFechar();
    }
  };

  const escapar = () => {
    if (aoVoltarEfetivo) aoVoltarEfetivo();
    else tentarFechar();
  };

  const escaparRef = useRef(escapar);
  useEffect(() => {
    escaparRef.current = escapar;
  });
  useEffect(() => {
    if (!aberta || !montada || usaModal) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      escaparRef.current();
      return true;
    });
    return () => sub.remove();
  }, [aberta, montada, usaModal]);

  const camada = montada ? (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      pointerEvents={aberta ? "auto" : "none"}
      accessibilityViewIsModal={aberta}
      accessibilityElementsHidden={!aberta}
      importantForAccessibility={aberta ? "auto" : "no-hide-descendants"}
      onAccessibilityEscape={escapar}
      style={[
        pai || (comAnfitriao && !usaModal) ? StyleSheet.absoluteFill : { flex: 1 },
        {
          alignItems: "center",
          justifyContent: "center",
          padding: espaco.margem,
          // Com o teclado aberto o cartão encolhe e nunca passa por baixo do entalhe.
          paddingTop: Math.max(espaco.margem, insets?.top ?? 0),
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
            flexShrink: 1,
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
          {aoVoltarEfetivo && (
            <Pressable
              onPress={aoVoltarEfetivo}
              accessibilityRole="button"
              accessibilityLabel={adaptarAoIdioma(rotuloVoltarEfetivo)}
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
            literal={!tituloFixoEfetivo}
            accessibilityRole="header"
            numberOfLines={2}
            style={{
              color: tema.texto,
              fontSize: letra.cabecalho,
              fontWeight: peso.medio,
              textAlign: "center",
              paddingHorizontal: alvo,
            }}
          >
            {tituloEfetivo}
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
          ref={scrollRef}
          bounces={false}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: espaco.margem }}
        >
          <Animated.View style={estiloPasso}>
            <View
              accessible={!passoFilho}
              accessibilityElementsHidden={Boolean(passoFilho)}
              importantForAccessibility={passoFilho ? "no-hide-descendants" : "auto"}
              style={passoFilho ? { display: "none" } : undefined}
            >
              {children}
            </View>
            {passoFilho ? passoFilho.corpo : null}
          </Animated.View>
        </ScrollView>
      </Animated.View>
    </KeyboardAvoidingView>
  ) : null;

  // Filho dentro de outro `PainelFlutuante`: entra como passo interno do cartão raiz (sem segundo cartão).
  useLayoutEffect(() => {
    if (!pai) return;
    if (aberta) {
      pai.publicar(id, {
        titulo,
        tituloFixo,
        aoVoltar: aoVoltar ?? tentarFechar,
        rotuloVoltar: aoVoltar ? rotuloVoltar : "Voltar",
        temAlteracoes,
        corpo: children,
      });
    } else {
      pai.retirar(id);
    }
  });
  useEffect(() => {
    if (!pai) return undefined;
    return () => pai.retirar(id);
  }, [pai, id]);

  const raiz = montada ? (
    <ContextoPainelPai.Provider value={anfitriao}>{camada}</ContextoPainelPai.Provider>
  ) : null;

  const publicarRaiz = useAnfitriaoPaineis((s) => s.publicar);
  const retirarRaiz = useAnfitriaoPaineis((s) => s.retirar);
  useLayoutEffect(() => {
    if (pai || usaModal || !comAnfitriao) return;
    if (raiz) publicarRaiz(id, raiz);
    else retirarRaiz(id);
  });
  useEffect(() => {
    if (pai || usaModal) return undefined;
    return () => retirarRaiz(id);
  }, [pai, usaModal, id, retirarRaiz]);

  if (pai) return null;
  if (!montada) return null;

  if (usaModal) {
    return (
      <Modal
        testID="painel-flutuante-modal"
        transparent
        animationType="none"
        statusBarTranslucent
        visible={visivelModal}
        onRequestClose={escapar}
        onDismiss={() => concluirModalRef.current?.()}
      >
        {raiz}
      </Modal>
    );
  }

  return comAnfitriao ? null : raiz;
}
