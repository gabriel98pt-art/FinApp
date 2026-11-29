import { useId, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import Botao from "./Botao";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { partirValor } from "@partilhado/utils/dinheiro/partirValor";
import { chaveEmDestaque } from "@partilhado/utils/planeamento/kpis";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { estiloVidro, numeros } from "./base";
import { EsqueletoBloco, EsqueletoRegiao } from "./Esqueleto";
import KpiCard, { corDoTom, VALOR_DISCRETO, type PropsKpi } from "./KpiCard";
import { ESCALA_MAXIMA_NUMERO } from "./useLetraGrande";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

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
            color: destaque ? tema.sobreDegrade : tema.textoSuave,
            fontSize: letra.corpo,
            fontWeight: peso.leve,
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
  const corFinal = sobreDestaque ? tema.sobreDegrade : (cor ?? tema.texto);
  const p = partirValor(texto);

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
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={texto}
      style={{ flexDirection: "row", alignItems: "baseline", marginTop: espaco.pequeno }}
    >
      {p ? (
        <>
          {p.prefixo !== "" && (
            <Text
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
            </Text>
          )}
          <Text
            maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
            style={{
              color: corFinal,
              fontSize: letra.pagina,
              fontWeight: peso.medio,
              letterSpacing: -0.04 * letra.pagina,
              ...numeros,
            }}
          >
            {p.inteiro}
          </Text>
          {p.centavos !== "" && (
            <Text
              maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
              style={{
                color: corFinal,
                opacity: 0.7,
                fontSize: letra.cabecalho,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {p.centavos}
            </Text>
          )}
          {p.sufixo !== "" && (
            <Text style={{ color: corFinal, fontSize: letra.cabecalho, fontWeight: peso.medio }}>
              {p.sufixo}
            </Text>
          )}
        </>
      ) : (
        // O valor que não é número (o nome de uma categoria): mais pequeno e com reticências.
        <Text
          maxFontSizeMultiplier={ESCALA_MAXIMA_NUMERO}
          numberOfLines={1}
          style={{
            flexShrink: 1,
            color: corFinal,
            fontSize: letra.destaque,
            fontWeight: peso.medio,
          }}
        >
          {texto}
        </Text>
      )}
    </View>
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
    <Text
      style={{
        marginTop: espaco.pequeno,
        color: sobreDestaque ? tema.sobreDegrade : tema.textoSuave,
        fontSize: letra.rotulo,
      }}
    >
      {children}
    </Text>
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
  /** Os outros KPIs ficam atrás de «Detalhe» (mais ecrã para a lista); por omissão à vista. */
  recolher?: boolean;
  pagina?: string;
  /** Os dados ainda não chegaram: formas no lugar dos números (um zero lê-se «não gastei nada»). */
  carregando?: boolean;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const [detalheAberto, setDetalheAberto] = useState(false);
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

  const detalheVisivel = !recolher || detalheAberto;
  // «Detalhe» vai na linha do rótulo (como o «Ver todos» do Início), em vez de uma linha só sua.
  const botaoDetalhe =
    recolher && outros.length > 0 ? (
      <Botao
        variante="fantasma"
        tamanho="pequeno"
        accessibilityLabel={detalheAberto ? "Esconder detalhe" : "Ver detalhe"}
        expandido={detalheAberto}
        aoTocar={() => setDetalheAberto(!detalheAberto)}
      >
        <Texto style={{ color: tema.destaqueTexto, fontSize: letra.corpo, fontWeight: peso.medio }}>
          Detalhe
        </Texto>
        {detalheAberto ? (
          <ChevronUp size={icones.pequeno} color={tema.destaqueTexto} />
        ) : (
          <ChevronDown size={icones.pequeno} color={tema.destaqueTexto} />
        )}
      </Botao>
    ) : null;

  return (
    <QuadroResumo rotulo={destaque.rotulo} acao={botaoDetalhe}>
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
      {outros.length > 0 && detalheVisivel && (
        <View
          style={[
            { marginTop: espaco.margem },
            // O fio só separa o detalhe aberto; sem `recolher` as linhas já trazem o seu.
            recolher && { borderTopWidth: 1, borderTopColor: tema.separador },
          ]}
        >
          {outros.map((k) => (
            <KpiCard key={chaveDe(k)} {...k} discreto={discretoGeral} />
          ))}
        </View>
      )}
    </QuadroResumo>
  );
}
