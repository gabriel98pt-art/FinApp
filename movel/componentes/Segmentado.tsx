import { useEffect, useState } from "react";
import { ScrollView, View, type LayoutRectangle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { alvo, letra, mola, useTema, useModoTema, peso, espaco } from "../tema";
import { metricasPill, raioConcentrico } from "./proporcaoOptica";
import { useReduzirMovimento } from "./base";
import { useLetraGrande } from "./useLetraGrande";
import { vibrarSelecao } from "./vibrar";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

/** A aba desenha 30 de altura; o resto do alvo de 44 é folga de toque, para cima e para baixo. */
const ALTURA_ABA = 30;
const FOLGA_DO_ALVO = (alvo - ALTURA_ABA) / 2;
/** A fila tem 1 de contorno; o fundo absoluto parte de dentro dele, os `onLayout` das abas não. */
const CONTORNO_DA_FILA = 1;
const RECUO_DA_FILA = espaco.pequeno + CONTORNO_DA_FILA;
const ALTURA_FILA = ALTURA_ABA + 2 * RECUO_DA_FILA;
const RAIO_FILA = ALTURA_FILA / 2;
const RAIO_ABA = raioConcentrico(RAIO_FILA, RECUO_DA_FILA);

export interface OpcaoSegmentada<T extends string> {
  valor: T;
  rotulo: string;
}

/** Os dois desenhos de escolha entre poucas opções que a web usa:
 *  `abas` (`styles/segmentado.module.css`): pílula de vidro, a aba ativa em branco (creme no
 *  escuro), para trocar de secção (Correntes e Fixas, Orçamento, Metas e Calendário);
 *  `pilulas` (`styles/pilulas.module.css`): pílulas soltas, a ativa preenchida com a cor do
 *  texto, para escolhas curtas (o tipo de registo, a conta).
 *  O tamanho de letra 13 é a exceção aceite para pílulas e segmentados. Cada opção tem alvo de 44.
 *  `rolavel` (só nas abas): para mais opções do que cabem na largura (as 5 do Veículo, com
 *  «Abastecimentos»), a fila rola na horizontal e cada opção ocupa o que o texto pede, em vez de
 *  se dividirem a largura e cortarem o rótulo; como na web, onde a fila também rola. */
export default function Segmentado<T extends string>({
  opcoes,
  valor,
  aoMudar,
  rotulo,
  estilo = "abas",
  rolavel = false,
  alto = false,
}: {
  opcoes: readonly OpcaoSegmentada<T>[];
  valor: T;
  aoMudar: (v: T) => void;
  /** Nome acessível do grupo. */
  rotulo: string;
  estilo?: "abas" | "pilulas";
  rolavel?: boolean;
  /** Só nas pílulas: cada uma desenha os 44 do alvo (não 30 com folga de toque) e a fila abre mais
   *  espaço entre elas. Para formulários onde as pílulas são o gesto principal. */
  alto?: boolean;
}) {
  const tema = useTema();
  const claro = useModoTema() === "light";
  const abas = estilo === "abas";
  const cheia = alto && !abas;
  // Letra muito grande: as opções não cabem lado a lado com o texto inteiro; ficam em coluna e a
  // pílula cresce com o texto (nas pílulas, que já quebram de linha, só cresce).
  const letraGrande = useLetraGrande();
  const reduzir = useReduzirMovimento();
  // Só as abas têm o fundo que desliza (a mesma mola da pílula da barra de abas): mede-se cada
  // aba e um só fundo anda entre elas. Até medir a aba ativa pinta o seu próprio fundo.
  const [medidas, setMedidas] = useState<Record<string, LayoutRectangle>>({});
  const medida = medidas[valor];
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const l = useSharedValue(0);
  const h = useSharedValue(0);
  const primeira = useSharedValue(true);
  useEffect(() => {
    if (!medida) return;
    const destX = medida.x - CONTORNO_DA_FILA;
    const destY = medida.y - CONTORNO_DA_FILA;
    // A primeira medida pousa no sítio; só as seguintes deslizam.
    const instante = reduzir || primeira.get();
    x.set(instante ? destX : withSpring(destX, mola.padrao));
    y.set(instante ? destY : withSpring(destY, mola.padrao));
    l.set(instante ? medida.width : withSpring(medida.width, mola.padrao));
    h.set(instante ? medida.height : withSpring(medida.height, mola.padrao));
    primeira.set(false);
  }, [medida, reduzir, x, y, l, h, primeira]);
  const fundoDeslizante = useAnimatedStyle(() => ({
    width: l.value,
    height: h.value,
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));
  const deslizar = abas && medida !== undefined;

  const itens = opcoes.map((o) => {
    const ativa = o.valor === valor;
    const alturaItem = cheia ? alvo : ALTURA_ABA;
    const metricas = metricasPill(alturaItem, espaco.bloco);
    return (
      <Toque
        resposta="encolher"
        key={o.valor}
        onLayout={(e) => {
          const r = e.nativeEvent.layout;
          setMedidas((a) => {
            const antes = a[o.valor];
            return antes &&
              antes.x === r.x &&
              antes.y === r.y &&
              antes.width === r.width &&
              antes.height === r.height
              ? a
              : { ...a, [o.valor]: r };
          });
        }}
        accessibilityRole={abas ? "tab" : "radio"}
        accessibilityLabel={adaptarAoIdioma(o.rotulo)}
        accessibilityState={{ selected: ativa, checked: ativa }}
        onPress={() => {
          // Só vibra quando o valor muda: tocar no já escolhido não faz nada.
          if (!ativa) vibrarSelecao();
          aoMudar(o.valor);
        }}
        // O desenho tem 30 de altura; `hitSlop` completa os 44 de alvo.
        hitSlop={cheia ? undefined : { top: FOLGA_DO_ALVO, bottom: FOLGA_DO_ALVO }}
        style={{
          flex: abas && !rolavel && !letraGrande ? 1 : undefined,
          // Rolável: se couberem todas, crescem até encher a fila (sem sobra à direita).
          flexGrow: rolavel ? 1 : undefined,
          // Rolável: com letra grande a aba cresce com o texto em vez de o cortar.
          height: rolavel || letraGrande ? undefined : cheia ? alvo : ALTURA_ABA,
          minHeight: cheia ? alvo : ALTURA_ABA,
          paddingHorizontal: abas ? espaco.bloco : metricas.paddingTexto,
          borderRadius: abas ? RAIO_ABA : metricas.raio,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: ativa && !deslizar ? (abas ? tema.abaAtiva : tema.texto) : "transparent",
          borderWidth: !abas && !ativa ? 1 : 0,
          borderColor: tema.contorno,
          ...(abas && ativa && !deslizar && !claro ? tema.sombraCartao : {}),
        }}
      >
        <Texto
          numberOfLines={letraGrande ? undefined : 1}
          style={{
            fontSize: letra.rotulo,
            fontWeight: ativa ? peso.medio : peso.leve,
            color: ativa ? (abas ? tema.sobreAbaAtiva : tema.fundo) : tema.textoSuave,
          }}
        >
          {o.rotulo}
        </Texto>
      </Toque>
    );
  });

  if (!abas) {
    return (
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={adaptarAoIdioma(rotulo)}
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          gap: alto ? espaco.bloco : espaco.rotulo,
          alignItems: "center",
        }}
      >
        {itens}
      </View>
    );
  }
  const fila = (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={adaptarAoIdioma(rotulo)}
      style={{
        flexDirection: letraGrande && !rolavel ? "column" : "row",
        flexGrow: rolavel ? 1 : undefined,
        gap: espaco.pequeno,
        padding: espaco.pequeno,
        borderRadius: RAIO_FILA,
        backgroundColor: tema.vidro,
        borderWidth: 1,
        borderColor: tema.vidroContorno,
      }}
    >
      {deslizar && (
        <Animated.View
          testID="segmentado-fundo"
          pointerEvents="none"
          style={[
            {
              position: "absolute",
              borderRadius: RAIO_ABA,
              backgroundColor: tema.abaAtiva,
              // No claro a pílula é escura e dispensa sombra.
              ...(claro ? {} : tema.sombraCartao),
            },
            fundoDeslizante,
          ]}
        />
      )}
      {itens}
    </View>
  );
  return rolavel ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      // A fila rola até à borda do ecrã e a margem da página passa para dentro: no início e no fim
      // a última aba não fica colada à borda.
      style={{ flexGrow: 0, marginHorizontal: -espaco.margem }}
      // O `hitSlop` das abas fica fora dos limites da fila e a ScrollView corta o toque nesse sítio
      // (o alvo ficava em ~38): a folga passa para dentro da ScrollView. Também deixa a sombra
      // da aba ativa respirar.
      contentContainerStyle={{
        flexGrow: 1,
        paddingVertical: FOLGA_DO_ALVO,
        paddingHorizontal: espaco.margem,
      }}
    >
      {fila}
    </ScrollView>
  ) : (
    fila
  );
}
