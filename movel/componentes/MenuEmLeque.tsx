// O leque de botões do «+» e do «Mais» da barra de abas: sem folha, por cima de tudo. Um véu
// desfocado fecha-o ao toque em qualquer sítio fora dos botões. `arco` (o «+»: bolhas redondas da cor
// da categoria que abrem em leque sobre o botão do meio, cada uma com o nome numa cápsula de vidro) e
// `coluna` (o «Mais»: cápsulas de vidro em pilha a partir do canto direito, com a bolha do ícone junto
// ao «Mais»). Quem o monta decide o que cada botão faz, inclusive fechá-lo (`aoFechar`), e deixa a
// barra por cima dele.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { Check } from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { ICONE_SOBRE_ESCURO, razaoContraste } from "@partilhado/utils/interface/categoriaVisual";
import { adaptarAoIdioma, useIdioma } from "../idioma/idioma";
import type { IconeAba } from "../navegacao/abas";
import {
  alvo,
  degradeDoAcento,
  duracao,
  espaco,
  icones,
  letra,
  mola,
  opacidadeSombraCor,
  peso,
  raio,
  useModoTema,
  useTema,
} from "../tema";
import { comOpacidade, useReduzirMovimento } from "./base";
import { useVidroAtivo } from "./FundoVidro";
import Texto from "./Texto";
import Toque from "./Toque";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";

export type FormaLeque = "arco" | "coluna";

export interface ItemLeque {
  id: string;
  rotulo: string;
  Icone: IconeAba;
  /** Cor da bolha do arco (a da categoria, no registo). Sem ela a bolha veste o destaque do tema. */
  cor?: string;
  /** Só se ouve (accessibilityHint): no ecrã o rótulo já chega. */
  dica?: string;
  selecionado?: boolean;
  aoEscolher: () => void;
}

/** Largura que cada botão do arco ocupa (o rótulo nunca passa dela mais um espaço); o passo entre
 *  botões é esta largura mais um espaço. Com 3 botões cabe num ecrã de 375 com 19 de folga de cada
 *  lado, e o rótulo do meio deixa 20 até à bolha do vizinho. */
export const LARGURA_ARCO = 104;
/** Quanto o botão do meio sobe acima dos das pontas (o arco). */
const ELEVACAO_ARCO = 56;
/** Diâmetro da bolha de cada ação do arco, e o do ícone lá dentro. */
export const DIAMETRO_BOLHA_ARCO = 72;
const ICONE_BOLHA_ARCO = Math.round(DIAMETRO_BOLHA_ARCO * 0.45);
/** Diâmetro da bolha do ícone na coluna: o alvo mínimo de toque. */
const DIAMETRO_BOLHA_COLUNA = alvo;
/** Largura mínima de um botão da coluna: alinha as cápsulas pela direita sem ficarem desiguais. */
const LARGURA_COLUNA = 168;
/** De onde os botões partem, abaixo da posição final: perto do botão da barra que abriu o leque. */
const DESCIDA = alvo * 2;
const ESCALA_INICIAL = 0.6;
/** O fio interior claro da bolha do arco (branco, 1 pt) que lhe dá volume. */
const OPACIDADE_FIO = 0.25;
/** Fundo da bolha do ícone na coluna: o mesmo tom (14 % do destaque) do botão secundário, sobre o
 *  qual `destaqueTexto` já está medido a 4,5:1 nos 12 temas (`temasContraste.test.ts`). */
const OPACIDADE_BOLHA_COLUNA = 0.14;
/** Desfoque do que está por baixo do véu (a barra de abas usa 60). */
const INTENSIDADE_VEU = 40;
/** Contraste mínimo (WCAG, elementos gráficos) do ícone branco sobre a bolha do arco. */
const CONTRASTE_ICONE_BOLHA = 3;

const VeuDesfocado = Animated.createAnimatedComponent(BlurView);

/** Posição de cada botão do arco, a contar do centro (`x`) e da linha de base (`y`, para cima): o
 *  do meio é o mais alto e as pontas assentam na base, numa parábola. Com 2 botões ficam lado a
 *  lado. Função pura. */
export function posicaoNoArco(indice: number, total: number): { x: number; y: number } {
  const meio = (total - 1) / 2;
  const desvio = indice - meio;
  return {
    x: desvio * (LARGURA_ARCO + espaco.medio),
    y: meio > 0.5 ? ELEVACAO_ARCO * (1 - (desvio / meio) ** 2) : 0,
  };
}

/** A cor da bolha do arco: a da categoria, ou, se o ícone branco não a lê (menos de 3:1), a mesma
 *  cor escurecida pela função dos cartões de destaque (4,5:1). As cores de categoria não mudam
 *  com o tema, por isso o resultado vale para os 12. Função pura. */
export function fundoDaBolha(cor: string): string {
  return razaoContraste(cor, ICONE_SOBRE_ESCURO) >= CONTRASTE_ICONE_BOLHA
    ? cor
    : degradeDoAcento(cor)[0];
}

/** A bolha redonda do ícone. No arco leva a sombra colorida da própria cor e o fio claro por
 *  dentro (volume); na coluna é lisa. Decorativa: o botão já tem nome. */
function Bolha({
  item,
  diametro,
  tamanhoIcone,
  fundo,
  corIcone,
  volume,
}: {
  item: ItemLeque;
  diametro: number;
  tamanhoIcone: number;
  fundo: string;
  corIcone: string;
  volume: boolean;
}) {
  return (
    <View
      testID={`bolha-${item.id}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        estilos.bolha,
        { width: diametro, height: diametro, borderRadius: diametro / 2, backgroundColor: fundo },
        volume
          ? {
              borderWidth: 1,
              borderColor: comOpacidade(ICONE_SOBRE_ESCURO, OPACIDADE_FIO),
              // Como a do «+» da barra, mas maior: a bolha pousa a mais altura.
              shadowColor: fundo,
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: opacidadeSombraCor,
              shadowRadius: 12,
              elevation: 6,
            }
          : null,
      ]}
    >
      <item.Icone size={tamanhoIcone} color={corIcone} />
    </View>
  );
}

/** Por baixo da bolha, o nome numa cápsula de vidro opaco: lê-se em qualquer tema. */
function ConteudoArco({ item }: { item: ItemLeque }) {
  const tema = useTema();
  return (
    <>
      <Bolha
        item={item}
        diametro={DIAMETRO_BOLHA_ARCO}
        tamanhoIcone={ICONE_BOLHA_ARCO}
        fundo={fundoDaBolha(item.cor ?? tema.destaque)}
        corIcone={ICONE_SOBRE_ESCURO}
        volume
      />
      <View
        style={[
          estilos.rotuloArco,
          { backgroundColor: tema.vidroSolido, borderColor: tema.vidroContorno },
          tema.sombraCartao,
        ]}
      >
        <Texto
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.8}
          maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
          style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
        >
          {item.rotulo}
        </Texto>
      </View>
    </>
  );
}

/** O nome à esquerda, o visto da página aberta e a bolha do ícone junto ao «Mais». A cápsula toda
 *  (vidro, ou a cor de destaque se for a página aberta) é o botão. */
function ConteudoColuna({ item }: { item: ItemLeque }) {
  const tema = useTema();
  const paginaAberta = item.selecionado === true;
  const corTexto = paginaAberta ? tema.sobreDestaque : tema.texto;
  return (
    <>
      <Texto
        numberOfLines={1}
        maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
        // Cresce até ao fim da cápsula, mas conta pela largura do texto (com `flex: 1` o texto colapsava).
        style={{
          flexGrow: 1,
          flexShrink: 1,
          color: corTexto,
          fontSize: letra.corpo,
          fontWeight: peso.medio,
        }}
      >
        {item.rotulo}
      </Texto>
      {paginaAberta ? (
        <View
          testID={`visto-${item.id}`}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Check size={icones.medio} color={corTexto} />
        </View>
      ) : null}
      <Bolha
        item={item}
        diametro={DIAMETRO_BOLHA_COLUNA}
        tamanhoIcone={icones.grande}
        fundo={
          paginaAberta ? tema.sobreDestaque : comOpacidade(tema.destaque, OPACIDADE_BOLHA_COLUNA)
        }
        corIcone={paginaAberta ? tema.destaque : tema.destaqueTexto}
        volume={false}
      />
    </>
  );
}

interface PropsBotao {
  item: ItemLeque;
  indice: number;
  total: number;
  aberto: boolean;
  forma: FormaLeque;
  reduzir: boolean;
}

function BotaoDoLeque({ item, indice, total, aberto, forma, reduzir }: PropsBotao) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const progresso = useSharedValue(0);
  const arco = forma === "arco";
  const { x, y } = arco ? posicaoNoArco(indice, total) : { x: 0, y: 0 };
  // Entra pela ordem em que se lê: no arco da esquerda para a direita, na coluna de baixo para cima
  // (do «Mais» para fora). Ao fechar recolhem ao contrário.
  const ordem = arco ? indice : total - 1 - indice;

  useEffect(() => {
    const destino = aberto ? 1 : 0;
    const passo = aberto ? ordem : total - 1 - ordem;
    progresso.set(
      reduzir
        ? withTiming(destino, { duration: duracao.rapido })
        : withDelay(passo * duracao.escalonarMenu, withSpring(destino, mola.padrao)),
    );
  }, [aberto, ordem, total, reduzir, progresso]);

  const animado = useAnimatedStyle(() => {
    const p = progresso.get();
    return {
      opacity: p,
      transform: reduzir
        ? []
        : [
            { translateX: x * p },
            { translateY: (1 - p) * (DESCIDA + y) },
            { scale: ESCALA_INICIAL + (1 - ESCALA_INICIAL) * p },
          ],
    };
  }, [x, y, reduzir]);

  const paginaAberta = item.selecionado === true;
  return (
    // Os recipientes deixam passar o toque (`box-none`): só os botões e o véu o apanham.
    <Animated.View
      pointerEvents="box-none"
      style={[arco ? { position: "absolute", left: 0, right: 0, bottom: y } : null, animado]}
    >
      <View pointerEvents="box-none" style={arco ? estilos.centrar : null}>
        <Toque
          resposta="encolher"
          accessibilityRole="button"
          accessibilityLabel={adaptar(item.rotulo)}
          accessibilityHint={item.dica ? adaptar(item.dica) : undefined}
          accessibilityState={
            item.selecionado === undefined ? undefined : { selected: item.selecionado }
          }
          onPress={item.aoEscolher}
          style={[
            estilos.botao,
            arco
              ? estilos.botaoArco
              : [
                  estilos.botaoColuna,
                  {
                    backgroundColor: paginaAberta ? tema.destaque : tema.vidroSolido,
                    borderColor: paginaAberta ? tema.destaque : tema.vidroContorno,
                    ...tema.sombraCartao,
                  },
                ],
          ]}
        >
          {arco ? <ConteudoArco item={item} /> : <ConteudoColuna item={item} />}
        </Toque>
      </View>
    </Animated.View>
  );
}

/** `topoDaBarra`: distância do fundo do ecrã ao topo da barra de abas; o leque nasce logo acima.
 *  `margemLateral`: a margem da barra, por onde a `coluna` se alinha (à direita, sobre o «Mais»).
 *  Fica montado o tempo de os botões recolherem e depois sai da árvore. */
export default function MenuEmLeque({
  aberto,
  aoFechar,
  itens,
  forma,
  topoDaBarra,
  margemLateral,
}: {
  aberto: boolean;
  aoFechar: () => void;
  itens: ItemLeque[];
  forma: FormaLeque;
  topoDaBarra: number;
  margemLateral: number;
}) {
  const tema = useTema();
  const modo = useModoTema();
  // Só o iOS, e só sem «Reduzir transparência», desfoca o que está por baixo; no resto fica o véu liso.
  const desfocar = useVidroAtivo();
  const reduzir = useReduzirMovimento();
  const veu = useSharedValue(0);
  const [montado, setMontado] = useState(aberto);
  // Abre a meio de uma saída ou a frio: monta já, no mesmo desenho.
  if (aberto && !montado) setMontado(true);
  const saida = reduzir
    ? duracao.rapido
    : duracao.mola + (itens.length - 1) * duracao.escalonarMenu;

  useEffect(() => {
    veu.set(withTiming(aberto ? 1 : 0, { duration: reduzir ? duracao.rapido : duracao.saida }));
  }, [aberto, reduzir, veu]);

  useEffect(() => {
    if (aberto || !montado) return;
    const t = setTimeout(() => setMontado(false), saida);
    return () => clearTimeout(t);
  }, [aberto, montado, saida]);

  const estiloVeu = useAnimatedStyle(() => ({ opacity: veu.get() }));

  if (!montado) return null;
  const base = topoDaBarra + espaco.medio;
  return (
    <View
      testID={`leque-${forma}`}
      pointerEvents={aberto ? "box-none" : "none"}
      // O leitor de ecrã só vê o leque aberto, e o resto fica de fora (a barra, a página). Só o iOS
      // tem `accessibilityViewIsModal` e o gesto de escapar (dois dedos em Z); no Android o véu e o
      // botão «Fechar menu» chegam.
      accessibilityViewIsModal={aberto}
      onAccessibilityEscape={aoFechar}
      accessibilityElementsHidden={!aberto}
      importantForAccessibility={aberto ? "auto" : "no-hide-descendants"}
      style={StyleSheet.absoluteFill}
    >
      {/* A opacidade vai no próprio desfoque, não num pai: um pai com opacidade menor que 1 apaga o
          desfoque do iOS durante o fade. */}
      {desfocar ? (
        <VeuDesfocado
          testID="veu-desfocado"
          pointerEvents="none"
          intensity={INTENSIDADE_VEU}
          tint={modo}
          style={[StyleSheet.absoluteFill, estiloVeu]}
        />
      ) : null}
      <Animated.View
        testID="veu-cor"
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: tema.veu }, estiloVeu]}
      />
      {/* O véu: um toque em qualquer sítio fora dos botões fecha. Para o leitor é um botão. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={adaptarAoIdioma("Fechar menu")}
        onPress={aoFechar}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="box-none"
        style={
          forma === "arco"
            ? { position: "absolute", left: 0, right: 0, bottom: base }
            : [estilos.coluna, { right: margemLateral, bottom: base }]
        }
      >
        {itens.map((item, i) => (
          <BotaoDoLeque
            key={item.id}
            item={item}
            indice={i}
            total={itens.length}
            aberto={aberto}
            forma={forma}
            reduzir={reduzir}
          />
        ))}
      </View>
    </View>
  );
}

const estilos = {
  centrar: { alignItems: "center" },
  coluna: { position: "absolute", alignItems: "flex-end", gap: espaco.medio },
  botao: { minHeight: alvo, alignItems: "center" },
  // Sem cartão: a bolha e a cápsula do nome, juntas, são a área de toque.
  botaoArco: { flexDirection: "column", gap: espaco.rotulo },
  botaoColuna: {
    minWidth: LARGURA_COLUNA,
    // A bolha de 44 com 4 de folga em cima e em baixo.
    minHeight: DIAMETRO_BOLHA_COLUNA + 2 * espaco.pequeno,
    flexDirection: "row",
    gap: espaco.bloco,
    paddingVertical: espaco.pequeno,
    paddingLeft: espaco.margem,
    paddingRight: espaco.pequeno,
    borderRadius: raio.capsula,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bolha: { alignItems: "center", justifyContent: "center" },
  rotuloArco: {
    // O nome nunca passa do passo entre botões: assim não toca na bolha do vizinho.
    maxWidth: LARGURA_ARCO + espaco.medio,
    paddingHorizontal: espaco.bloco,
    paddingVertical: espaco.pequeno,
    borderRadius: raio.capsula,
    borderWidth: StyleSheet.hairlineWidth,
  },
} as const;
