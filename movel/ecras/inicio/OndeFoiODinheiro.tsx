import { useState } from "react";
import { ScrollView, View } from "react-native";
import Animated, { useAnimatedProps } from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import type { Currency, YearMonth } from "@partilhado/types";
import type { FatiaCategoria } from "@partilhado/utils/lancamentos/despesaPorCategoria";
import { avisoDeOrcamento } from "@partilhado/utils/planeamento/avisoOrcamento";
import {
  LIMIAR_PERTO_ORCAMENTO,
  type StatusOrcamento,
} from "@partilhado/utils/planeamento/orcamento";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { numeros } from "../../componentes/base";
import BarraCresce, { useCrescer } from "../../componentes/BarraCresce";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import CategoriaBolha from "../../componentes/CategoriaBolha";
import { corComContraste } from "../../componentes/IconeLinha";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import Segmentado from "../../componentes/Segmentado";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { raio, letra, espaco, useTema, peso, alvo, altura } from "../../tema";
import AvisoOrcamento from "./AvisoOrcamento";
import SecaoInicio from "./SecaoInicio";

const CirculoAnimado = Animated.createAnimatedComponent(Circle);
const ANEL_TAMANHO = 52;
const ANEL_CENTRO = ANEL_TAMANHO / 2;
const ANEL_RAIO = 20;
const ANEL_TRACO = 5;
const ANEL_CIRC = 2 * Math.PI * ANEL_RAIO;

function AnelOrcamento({
  item,
  moeda,
  discreto,
  aoAbrir,
}: {
  item: StatusOrcamento;
  moeda: Currency;
  discreto: boolean;
  aoAbrir: () => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const perto = !item.estourado && item.pct >= LIMIAR_PERTO_ORCAMENTO;
  const cor = item.estourado
    ? tema.vermelho
    : perto
      ? tema.amarelo
      : corComContraste(corDaCategoriaVisual(cfg, item.categoria), tema.superficie2, tema.texto);
  const fracao = useCrescer(Math.min(1, Math.max(0, item.pct / 100)));
  const propsArco = useAnimatedProps(() => ({
    strokeDasharray: `${fracao.value * ANEL_CIRC} ${ANEL_CIRC}`,
  }));
  const diferenca = discreto
    ? VALOR_DISCRETO
    : formatMoney(Math.abs(item.teto - item.gasto), moeda);
  const diferencaLida = discreto
    ? "valor oculto"
    : formatMoney(Math.abs(item.teto - item.gasto), moeda);
  const sub = item.estourado ? `Passou ${diferenca}` : `Restam ${diferenca}`;
  const subLido = item.estourado ? `Passou ${diferencaLida}` : `Restam ${diferencaLida}`;

  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={`${item.categoria}, orçamento ${item.pct}%, ${subLido}`}
      onPress={aoAbrir}
      style={{
        minWidth: 108,
        maxWidth: 132,
        padding: espaco.medio,
        borderRadius: raio.pequeno,
        backgroundColor: tema.superficie2,
        alignItems: "center",
        gap: espaco.fino,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: ANEL_TAMANHO,
          height: ANEL_TAMANHO,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Svg
          width={ANEL_TAMANHO}
          height={ANEL_TAMANHO}
          viewBox={`0 0 ${ANEL_TAMANHO} ${ANEL_TAMANHO}`}
          style={{ position: "absolute" }}
        >
          <Circle
            cx={ANEL_CENTRO}
            cy={ANEL_CENTRO}
            r={ANEL_RAIO}
            fill="none"
            stroke={tema.separador}
            strokeWidth={ANEL_TRACO}
          />
          {item.pct > 0 && (
            <CirculoAnimado
              animatedProps={propsArco}
              cx={ANEL_CENTRO}
              cy={ANEL_CENTRO}
              r={ANEL_RAIO}
              fill="none"
              stroke={cor}
              strokeWidth={ANEL_TRACO}
              strokeLinecap="round"
              transform={`rotate(-90 ${ANEL_CENTRO} ${ANEL_CENTRO})`}
            />
          )}
        </Svg>
        <Texto
          literal
          allowFontScaling={false}
          numberOfLines={1}
          style={{
            color: item.estourado ? tema.vermelho : tema.texto,
            fontSize: letra.micro,
            fontWeight: peso.forte,
            ...numeros,
          }}
        >
          {`${item.pct}%`}
        </Texto>
      </View>
      <Texto
        literal
        numberOfLines={1}
        style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
      >
        {item.categoria}
      </Texto>
      <Texto
        numberOfLines={1}
        style={{
          color: item.estourado ? tema.vermelho : tema.textoSuave,
          fontSize: letra.micro,
          ...numeros,
        }}
      >
        {sub}
      </Texto>
    </Toque>
  );
}

/** Quantas categorias se mostram no cartão; as restantes vêm em «Ver todas». */
export const QUANTAS_CATEGORIAS = 4;

type OrdemFatias = "maiorValor" | "menorValor" | "nome";
const ORDENS = [
  { valor: "maiorValor", rotulo: "Maior valor" },
  { valor: "menorValor", rotulo: "Menor valor" },
  { valor: "nome", rotulo: "Nome" },
] as const;

/** A ordem da folha «Despesas por categoria» (a mesma da web). */
export function ordenarFatias(fatias: FatiaCategoria[], ordem: OrdemFatias): FatiaCategoria[] {
  return [...fatias].sort((a, b) => {
    if (ordem === "nome") return a.categoria.localeCompare(b.categoria, "pt");
    if (ordem === "menorValor") return a.valor - b.valor;
    return b.valor - a.valor;
  });
}

/** «Categorias»: as maiores categorias de despesa do mês (porte de `OndeFoiODinheiro`). A fonte é
 *  a mesma da web (fluxo de caixa, `despesaPorCategoriaRegistradaMes`); «Ver todas» abre a folha com
 *  a lista completa. A barra de cada linha é proporcional à MAIOR categoria, não ao total: é isso
 *  que as faz comparáveis entre si. Valores sensíveis: ocultos no modo discreto. O aviso do orçamento
 *  (`AvisoOrcamento`) fica por baixo do título. */
export default function OndeFoiODinheiro({
  fatias,
  status,
  aoAbrirOrcamento,
  moeda,
  mes,
  discreto,
}: {
  fatias: FatiaCategoria[];
  /** O estado do orçamento por categoria (para o aviso de perto ou acima do limite). */
  status: StatusOrcamento[];
  aoAbrirOrcamento: () => void;
  moeda: Currency;
  mes: YearMonth;
  discreto: boolean;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const [aberta, setAberta] = useState(false);
  const [ordem, setOrdem] = useState<OrdemFatias>("maiorValor");
  // O orçamento conta parcelas e as fatias não: o cartão fica de pé se só houver aviso, senão ele sumia.
  if (fatias.length === 0 && !avisoDeOrcamento(status)) return null;

  const maiores = ordenarFatias(fatias, "maiorValor").slice(0, QUANTAS_CATEGORIAS);
  const maior = maiores[0]?.valor ?? 0;
  const dinheiro = (v: number) => (discreto ? VALOR_DISCRETO : formatMoney(v, moeda));

  return (
    <SecaoInicio
      titulo="Categorias"
      verTodos={fatias.length > 0 ? "Ver todas" : undefined}
      aoVerTodos={() => setAberta(true)}
      resumo={<AvisoOrcamento status={status} aoAbrir={aoAbrirOrcamento} />}
    >
      {status.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: espaco.medio, paddingVertical: espaco.pequeno }}
          style={{ marginBottom: espaco.pequeno }}
        >
          {status.map((s) => (
            <AnelOrcamento
              key={s.categoria}
              item={s}
              moeda={moeda}
              discreto={discreto}
              aoAbrir={aoAbrirOrcamento}
            />
          ))}
        </ScrollView>
      )}

      {maiores.map((f, i) => (
        <View
          key={f.categoria}
          accessible
          accessibilityLabel={`${f.categoria}, ${f.pct}%, ${discreto ? "valor oculto" : dinheiro(f.valor)}`}
          style={{
            paddingTop: espaco.bloco,
            paddingBottom: espaco.bloco,
            borderTopWidth: i > 0 ? 1 : 0,
            borderTopColor: tema.separador,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: espaco.medio }}>
            <Texto
              literal
              numberOfLines={1}
              style={{ flex: 1, color: tema.texto, fontSize: letra.titulo }}
            >
              {f.categoria}
            </Texto>
            <Texto literal style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
              {f.pct}%
            </Texto>
            <Texto
              literal
              style={{
                minWidth: 78,
                textAlign: "right",
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {dinheiro(f.valor)}
            </Texto>
          </View>
          <View
            style={{
              height: altura.barraFina,
              marginTop: espaco.medio,
              borderRadius: raio.capsula,
              backgroundColor: tema.superficie2,
              overflow: "hidden",
            }}
          >
            <BarraCresce
              pct={maior > 0 ? (f.valor / maior) * 100 : 0}
              indice={i}
              style={{
                height: "100%",
                borderRadius: raio.capsula,
                backgroundColor: corComContraste(
                  corDaCategoriaVisual(cfg, f.categoria),
                  tema.superficie2,
                  tema.texto,
                ),
              }}
            />
          </View>
        </View>
      ))}

      <EcraSobreposto
        tituloFixo
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Despesas por categoria"
        tamanho="grande"
      >
        <View style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}>
          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            {rotuloMes(mes)}
          </Texto>
          <Segmentado rotulo="Ordenar por" opcoes={ORDENS} valor={ordem} aoMudar={setOrdem} />
          {ordenarFatias(fatias, ordem).map((f) => (
            // `View` e não `Pressable`: a linha não faz nada ao toque, só se lê inteira.
            <View
              key={f.categoria}
              accessible
              accessibilityLabel={`${f.categoria}, ${f.pct}%, ${discreto ? "valor oculto" : dinheiro(f.valor)}`}
              style={{
                minHeight: alvo,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
              }}
            >
              <CategoriaBolha categoria={f.categoria} tamanho={28} />
              <Texto
                literal
                numberOfLines={1}
                style={{ flex: 1, color: tema.texto, fontSize: letra.titulo }}
              >
                {f.categoria}
              </Texto>
              <Texto literal style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                {f.pct}%
              </Texto>
              <Texto
                literal
                style={{
                  color: tema.texto,
                  fontSize: letra.titulo,
                  fontWeight: peso.medio,
                  ...numeros,
                }}
              >
                {dinheiro(f.valor)}
              </Texto>
            </View>
          ))}
        </View>
      </EcraSobreposto>
    </SecaoInicio>
  );
}
