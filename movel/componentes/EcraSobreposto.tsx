// Ecrã cheio por cima da página e da barra de abas, com seta de voltar e título. Não é uma folha
// nativa: é uma vista desenhada pela app, num anfitrião montado na raiz (`AnfitriaoSobrepostos`), por
// isso trocar de ecrã é instantâneo (sem esperar pela saída da folha do iOS) e os avisos (Toast) e os
// alertas do sistema ficam sempre por cima. Mesmas props que o `BottomSheet`, para os outros ecrãs
// migrarem sem mexer em quem os abre. Sem anfitrião (testes, ecrãs soltos) desenha-se no sítio.
import {
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import {
  Alert,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import { ArrowLeft } from "lucide-react-native";
import { create } from "zustand";
import { alvo, duracao, espaco, icones, letra, mola, peso, useTema } from "../tema";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useReduzirMovimento } from "./base";
import { registarFolhaAberta } from "./folhasAbertas";
import Texto from "./Texto";

/** Depois deste tempo a saída (mola de 0,35 s) já acabou e o ecrã desmonta-se. Com movimento
 *  reduzido a saída é um desvanecimento de `duracao.rapido`. */
export const TEMPO_DA_SAIDA_MS = 450;
/** Largura da faixa da borda esquerda que apanha o gesto de voltar do iOS. */
const FAIXA_DA_BORDA = 24;
/** Arrasto mínimo, na horizontal, para a borda esquerda contar como «voltar». */
const ARRASTO_PARA_VOLTAR = 70;

interface Anfitriao {
  itens: Record<string, ReactNode>;
  /** Anfitriões montados (0 nos testes e ecrãs soltos: o ecrã desenha-se no sítio). */
  anfitrioes: number;
  publicar: (id: string, elemento: ReactNode) => void;
  retirar: (id: string) => void;
  registar: (mais: number) => void;
}

const useAnfitriao = create<Anfitriao>((set) => ({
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

/** Monta-se UMA vez, na raiz, depois de tudo menos do Toast: desenha os ecrãs sobrepostos abertos,
 *  o mais recente por cima. */
export function AnfitriaoSobrepostos() {
  const itens = useAnfitriao((s) => s.itens);
  useEffect(() => {
    useAnfitriao.getState().registar(1);
    return () => useAnfitriao.getState().registar(-1);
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

/** Entrada escalonada de um bloco do conteúdo: sobe e aparece com um atraso por posição
 *  (`duracao.escalonar`). Com movimento reduzido aparece logo, sem mexer. */
export function EntradaEscalonada({ indice, children }: { indice: number; children: ReactNode }) {
  const reduzir = useReduzirMovimento();
  const p = useSharedValue(reduzir ? 1 : 0);
  useEffect(() => {
    if (reduzir) return;
    p.set(withDelay(indice * duracao.escalonar, withSpring(1, mola.padrao)));
  }, [indice, reduzir, p]);
  const estilo = useAnimatedStyle(() => ({
    opacity: p.get(),
    transform: [{ translateY: (1 - p.get()) * espaco.secao }],
  }));
  return <Animated.View style={estilo}>{children}</Animated.View>;
}

interface PropsCorpo {
  visivel: boolean;
  titulo: string;
  tituloFixo: boolean;
  aoVoltar?: () => void;
  rotuloVoltar: string;
  escapar: () => void;
  refRolagem?: Ref<ComponentRef<typeof ScrollView>>;
  children: ReactNode;
}

function Corpo({
  visivel,
  titulo,
  tituloFixo,
  aoVoltar,
  rotuloVoltar,
  escapar,
  refRolagem,
  children,
}: PropsCorpo) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const { width } = useWindowDimensions();
  const insets = useContext(SafeAreaInsetsContext);
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(
      reduzir
        ? withTiming(visivel ? 1 : 0, { duration: duracao.rapido })
        : withSpring(visivel ? 1 : 0, mola.padrao),
    );
  }, [visivel, reduzir, p]);
  const estilo = useAnimatedStyle(() => ({
    opacity: p.get(),
    // Entra da direita, como as Definições; o desvanecimento não leva deslocação.
    transform: reduzir ? [] : [{ translateX: (1 - p.get()) * width * 0.35 }],
  }));

  // Transição entre o ecrã principal e um passo interno (`aoVoltar` presente): entra da direita
  // ao avançar e volta da esquerda ao recuar, rolando para o topo em ambos os casos.
  const emPasso = Boolean(aoVoltar);
  const prevEmPasso = useRef(emPasso);
  const passoProgresso = useSharedValue(1);
  const passoDirecao = useSharedValue(1);
  const scrollLocal = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const scroll = refRolagem ?? scrollLocal;
  useEffect(() => {
    if (prevEmPasso.current === emPasso) return;
    const entrando = emPasso;
    prevEmPasso.current = emPasso;
    if (typeof scroll !== "function") scroll.current?.scrollTo({ y: 0, animated: false });
    passoDirecao.set(entrando ? 1 : -1);
    passoProgresso.set(0);
    passoProgresso.set(
      reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao),
    );
  }, [emPasso, reduzir, passoProgresso, passoDirecao, scroll]);
  const estiloPasso = useAnimatedStyle(() => ({
    opacity: passoProgresso.get(),
    transform: reduzir
      ? []
      : [{ translateX: (1 - passoProgresso.get()) * passoDirecao.get() * width * 0.28 }],
  }));

  // O gesto de voltar do iOS (arrastar a partir da borda esquerda): sem o `gesture-handler`, uma
  // faixa fina que só reclama o toque se o arrasto for sobretudo horizontal.
  // Criado a cada desenho para ler o `escapar` de agora; ninguém desenha a meio de um arrasto.
  const borda = PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) => g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderRelease: (_e, g) => {
      if (g.dx > ARRASTO_PARA_VOLTAR) escapar();
    },
  });

  return (
    <Animated.View
      testID="ecra-sobreposto"
      accessibilityViewIsModal
      onAccessibilityEscape={escapar}
      pointerEvents={visivel ? "auto" : "none"}
      style={[StyleSheet.absoluteFill, { backgroundColor: tema.fundo }, estilo]}
    >
      <View
        style={{
          paddingTop: (insets?.top ?? 0) + espaco.medio,
          paddingHorizontal: espaco.margem,
          paddingBottom: espaco.medio,
          // O título e a seta partilham a mesma faixa de `alvo`, por baixo do entalhe.
          minHeight: (insets?.top ?? 0) + espaco.medio * 2 + alvo,
          justifyContent: "center",
        }}
      >
        <Texto
          literal={!tituloFixo}
          accessibilityRole="header"
          // Títulos com o nome de uma conta passam para a segunda linha em vez de cortar.
          numberOfLines={2}
          style={{
            color: tema.texto,
            fontSize: letra.cabecalho,
            fontWeight: peso.medio,
            textAlign: "center",
            paddingHorizontal: alvo,
          }}
        >
          {titulo}
        </Texto>
        <Pressable
          onPress={aoVoltar ?? escapar}
          accessibilityRole="button"
          accessibilityLabel={rotuloVoltar}
          style={{
            position: "absolute",
            left: espaco.margem - espaco.medio,
            top: (insets?.top ?? 0) + espaco.medio,
            width: alvo,
            height: alvo,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: alvo / 2,
          }}
        >
          <ArrowLeft size={icones.medio} color={tema.textoSuave} />
        </Pressable>
      </View>
      <View style={{ height: 1, backgroundColor: tema.separador }} />
      <ScrollView
        ref={scroll}
        // Só o iOS usa; no Android o sistema já encolhe o ecrã com o teclado.
        automaticallyAdjustKeyboardInsets
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: espaco.margem,
          paddingBottom: (insets?.bottom ?? 0) + espaco.secao,
          gap: espaco.margem,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={[{ gap: espaco.margem }, estiloPasso]}>{children}</Animated.View>
      </ScrollView>
      <View
        accessible={false}
        {...borda.panHandlers}
        style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: FAIXA_DA_BORDA }}
      />
    </Animated.View>
  );
}

export default function EcraSobreposto({
  aberta,
  aoFechar,
  titulo,
  children,
  aoVoltar,
  tituloFixo = false,
  rotuloVoltar = "Voltar",
  temAlteracoes = false,
  aoFicarFechada,
  refRolagem,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  /** O título é texto fixo da app (adapta-se ao idioma); com o nome de uma conta, não. */
  tituloFixo?: boolean;
  children: ReactNode;
  /** Seta de voltar a um passo anterior do mesmo ecrã, no lugar de fechar. */
  aoVoltar?: () => void;
  rotuloVoltar?: string;
  /** Compatível com o `BottomSheet`: o ecrã é sempre de altura total e rola. */
  tamanho?: "conteudo" | "grande";
  /** Voltar com alterações por gravar pergunta antes de fechar. */
  temAlteracoes?: boolean;
  /** Corre uma só vez quando a saída acaba. */
  aoFicarFechada?: () => void;
  refRolagem?: Ref<ComponentRef<typeof ScrollView>>;
}) {
  const reduzir = useReduzirMovimento();
  const id = useId();
  const comAnfitriao = useAnfitriao((s) => s.anfitrioes > 0);
  const [montada, setMontada] = useState(aberta);
  if (aberta && !montada) setMontada(true);
  useEffect(() => (montada ? registarFolhaAberta() : undefined), [montada]);

  const aoFicarFechadaRef = useRef(aoFicarFechada);
  useEffect(() => {
    aoFicarFechadaRef.current = aoFicarFechada;
  });
  // Saída acabada: desmonta e avisa. O temporizador cancela-se se o ecrã voltar a abrir a meio.
  useEffect(() => {
    if (aberta || !montada) return undefined;
    const t = setTimeout(
      () => {
        setMontada(false);
        aoFicarFechadaRef.current?.();
      },
      reduzir ? duracao.rapido : TEMPO_DA_SAIDA_MS,
    );
    return () => clearTimeout(t);
  }, [aberta, montada, reduzir]);

  const escapar = () => {
    if (aoVoltar) aoVoltar();
    else if (temAlteracoes) {
      Alert.alert(adaptarAoIdioma("Descartar alterações?"), undefined, [
        { text: adaptarAoIdioma("Continuar a editar"), style: "cancel" },
        { text: adaptarAoIdioma("Descartar"), style: "destructive", onPress: aoFechar },
      ]);
    } else aoFechar();
  };

  const corpo = montada ? (
    <Corpo
      visivel={aberta}
      titulo={titulo}
      tituloFixo={tituloFixo}
      aoVoltar={aoVoltar}
      rotuloVoltar={rotuloVoltar}
      escapar={escapar}
      refRolagem={refRolagem}
    >
      {children}
    </Corpo>
  ) : null;

  // No anfitrião: publica-se a cada desenho (o conteúdo acompanha quem o abriu) e retira-se ao sair.
  const publicar = useAnfitriao((s) => s.publicar);
  const retirar = useAnfitriao((s) => s.retirar);
  useLayoutEffect(() => {
    if (!comAnfitriao) return;
    if (corpo) publicar(id, corpo);
    else retirar(id);
  });
  useEffect(() => () => retirar(id), [id, retirar]);

  return comAnfitriao ? null : corpo;
}
