import { useState } from "react";
import { View } from "react-native";
import Animated, { useAnimatedProps, type SharedValue } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Cents } from "@partilhado/types";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { altura, espaco, letra, peso, raio, useTema } from "../../tema";
import { numeros } from "../base";
import { useCrescer } from "../BarraCresce";
import CategoriaBolha from "../CategoriaBolha";
import { corComContraste } from "../IconeLinha";
import Texto from "../Texto";
import Toque from "../Toque";
import { useLetraGrande } from "../useLetraGrande";
import { useValorVivo } from "../useValorVivo";
import { vibrarSelecao } from "../vibrar";

const CirculoAnimado = Animated.createAnimatedComponent(Circle);

const TAMANHO = 148;
const CENTRO = TAMANHO / 2;
const RAIO = 54;
const TRACO = 18;
const CIRCUNFERENCIA = 2 * Math.PI * RAIO;
const OPACIDADE_ESMAECIDA = 0.28;

export interface FatiaDonut {
  categoria: string;
  valor: Cents;
  pct: number;
  quantidade: number;
}

function FatiaDonutArco({
  inicio,
  fracao,
  cor,
  esmaecida,
  progresso,
}: {
  inicio: number;
  fracao: number;
  cor: string;
  esmaecida: boolean;
  progresso: SharedValue<number>;
}) {
  const propsAnimados = useAnimatedProps(() => {
    const p = progresso.value;
    const len = fracao * CIRCUNFERENCIA * p;
    return {
      strokeDasharray: `${len} ${CIRCUNFERENCIA}`,
      strokeDashoffset: -inicio * CIRCUNFERENCIA * p,
    };
  });
  return (
    <CirculoAnimado
      animatedProps={propsAnimados}
      cx={CENTRO}
      cy={CENTRO}
      r={RAIO}
      fill="none"
      stroke={cor}
      strokeWidth={TRACO}
      opacity={esmaecida ? OPACIDADE_ESMAECIDA : 1}
      transform={`rotate(-90 ${CENTRO} ${CENTRO})`}
    />
  );
}

/** Donut de categorias com lista interativa abaixo: mostra cada categoria, valor e número de
 *  lançamentos; tocar numa linha destaca a fatia correspondente e mostra o detalhe ao centro. */
export default function DonutCategorias({
  fatias,
  total,
  formatar,
  formatarLido,
  discreto,
}: {
  fatias: ReadonlyArray<FatiaDonut>;
  total: Cents;
  formatar: (c: Cents) => string;
  formatarLido: (c: Cents) => string;
  discreto: boolean;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const progresso = useCrescer(1);

  const soma = fatias.reduce((s, f) => s + Math.max(0, f.valor), 0);
  const fatiaAtiva = selecionada ? (fatias.find((f) => f.categoria === selecionada) ?? null) : null;
  const valorCentralVivo = useValorVivo(formatar(fatiaAtiva ? fatiaAtiva.valor : total), discreto);

  if (fatias.length === 0) return null;

  const arcos = fatias.reduce<Array<FatiaDonut & { inicio: number; fracao: number; cor: string }>>(
    (acc, f) => {
      const fracao = soma > 0 ? Math.max(0, f.valor) / soma : 0;
      const prev = acc[acc.length - 1];
      const inicio = prev ? prev.inicio + prev.fracao : 0;
      const cor = corComContraste(
        corDaCategoriaVisual(cfg, f.categoria),
        tema.superficie,
        tema.texto,
      );
      acc.push({ ...f, inicio, fracao, cor });
      return acc;
    },
    [],
  );

  function alternar(cat: string) {
    vibrarSelecao();
    setSelecionada((atual) => (atual === cat ? null : cat));
  }

  return (
    <View style={{ gap: espaco.bloco, marginTop: espaco.medio }}>
      <View style={{ alignItems: "center", justifyContent: "center" }}>
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={
            fatiaAtiva
              ? `${fatiaAtiva.categoria}: ${fatiaAtiva.pct}%, ${formatarLido(fatiaAtiva.valor)}`
              : `Total por categorias: ${formatarLido(total)}`
          }
          style={{
            width: TAMANHO,
            height: TAMANHO,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Svg
            width={TAMANHO}
            height={TAMANHO}
            viewBox={`0 0 ${TAMANHO} ${TAMANHO}`}
            style={{ position: "absolute" }}
          >
            <Circle
              cx={CENTRO}
              cy={CENTRO}
              r={RAIO}
              fill="none"
              stroke={tema.separador}
              strokeWidth={TRACO}
            />
            {arcos.map((a) => (
              <FatiaDonutArco
                key={a.categoria}
                inicio={a.inicio}
                fracao={a.fracao}
                cor={a.cor}
                esmaecida={fatiaAtiva !== null && fatiaAtiva.categoria !== a.categoria}
                progresso={progresso}
              />
            ))}
          </Svg>
          <View
            pointerEvents="none"
            style={{
              maxWidth: RAIO * 2 - TRACO,
              alignItems: "center",
              paddingHorizontal: espaco.fino,
            }}
          >
            {fatiaAtiva ? (
              <>
                <Texto
                  literal
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={{ color: tema.textoSuave, fontSize: letra.micro, fontWeight: peso.medio }}
                >
                  {fatiaAtiva.categoria}
                </Texto>
                <Texto
                  literal
                  allowFontScaling={false}
                  style={{
                    color: tema.texto,
                    fontSize: letra.corpo,
                    fontWeight: peso.forte,
                    ...numeros,
                  }}
                >
                  {valorCentralVivo}
                </Texto>
                <Texto
                  literal
                  allowFontScaling={false}
                  style={{ color: tema.textoSuave, fontSize: letra.micro, ...numeros }}
                >
                  {fatiaAtiva.pct}%
                </Texto>
              </>
            ) : (
              <>
                <Texto
                  allowFontScaling={false}
                  style={{ color: tema.textoSuave, fontSize: letra.micro }}
                >
                  Total
                </Texto>
                <Texto
                  literal
                  allowFontScaling={false}
                  style={{
                    color: tema.texto,
                    fontSize: letra.corpo,
                    fontWeight: peso.forte,
                    ...numeros,
                  }}
                >
                  {valorCentralVivo}
                </Texto>
              </>
            )}
          </View>
        </View>
      </View>

      <View>
        {arcos.map((f, i) => {
          const ativa = selecionada === f.categoria;
          const contagem =
            f.quantidade > 0
              ? `${f.quantidade} ${f.quantidade === 1 ? "lançamento" : "lançamentos"} · ${f.pct}%`
              : `${f.pct}%`;
          return (
            <Toque
              key={f.categoria}
              resposta="fundo"
              accessibilityRole="button"
              accessibilityLabel={`${f.categoria}, ${contagem}, ${discreto ? "valor oculto" : formatarLido(f.valor)}`}
              accessibilityState={{ selected: ativa }}
              onPress={() => alternar(f.categoria)}
              style={{
                minHeight: altura.linhaLista,
                flexDirection: letraGrande ? "column" : "row",
                alignItems: letraGrande ? "flex-start" : "center",
                gap: letraGrande ? espaco.pequeno : espaco.bloco,
                paddingHorizontal: espaco.pequeno,
                borderRadius: raio.pequeno,
                backgroundColor: ativa ? tema.superficie2 : "transparent",
                borderTopWidth: i > 0 ? 1 : 0,
                borderTopColor: tema.separador,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: espaco.bloco,
                  ...(letraGrande ? {} : { flex: 1, minWidth: 0 }),
                }}
              >
                <CategoriaBolha categoria={f.categoria} tamanho={28} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Texto
                    literal
                    numberOfLines={letraGrande ? undefined : 1}
                    style={{
                      color: tema.texto,
                      fontSize: letra.titulo,
                      fontWeight: ativa ? peso.medio : peso.leve,
                    }}
                  >
                    {f.categoria}
                  </Texto>
                  <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                    {contagem}
                  </Texto>
                </View>
              </View>
              <Texto
                literal
                style={{
                  color: tema.texto,
                  fontSize: letra.titulo,
                  fontWeight: peso.medio,
                  ...numeros,
                }}
              >
                {formatar(f.valor)}
              </Texto>
            </Toque>
          );
        })}
      </View>
    </View>
  );
}
