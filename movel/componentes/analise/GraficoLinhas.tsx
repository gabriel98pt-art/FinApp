import { useEffect, useId, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";
import type { PontoMes } from "@partilhado/utils/analise/analise";
import { caminhoSuave, pontosDaSerie, tetoDaEscala } from "@partilhado/utils/analise/graficos";
import {
  ALTURA_LINHAS,
  LARGURA_LINHAS,
  fechoDaArea,
  resumoDoGraficoDeLinhas,
  rotulosDoEixo,
  type Formatar,
} from "@partilhado/utils/analise/textosAnalise";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { duracao, espaco, letra, peso, raio, useTema } from "../../tema";
import { numeros, useReduzirMovimento } from "../base";
import { ESCALA_MAXIMA_NUMERO } from "../useLetraGrande";
import Texto from "../Texto";
import { vibrarSelecao } from "../vibrar";
import { adaptarAoIdioma } from "../../idioma/idioma";

const RectAnimado = Animated.createAnimatedComponent(Rect);

const LARGURA_ROTULO = 36;
/** Folga do quadro em volta do desenho, em unidades do quadro: o marcador do último mês (raio 5 mais
 *  o contorno) fica a meio da borda direita e o Svg nativo corta o que sai do seu retângulo (a web
 *  usa `overflow: visible`). Compensa-se com margens negativas, por isso o espaço ocupado e a
 *  posição dos rótulos não mudam. */
const MARGEM_QUADRO = 8;
const LARGURA_TOTAL_QUADRO = LARGURA_LINHAS + 2 * MARGEM_QUADRO;
const ALTURA_TOTAL_QUADRO = ALTURA_LINHAS + 2 * MARGEM_QUADRO;

/** Receitas e despesas mês a mês (porte de `GraficoLinhas`): duas linhas com área, eixos mínimos
 *  (três linhas de grelha e o nome dos meses). Pede 2 meses ou mais. O desenho usa o mesmo quadro
 *  326 × 110 da web e escala por igual à largura do cartão (sem esticar nem ovalar). Os valores vão
 *  no resumo em texto (`formatar`: como o leitor de ecrã deve dizer cada valor) e nos números dos
 *  cartões ao lado. Receitas a verde, despesas na cor de destaque (o `--blu` da web é a terracota). */
export default function GraficoLinhas({
  meses,
  formatar,
  formatarVisivel = formatar,
}: {
  meses: PontoMes[];
  formatar: Formatar;
  formatarVisivel?: Formatar;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const id = useId().replace(/:/g, "");
  // Antes da primeira medida usa-se a largura do quadro; `onLayout` acerta-a logo a seguir.
  const [largura, setLargura] = useState(LARGURA_LINHAS);
  const [ativo, setAtivo] = useState<number | null>(null);
  const ultimoIndice = useRef<number | null>(null);
  const escala = largura / LARGURA_LINHAS;
  const altura = ALTURA_LINHAS * escala;
  const folga = MARGEM_QUADRO * escala;

  // Desenho progressivo da esquerda para a direita ao abrir ou mudar os meses exibidos.
  const chaveMeses = meses.map((m) => m.mes).join(",");
  const progresso = useSharedValue(reduzir ? 1 : 0);
  useEffect(() => {
    progresso.set(reduzir ? 1 : 0);
    if (!reduzir) {
      progresso.set(
        withTiming(1, {
          duration: duracao.entradaGrande,
          easing: Easing.out(Easing.cubic),
        }),
      );
    }
  }, [chaveMeses, reduzir, progresso]);
  const propsClip = useAnimatedProps(() => ({
    width: LARGURA_TOTAL_QUADRO * progresso.value,
  }));

  const receitas = meses.map((m) => m.receitas);
  const despesas = meses.map((m) => m.despesas);
  const teto = tetoDaEscala(receitas, despesas);
  const pR = pontosDaSerie(receitas, teto, LARGURA_LINHAS, ALTURA_LINHAS);
  const pD = pontosDaSerie(despesas, teto, LARGURA_LINHAS, ALTURA_LINHAS);
  const linhaR = caminhoSuave(pR);
  const linhaD = caminhoSuave(pD);

  const series = [
    { cor: tema.verde, grad: `${id}r`, pontos: pR, linha: linhaR },
    { cor: tema.acentoGrafico, grad: `${id}d`, pontos: pD, linha: linhaD },
  ];

  const indiceMarcado = ativo !== null && ativo < meses.length ? ativo : meses.length - 1;
  const mesAtivo = ativo !== null && ativo < meses.length ? meses[ativo] : null;
  const xGuia = pR[indiceMarcado]?.x ?? LARGURA_LINHAS;

  function selecionarPorX(locationX: number) {
    if (meses.length < 2 || largura <= 0) return;
    const proporcao = Math.max(0, Math.min(1, locationX / largura));
    const idx = Math.round(proporcao * (meses.length - 1));
    if (ultimoIndice.current !== idx) {
      ultimoIndice.current = idx;
      vibrarSelecao();
    }
    setAtivo(idx);
  }

  function limparSelecao() {
    ultimoIndice.current = null;
    setAtivo(null);
  }

  return (
    <View>
      <View style={{ minHeight: 22, justifyContent: "center", marginTop: espaco.medio }}>
        {mesAtivo ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.bloco }}>
            <Texto
              literal
              numberOfLines={1}
              style={{
                fontSize: letra.rotulo,
                fontWeight: peso.medio,
                color: tema.texto,
                textTransform: "capitalize",
              }}
            >
              {rotuloMes(mesAtivo.mes)}
            </Texto>
            <Texto
              literal
              numberOfLines={1}
              style={{
                fontSize: letra.rotulo,
                fontWeight: peso.medio,
                color: tema.verde,
                ...numeros,
              }}
            >
              {formatarVisivel(mesAtivo.receitas)}
            </Texto>
            <Texto
              literal
              numberOfLines={1}
              style={{
                fontSize: letra.rotulo,
                fontWeight: peso.medio,
                color: tema.acentoGrafico,
                ...numeros,
              }}
            >
              {formatarVisivel(mesAtivo.despesas)}
            </Texto>
          </View>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.bloco }}>
            {[
              ["Receitas", tema.verde],
              ["Despesas", tema.acentoGrafico],
            ].map(([nome, cor]) => (
              <View
                key={nome}
                style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}
              >
                <View
                  accessibilityElementsHidden
                  style={{ width: 12, height: 3, borderRadius: raio.interno, backgroundColor: cor }}
                />
                <Texto style={{ fontSize: letra.rotulo, color: tema.textoSuave }}>{nome}</Texto>
              </View>
            ))}
          </View>
        )}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={adaptarAoIdioma(resumoDoGraficoDeLinhas(meses, formatar))}
        onLayout={(e) => {
          const w = Math.round(e.nativeEvent.layout.width);
          if (w > 0) setLargura((atual) => (atual === w ? atual : w));
        }}
        onStartShouldSetResponder={() => meses.length >= 2}
        onMoveShouldSetResponder={() => meses.length >= 2}
        onResponderGrant={(e) => selecionarPorX(e.nativeEvent.locationX)}
        onResponderMove={(e) => selecionarPorX(e.nativeEvent.locationX)}
        onResponderRelease={limparSelecao}
        onResponderTerminate={limparSelecao}
        style={{ marginTop: espaco.bloco }}
      >
        <Svg
          width={largura + 2 * folga}
          height={altura + 2 * folga}
          viewBox={`${-MARGEM_QUADRO} ${-MARGEM_QUADRO} ${LARGURA_LINHAS + 2 * MARGEM_QUADRO} ${ALTURA_LINHAS + 2 * MARGEM_QUADRO}`}
          style={{ margin: -folga }}
        >
          <Defs>
            {series.map(({ cor, grad }) => (
              <LinearGradient key={grad} id={grad} x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={cor} stopOpacity={0.22} />
                <Stop offset="1" stopColor={cor} stopOpacity={0} />
              </LinearGradient>
            ))}
            <ClipPath id={`${id}clip`}>
              <RectAnimado
                animatedProps={propsClip}
                x={-MARGEM_QUADRO}
                y={-MARGEM_QUADRO}
                height={ALTURA_TOTAL_QUADRO}
              />
            </ClipPath>
          </Defs>
          {[0.2, 0.55, 0.9].map((f) => (
            <Line
              key={f}
              x1={0}
              x2={LARGURA_LINHAS}
              y1={ALTURA_LINHAS * f}
              y2={ALTURA_LINHAS * f}
              stroke={tema.separador}
              strokeWidth={1}
            />
          ))}
          {mesAtivo !== null && (
            <Line
              x1={xGuia}
              x2={xGuia}
              y1={0}
              y2={ALTURA_LINHAS}
              stroke={tema.textoSuave}
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          )}
          <G clipPath={`url(#${id}clip)`}>
            {series.map(({ grad, pontos, linha }) => (
              <Path
                key={`a${grad}`}
                d={`${linha} ${fechoDaArea(pontos, ALTURA_LINHAS)}`}
                fill={`url(#${grad})`}
              />
            ))}
            {series.map(({ cor, grad, linha }) => (
              <Path
                key={`l${grad}`}
                d={linha}
                fill="none"
                stroke={cor}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
            ))}
          </G>
          {series.map(({ cor, grad, pontos }) => {
            const ponto = pontos[indiceMarcado];
            return (
              <Circle
                key={`m${grad}`}
                cx={ponto.x}
                cy={ponto.y}
                r={mesAtivo !== null ? 6 : 5}
                fill={cor}
                stroke={tema.superficie}
                strokeWidth={2}
              />
            );
          })}
        </Svg>
        <View style={{ height: 16, marginTop: espaco.rotulo }}>
          {rotulosDoEixo(meses).map((r) => (
            <Texto
              literal
              key={r.mes}
              numberOfLines={1}
              // Rótulo de eixo, de largura fixa debaixo do gráfico: com letra enorme cortava-se
              // («j...»). O valor lê-se pelo leitor de ecrã, por isso o teto é o dos números.
              maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
              style={{
                position: "absolute",
                top: 0,
                width: LARGURA_ROTULO,
                // O primeiro encosta à esquerda, o último à direita e os do meio ficam centrados.
                ...(r.posicao === 0
                  ? { left: 0, textAlign: "left" }
                  : r.posicao === 1
                    ? { right: 0, textAlign: "right" }
                    : { left: r.posicao * largura - LARGURA_ROTULO / 2, textAlign: "center" }),
                fontSize: letra.micro,
                color: tema.textoSuave,
              }}
            >
              {r.rotulo}
            </Texto>
          ))}
        </View>
      </View>
    </View>
  );
}
