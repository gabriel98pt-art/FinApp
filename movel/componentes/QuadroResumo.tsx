import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  type SharedValue,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { partirValor } from "@partilhado/utils/dinheiro/partirValor";
import { chaveEmDestaque } from "@partilhado/utils/planeamento/kpis";
import { alvo, duracao, espaco, letra, mola, raio, useTema, peso } from "../tema";
import { comOpacidade, estiloVidro, numeros, useReduzirMovimento } from "./base";
import { EsqueletoBloco, EsqueletoRegiao } from "./Esqueleto";
import KpiCard, { corDoTom, VALOR_DISCRETO, type PropsKpi } from "./KpiCard";
import { ESCALA_MAXIMA_NUMERO } from "./useLetraGrande";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { interpolarValorTexto } from "./valorVivo";

/** Duração da contagem de «números vivos» quando o valor-herói muda (350–500 ms). */
const DURACAO_VALOR_VIVO_MS = 400;
const agoraMs = () => Date.now();

// O número grande a `letra.pagina` (34, o Large Title da Apple, como Wallet e Bolsa), um tamanho só:
// cabe no iPhone SE até «−€ 12.345,67» com o teto de letra grande. Símbolo e centavos a
// `letra.cabecalho` (19, proporção ~0,55).

/** A moldura do quadro de resumo (porte de `src/components/QuadroResumo.tsx`): um cartão de
 *  vidro com o rótulo e, por baixo, o que vier (`ValorGrande`, `NotaDoQuadro`...). Com `destaque`
 *  é o cartão terracota sólido, com texto branco, em vez do vidro. `acao` fica à direita do rótulo. */
export default function QuadroResumo({
  rotulo,
  destaque = false,
  acao,
  children,
}: {
  rotulo: string;
  destaque?: boolean;
  acao?: ReactNode;
  children: ReactNode;
}) {
  const tema = useTema();
  const idGradiente = useId();
  // O SVG precisa de tamanho em números: com 100% o iOS desenha-o só numa parte do cartão.
  const [medida, setMedida] = useState({ largura: 0, altura: 0 });
  return (
    <View
      accessibilityLabel={rotulo}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setMedida((m) =>
          m.largura === width && m.altura === height ? m : { largura: width, altura: height },
        );
      }}
      style={[
        destaque
          ? {
              borderRadius: raio.destaque,
              overflow: "hidden",
              backgroundColor: tema.degrade[1],
              ...tema.sombraDestaque,
            }
          : estiloVidro(tema),
        { padding: espaco.margem },
      ]}
    >
      {destaque && medida.largura > 0 && (
        // `--destaque-grad`: 150 graus de `degrade[0]` para `degrade[1]`.
        <Svg
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          width={medida.largura}
          height={medida.altura}
        >
          <Defs>
            <LinearGradient id={idGradiente} x1="0.25" y1="0" x2="0.75" y2="1">
              <Stop offset="0" stopColor={tema.degrade[0]} />
              <Stop offset="1" stopColor={tema.degrade[1]} />
            </LinearGradient>
          </Defs>
          <Rect width={medida.largura} height={medida.altura} fill={`url(#${idGradiente})`} />
        </Svg>
      )}
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          columnGap: espaco.medio,
        }}
      >
        <Texto
          accessibilityRole="header"
          style={{
            color: destaque ? comOpacidade(tema.sobreDegrade, 0.85) : tema.textoSuave,
            fontSize: letra.rotulo,
            fontWeight: peso.medio,
            letterSpacing: 0.2,
          }}
        >
          {rotulo}
        </Texto>
        {acao}
      </View>
      {children}
    </View>
  );
}

/** O número grande: sinal, símbolo e centavos pequenos, a parte inteira grande. `cor` é a cor do
 *  valor; sem ela, a do texto. `sobreDestaque` pinta tudo de branco (dentro do cartão terracota). */
export function ValorGrande({
  texto,
  cor,
  discreto = false,
  sobreDestaque = false,
}: {
  texto: string;
  cor?: string;
  discreto?: boolean;
  sobreDestaque?: boolean;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const corFinal = sobreDestaque ? tema.sobreDegrade : (cor ?? tema.texto);

  // Números vivos: ao mudar de valor (trocar de mês, registar ou pagar), conta suavemente em
  // ~400 ms sem saltar; com movimento reduzido troca por um fade curto. No primeiro desenho mostra
  // logo o valor final sem piscar.
  const anteriorRef = useRef(texto);
  const [exibido, setExibido] = useState(texto);
  const opacidade = useSharedValue(1);

  useEffect(() => {
    const de = anteriorRef.current;
    if (de === texto) return undefined;
    anteriorRef.current = texto;

    if (discreto || reduzir || typeof requestAnimationFrame !== "function") {
      if (reduzir) {
        opacidade.set(0.45);
        opacidade.set(withTiming(1, { duration: duracao.rapido }));
      }
      return undefined;
    }

    let quadro = 0;
    const inicio = agoraMs();
    const passo = () => {
      const t = Math.min(1, (agoraMs() - inicio) / DURACAO_VALOR_VIVO_MS);
      setExibido(interpolarValorTexto(de, texto, t));
      if (t < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [texto, discreto, reduzir, opacidade]);

  const estiloOpacidade = useAnimatedStyle(() => ({ opacity: opacidade.get() }));
  const textoAtivo = discreto || reduzir ? texto : exibido;
  const p = partirValor(textoAtivo);

  if (discreto) {
    return (
      <Texto
        maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
        accessible
        accessibilityRole="image"
        accessibilityLabel={adaptarAoIdioma("Valor oculto")}
        style={{
          marginTop: espaco.pequeno,
          color: corFinal,
          fontSize: letra.pagina,
          fontWeight: peso.medio,
        }}
      >
        {VALOR_DISCRETO}
      </Texto>
    );
  }
  return (
    <Animated.View
      accessible
      accessibilityRole="image"
      accessibilityLabel={texto}
      style={[
        { flexDirection: "row", alignItems: "baseline", marginTop: espaco.pequeno },
        estiloOpacidade,
      ]}
    >
      {p ? (
        <>
          {p.prefixo !== "" && (
            <Texto
              literal
              maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
              style={{
                color: corFinal,
                fontSize: letra.cabecalho,
                fontWeight: peso.medio,
                marginRight: espaco.fino,
                ...numeros,
              }}
            >
              {p.prefixo}
            </Texto>
          )}
          <Texto
            literal
            maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
            style={{
              color: corFinal,
              fontSize: letra.pagina,
              fontWeight: peso.forte,
              letterSpacing: -0.04 * letra.pagina,
              ...numeros,
            }}
          >
            {p.inteiro}
          </Texto>
          {p.centavos !== "" && (
            <Texto
              literal
              maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
              style={{
                color: corFinal,
                opacity: 0.72,
                fontSize: letra.cabecalho,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {p.centavos}
            </Texto>
          )}
          {p.sufixo !== "" && (
            <Texto
              literal
              style={{ color: corFinal, fontSize: letra.cabecalho, fontWeight: peso.medio }}
            >
              {p.sufixo}
            </Texto>
          )}
        </>
      ) : (
        // O valor que não é número (o nome de uma categoria): mais pequeno e com reticências.
        <Texto
          literal
          maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
          numberOfLines={1}
          style={{
            flexShrink: 1,
            color: corFinal,
            fontSize: letra.destaque,
            fontWeight: peso.medio,
          }}
        >
          {textoAtivo}
        </Texto>
      )}
    </Animated.View>
  );
}

/** Linha pequena e apagada por baixo do número grande. */
export function NotaDoQuadro({
  children,
  sobreDestaque = false,
}: {
  children: ReactNode;
  sobreDestaque?: boolean;
}) {
  const tema = useTema();
  return (
    <Texto
      literal
      style={{
        marginTop: espaco.pequeno,
        color: sobreDestaque ? tema.sobreDegrade : tema.textoSuave,
        fontSize: letra.rotulo,
      }}
    >
      {children}
    </Texto>
  );
}

/** O quadro de resumo de uma página (porte de `Kpis` em `src/components/Pagina.tsx`): UM cartão
 *  com o KPI em destaque em número grande e os outros em linhas por baixo, separadas por um fio.
 *  Qual vai em destaque é escolha da pessoa por `pagina` (`chaveEmDestaque`); sem ela, o 1.º. O
 *  modo discreto vem da configuração. */
export function Kpis({
  kpis,
  pagina,
  carregando = false,
  recolher = false,
}: {
  kpis: PropsKpi[];
  /** O cartão gira ao toque e os outros KPIs ficam no verso (mais ecrã para a lista); por omissão à vista. */
  recolher?: boolean;
  pagina?: string;
  /** Os dados ainda não chegaram: formas no lugar dos números (um zero lê-se «não gastei nada»). */
  carregando?: boolean;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  if (kpis.length === 0) return null;
  const chaveDe = (k: PropsKpi) => k.chave ?? k.rotulo;
  const destaqueChave = chaveEmDestaque(pagina, kpis.map(chaveDe), cfg);
  const destaque = kpis.find((k) => chaveDe(k) === destaqueChave) ?? kpis[0];
  const outros = kpis.filter((k) => k !== destaque);
  if (carregando) {
    return (
      <QuadroResumo rotulo={destaque.rotulo}>
        <EsqueletoRegiao rotulo={destaque.rotulo}>
          <View style={{ marginTop: espaco.pequeno }}>
            <EsqueletoBloco largura="55%" altura={letra.pagina} />
          </View>
          {outros.length > 0 && (
            <View style={{ marginTop: espaco.margem }}>
              {outros.map((k) => (
                <View
                  key={chaveDe(k)}
                  style={{
                    minHeight: alvo,
                    justifyContent: "center",
                    paddingVertical: espaco.medio,
                  }}
                >
                  <EsqueletoBloco altura={16} />
                </View>
              ))}
            </View>
          )}
        </EsqueletoRegiao>
      </QuadroResumo>
    );
  }
  // Um KPI que não é dinheiro (`semEuros`) mostra-se mesmo no modo discreto.
  const discretoGeral = cfg.modoDiscreto;
  const discreto = discretoGeral && !destaque.semEuros;
  const grande = (
    <ValorGrande
      texto={destaque.valor}
      cor={corDoTom(tema, destaque.tom ?? "neutro")}
      discreto={discreto}
    />
  );

  const frente = (
    <>
      {destaque.aoClicar ? (
        <Toque
          resposta="encolher"
          accessibilityRole="button"
          accessibilityLabel={`${destaque.rotulo}: ${discreto ? "valor oculto" : destaque.valor}`}
          onPress={destaque.aoClicar}
        >
          {grande}
        </Toque>
      ) : (
        grande
      )}
      {destaque.sub ? (
        <NotaDoQuadro>{discreto ? VALOR_DISCRETO : destaque.sub}</NotaDoQuadro>
      ) : null}
    </>
  );
  const linhas = (
    <View style={{ marginTop: espaco.margem }}>
      {outros.map((k) => (
        <KpiCard key={chaveDe(k)} {...k} discreto={discretoGeral} />
      ))}
    </View>
  );

  if (recolher && outros.length > 0) {
    return (
      <QuadroQueGira
        rotulo={destaque.rotulo}
        valor={discreto ? "valor oculto" : destaque.valor}
        frente={frente}
        verso={outros.map((k) => (
          <KpiCard key={chaveDe(k)} {...k} discreto={discretoGeral} />
        ))}
      />
    );
  }
  return (
    <QuadroResumo rotulo={destaque.rotulo}>
      {frente}
      {outros.length > 0 && linhas}
    </QuadroResumo>
  );
}

const PERSPECTIVA = 1000;

/** O cartão de resumo que gira no eixo horizontal: a frente é o resumo, o verso os números de
 *  detalhe, um por linha. O cartão inteiro é um só toque. A altura é sempre a da face à vista: cada face tem a
 *  sua altura natural (sem `bottom`, medida limpa) e o contentor anima entre as duas com a mesma
 *  mola do giro. A face escondida fica calada para o leitor de ecrã. Com movimento reduzido, em
 *  vez de girar as faces trocam por desvanecimento (150 ms). */
function QuadroQueGira({
  rotulo,
  valor,
  frente,
  verso,
}: {
  rotulo: string;
  valor: string;
  frente: ReactNode;
  verso: ReactNode[];
}) {
  const reduzir = useReduzirMovimento();
  const [virado, setVirado] = useState(false);
  const v = useSharedValue(0);
  const alturaFrente = useSharedValue(0);
  const alturaVerso = useSharedValue(0);
  const medir =
    (face: SharedValue<number>) => (e: { nativeEvent: { layout: { height: number } } }) => {
      face.set(e.nativeEvent.layout.height);
    };
  const alternar = () => {
    const destino = virado ? 0 : 1;
    setVirado(!virado);
    v.set(
      reduzir
        ? withTiming(destino, { duration: duracao.rapido })
        : withSpring(destino, mola.padrao),
    );
  };
  // Antes de medir as duas faces a altura fica livre (sem `height`), nunca a zero.
  const estiloAltura = useAnimatedStyle(() =>
    alturaFrente.get() > 0 && alturaVerso.get() > 0
      ? { height: alturaFrente.get() + (alturaVerso.get() - alturaFrente.get()) * v.get() }
      : {},
  );
  const estiloFrente = useAnimatedStyle(() =>
    reduzir
      ? { opacity: 1 - v.value }
      : { transform: [{ perspective: PERSPECTIVA }, { rotateX: `${v.value * 180}deg` }] },
  );
  const estiloVerso = useAnimatedStyle(() =>
    reduzir
      ? { opacity: v.value }
      : { transform: [{ perspective: PERSPECTIVA }, { rotateX: `${180 + v.value * 180}deg` }] },
  );
  const face = {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backfaceVisibility: "hidden",
  } as const;
  const escondida = {
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  } as const;
  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={virado ? "Voltar ao resumo" : "Ver detalhes"}
      accessibilityValue={{ text: `${rotulo}: ${valor}` }}
      accessibilityState={{ expanded: virado }}
      onPress={alternar}
    >
      <Animated.View style={estiloAltura}>
        <Animated.View
          onLayout={medir(alturaFrente)}
          style={[face, estiloFrente]}
          {...(virado ? escondida : {})}
        >
          <QuadroResumo rotulo={rotulo}>{frente}</QuadroResumo>
        </Animated.View>
        <Animated.View
          onLayout={medir(alturaVerso)}
          style={[face, estiloVerso]}
          {...(virado ? {} : escondida)}
        >
          <QuadroResumo rotulo={rotulo}>
            {/* Uma coluna, largura toda: nenhuma palavra parte. A margem negativa tira o
                espaço do fim da última linha para o cartão acabar logo a seguir. */}
            <View style={{ marginTop: espaco.pequeno, marginBottom: -espaco.medio }}>{verso}</View>
          </QuadroResumo>
        </Animated.View>
      </Animated.View>
    </Toque>
  );
}
