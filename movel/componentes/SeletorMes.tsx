import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { YearMonth } from "@partilhado/types";
import {
  anoDe,
  MESES_CURTOS_PT,
  mesAtual,
  mesDoAno,
  rotuloMes,
  somarMeses,
} from "@partilhado/utils/lancamentos/calculos";
import { alvo, duracao, espaco, letra, mola, raio, useTema, peso, icones } from "../tema";
import { useReduzirMovimento } from "./base";
import PainelFlutuante from "./PainelFlutuante";
import Texto from "./Texto";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import { vibrarSelecao } from "./vibrar";
import Toque from "./Toque";

/** No cabeçalho (44) a pílula tem 36 de altura para não transbordar; o toque chega a 44 pelo hitSlop. */
const ALTURA_COMPACTA = 36;
const FOLGA_TOQUE = { top: 4, bottom: 4 };
/** Largura do mês mais comprido («Setembro 2026», 12 pt): a pílula não muda de tamanho ao navegar. */
const LARGURA_MES_COMPACTO = 88;

/** Seletor de mês (porte de `src/components/SeletorMes.tsx`): setas para o mês anterior e o
 *  seguinte e, ao tocar no nome do mês, uma folha com os 12 meses do ano (voltar um ano pela
 *  seta eram 12 toques). `compacto` é para o cabeçalho, onde o nome largo não cabe. */
export default function SeletorMes({
  mes,
  aoMudar,
  compacto = false,
}: {
  mes: YearMonth;
  aoMudar: (novo: YearMonth) => void;
  compacto?: boolean;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const [aberta, setAberta] = useState(false);
  const [ano, setAno] = useState(() => anoDe(mes));
  const hoje = mesAtual();

  // O rótulo do mês acompanha o gesto deslizando na mesma direção das setas (< / >).
  const prevMes = useRef(mes);
  const progTitulo = useSharedValue(1);
  const dirTitulo = useSharedValue(1);
  useEffect(() => {
    if (prevMes.current === mes) return;
    const avancando = mes > prevMes.current;
    prevMes.current = mes;
    dirTitulo.set(avancando ? 1 : -1);
    progTitulo.set(0);
    progTitulo.set(
      reduzir ? withTiming(1, { duration: duracao.rapido }) : withSpring(1, mola.padrao),
    );
  }, [mes, reduzir, progTitulo, dirTitulo]);
  const estiloTitulo = useAnimatedStyle(() => ({
    opacity: 0.4 + progTitulo.get() * 0.6,
    transform: reduzir ? [] : [{ translateX: (1 - progTitulo.get()) * dirTitulo.get() * 10 }],
  }));

  /** Abrir mostra sempre o ano do mês exibido, mesmo depois de ter navegado por outros anos. */
  function abrir() {
    setAno(anoDe(mes));
    setAberta(true);
  }

  /** Todas as mudanças de mês passam por aqui: vibra só quando o mês muda de facto. */
  function mudar(ym: YearMonth) {
    if (ym !== mes) vibrarSelecao();
    aoMudar(ym);
  }

  function escolher(ym: YearMonth) {
    mudar(ym);
    setAberta(false);
  }

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        alignSelf: "flex-start",
        maxWidth: "100%",
        padding: espaco.fino,
        borderRadius: compacto ? raio.capsula : raio.pequeno,
        borderWidth: 1,
        borderColor: tema.contorno,
        backgroundColor: tema.superficie,
      }}
    >
      <Seta
        sentido={-1}
        rotulo="Mês anterior"
        baixa={compacto}
        aoTocar={() => mudar(somarMeses(mes, -1))}
      />
      <Toque
        resposta="encolher"
        accessibilityRole="button"
        accessibilityLabel={`Mês exibido: ${rotuloMes(mes)}. Tocar para escolher outro.`}
        onPress={abrir}
        hitSlop={compacto ? FOLGA_TOQUE : undefined}
        style={{
          minHeight: compacto ? ALTURA_COMPACTA : alvo,
          justifyContent: "center",
          paddingHorizontal: espaco.rotulo,
          flexShrink: 1,
        }}
      >
        <Animated.View style={estiloTitulo}>
          <Texto
            literal
            numberOfLines={1}
            // Com a letra maior, «Setembro 2026» pode não caber no cabeçalho: encolhe em vez de cortar.
            adjustsFontSizeToFit={compacto}
            // No cabeçalho (altura fixa, ao lado do perfil e do sino) a letra não cresce sem limite.
            maxFontSizeMultiplier={compacto ? ESCALA_MAXIMA_CROMO : undefined}
            style={{
              minWidth: compacto ? LARGURA_MES_COMPACTO : 122,
              textAlign: "center",
              color: tema.texto,
              fontSize: compacto ? letra.rotulo : letra.corpo,
              fontWeight: peso.forte,
              textTransform: "capitalize",
            }}
          >
            {rotuloMes(mes)}
          </Texto>
        </Animated.View>
      </Toque>
      <Seta
        sentido={1}
        rotulo="Mês seguinte"
        baixa={compacto}
        aoTocar={() => mudar(somarMeses(mes, 1))}
      />

      <PainelFlutuante
        tituloFixo
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Escolher mês"
      >
        <View style={{ paddingBottom: espaco.margem }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: espaco.bloco,
              paddingBottom: espaco.bloco,
            }}
          >
            <Seta sentido={-1} rotulo="Ano anterior" aoTocar={() => setAno(ano - 1)} />
            <Texto
              literal
              accessibilityRole="header"
              style={{
                minWidth: 68,
                textAlign: "center",
                color: tema.texto,
                fontSize: letra.cabecalho,
                fontWeight: peso.forte,
              }}
            >
              {ano}
            </Texto>
            <Seta sentido={1} rotulo="Ano seguinte" aoTocar={() => setAno(ano + 1)} />
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {MESES_CURTOS_PT.map((nome, i) => {
              const ym = mesDoAno(ano, i + 1);
              const escolhido = ym === mes;
              return (
                <View key={ym} style={{ width: "33.3%", padding: espaco.pequeno }}>
                  <Toque
                    resposta="encolher"
                    accessibilityRole="button"
                    accessibilityLabel={rotuloMes(ym)}
                    accessibilityState={{ selected: escolhido }}
                    onPress={() => escolher(ym)}
                    style={{
                      minHeight: alvo,
                      alignItems: "center",
                      justifyContent: "center",
                      paddingVertical: espaco.bloco,
                      borderRadius: raio.pequeno,
                      backgroundColor: escolhido ? tema.destaque : tema.superficie2,
                      // O mês de hoje só leva contorno: o acento fica para o escolhido.
                      borderWidth: ym === hoje && !escolhido ? 1 : 0,
                      borderColor: tema.contorno,
                    }}
                  >
                    <Texto
                      literal
                      style={{
                        color: escolhido
                          ? tema.sobreDestaque
                          : ym === hoje
                            ? tema.textoSuave
                            : tema.texto,
                        fontSize: letra.titulo,
                        fontWeight: peso.forte,
                        textTransform: "capitalize",
                      }}
                    >
                      {nome}
                    </Texto>
                  </Toque>
                </View>
              );
            })}
          </View>
        </View>
      </PainelFlutuante>
    </View>
  );
}

function Seta({
  sentido,
  rotulo,
  baixa = false,
  aoTocar,
}: {
  sentido: -1 | 1;
  rotulo: string;
  baixa?: boolean;
  aoTocar: () => void;
}) {
  const tema = useTema();
  const Icone = sentido === -1 ? ChevronLeft : ChevronRight;
  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      onPress={aoTocar}
      hitSlop={baixa ? FOLGA_TOQUE : undefined}
      style={{
        width: alvo,
        height: baixa ? ALTURA_COMPACTA : alvo,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icone size={icones.medio} color={tema.textoSuave} />
    </Toque>
  );
}
