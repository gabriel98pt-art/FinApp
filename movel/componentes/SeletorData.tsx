import { useState } from "react";
import { Text, View } from "react-native";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { IsoDate } from "@partilhado/types";
import { diasDoGrid, rotulosDiasSemana } from "@partilhado/utils/datas-e-semanas/calendario";
import {
  hojeIso,
  mesDe,
  nomeDoMes,
  rotuloMes,
  somarDias,
  somarMeses,
} from "@partilhado/utils/lancamentos/calculos";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import PainelFlutuante from "./PainelFlutuante";
import { useLetraGrande } from "./useLetraGrande";
import Toque from "./Toque";
import Texto from "./Texto";

/** Uma de 7 colunas. Um pouco abaixo de 100/7 %: com o valor exato, o arredondamento faz a
 *  7.ª célula não caber e a linha parte-se em 6. */
const COLUNA = "14.28%";

/** «2026-07-04» como «04/07/2026». */
export function rotuloCurto(iso: IsoDate): string {
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

/** Nome acessível de um dia da grelha, «4 de julho de 2026»: a grelha mostra dias do mês
 *  anterior e do seguinte, e dois botões só com o número não se distinguiriam. */
export function rotuloDiaCompleto(iso: IsoDate): string {
  return `${Number(iso.slice(8, 10))} de ${nomeDoMes(mesDe(iso))} de ${iso.slice(0, 4)}`;
}

/** A data mais antiga que se escolhe no calendário. */
export const DATA_MINIMA: IsoDate = "2000-01-01";

/** A data mais distante que se escolhe: hoje daqui a 5 anos. Um 29 de fevereiro dá um dia que não
 *  existe, mas a comparação de textos ISO continua certa (o 28 entra, o 1 de março não). */
export function dataMaxima(hoje: IsoDate): IsoDate {
  return `${Number(hoje.slice(0, 4)) + 5}${hoje.slice(4)}`;
}

/** O dia está fora do que o calendário deixa escolher (antes de 2000 ou depois de hoje + 5 anos)? */
export function foraDosLimites(data: IsoDate, hoje: IsoDate): boolean {
  return data < DATA_MINIMA || data > dataMaxima(hoje);
}

/** Escolha de data (porte de `src/components/SeletorData.tsx`): «Hoje» e «Ontem» num toque e
 *  «Escolher data» a abrir um calendário em grelha numa folha. A data de hoje só entra por
 *  `hojeIso`. */
export default function SeletorData({
  valor,
  aoMudar,
  rotulo = "Data",
}: {
  valor: IsoDate;
  aoMudar: (data: IsoDate) => void;
  rotulo?: string;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const diaInicioSemana = useCfgStore((s) => s.cfg.diaInicioSemana);
  const hoje = hojeIso();
  const ontem = somarDias(hoje, -1);
  const [aberta, setAberta] = useState(false);
  const [mesGrid, setMesGrid] = useState(() => mesDe(valor || hoje));

  /** Abrir mostra sempre o mês da data já escolhida. */
  function abrir() {
    setMesGrid(mesDe(valor || hoje));
    setAberta(true);
  }

  const ehHoje = valor === hoje;
  const ehOntem = valor === ontem;

  function atalho(texto: string, ativo: boolean, aoTocar: () => void, icone?: boolean) {
    return (
      <Toque
        resposta="encolher"
        accessibilityRole="button"
        accessibilityState={{ selected: ativo }}
        onPress={aoTocar}
        // O atalho desenha 36 dentro do contorno de 44.
        hitSlop={{ top: 4, bottom: 4 }}
        style={{
          // Cada atalho tem a largura do seu texto e reparte o que sobra por igual (uma proporção fixa
          // cortava «Ontem» ou «Escolher data» no iPhone SE com letra de 1,3 a 1,4). Se não couber
          // tudo, só «Escolher data» encolhe: «Hoje» e «Ontem» nunca se cortam.
          ...(letraGrande
            ? null
            : { flexGrow: 1, flexBasis: "auto", flexShrink: icone ? 1 : 0, minWidth: 0 }),
          minHeight: alvo - 8,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: espaco.rotulo,
          paddingHorizontal: espaco.bloco,
          borderRadius: raio.interno,
          backgroundColor: ativo ? tema.botao : "transparent",
        }}
      >
        {icone && (
          <CalendarDays size={icones.medio} color={ativo ? tema.sobreBotao : tema.textoSuave} />
        )}
        <Texto
          numberOfLines={letraGrande ? undefined : 1}
          style={{
            color: ativo ? tema.sobreBotao : tema.textoSuave,
            fontSize: letra.corpo,
            fontWeight: peso.forte,
          }}
        >
          {texto}
        </Texto>
      </Toque>
    );
  }

  return (
    <View style={{ gap: espaco.rotulo, minWidth: 0 }}>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Texto>
      <View
        style={{
          // Com letra muito grande os três atalhos ficam em coluna, com o texto inteiro.
          flexDirection: letraGrande ? "column" : "row",
          gap: espaco.rotulo,
          padding: espaco.pequeno,
          // Caixa da mesma família dos campos Descrição, Categoria e Cartão: mesmo canto, contorno
          // e superfície. Os atalhos por dentro usam o canto interno.
          borderRadius: raio.pequeno,
          borderWidth: 1,
          borderColor: tema.contorno,
          backgroundColor: tema.superficie2,
        }}
      >
        {atalho("Hoje", ehHoje, () => aoMudar(hoje))}
        {atalho("Ontem", ehOntem, () => aoMudar(ontem))}
        {atalho(
          ehHoje || ehOntem ? "Escolher data" : rotuloCurto(valor),
          !ehHoje && !ehOntem,
          abrir,
          true,
        )}
      </View>

      <PainelFlutuante
        tituloFixo
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo="Escolher data"
      >
        <View style={{ paddingBottom: espaco.margem }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: espaco.medio,
              paddingBottom: espaco.bloco,
            }}
          >
            <SetaMes
              sentido={-1}
              rotulo="Mês anterior"
              desativada={mesGrid <= mesDe(DATA_MINIMA)}
              aoTocar={() => setMesGrid(somarMeses(mesGrid, -1))}
            />
            <Text
              accessibilityRole="header"
              style={{
                flex: 1,
                textAlign: "center",
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.forte,
                textTransform: "capitalize",
              }}
            >
              {rotuloMes(mesGrid)}
            </Text>
            <SetaMes
              sentido={1}
              rotulo="Próximo mês"
              desativada={mesGrid >= mesDe(dataMaxima(hoje))}
              aoTocar={() => setMesGrid(somarMeses(mesGrid, 1))}
            />
          </View>

          <View
            style={{ flexDirection: "row", paddingBottom: espaco.rotulo }}
            accessibilityElementsHidden
          >
            {rotulosDiasSemana(diaInicioSemana).map((d, i) => (
              <Text
                key={i}
                style={{
                  width: COLUNA,
                  textAlign: "center",
                  color: tema.textoSuave,
                  fontSize: letra.rotulo,
                  fontWeight: peso.forte,
                }}
              >
                {d}
              </Text>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {diasDoGrid(mesGrid, diaInicioSemana).map(({ data, foraDoMes }) => {
              const escolhido = data === valor;
              const fora = foraDosLimites(data, hoje);
              return (
                <View key={data} style={{ width: COLUNA, padding: espaco.fino }}>
                  <Toque
                    resposta="encolher"
                    accessibilityRole="button"
                    accessibilityLabel={
                      fora ? `${rotuloDiaCompleto(data)}, indisponível` : rotuloDiaCompleto(data)
                    }
                    accessibilityState={{ selected: escolhido, disabled: fora }}
                    disabled={fora}
                    onPress={() => {
                      aoMudar(data);
                      setAberta(false);
                    }}
                    style={{
                      minHeight: alvo,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: raio.pequeno,
                      backgroundColor: escolhido
                        ? tema.destaque
                        : foraDoMes
                          ? "transparent"
                          : tema.superficie2,
                      // O dia de hoje leva contorno; o acento fica para o escolhido.
                      borderWidth: data === hoje && !escolhido ? 1 : 0,
                      borderColor: tema.textoSuave,
                      // Fora dos limites: à vista, apagado como um botão desativado.
                      opacity: fora ? 0.5 : 1,
                    }}
                  >
                    <Text
                      style={{
                        color: escolhido
                          ? tema.sobreDestaque
                          : foraDoMes
                            ? tema.textoSuave
                            : tema.texto,
                        fontSize: letra.corpo,
                        fontWeight: peso.medio,
                      }}
                    >
                      {Number(data.slice(8, 10))}
                    </Text>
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

function SetaMes({
  sentido,
  rotulo,
  desativada,
  aoTocar,
}: {
  sentido: -1 | 1;
  rotulo: string;
  desativada: boolean;
  aoTocar: () => void;
}) {
  const tema = useTema();
  const Seta = sentido === -1 ? ChevronLeft : ChevronRight;
  return (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: desativada }}
      disabled={desativada}
      onPress={aoTocar}
      style={{
        opacity: desativada ? 0.5 : 1,
        width: alvo,
        height: alvo,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: raio.pequeno,
        backgroundColor: tema.superficie2,
      }}
    >
      <Seta size={icones.medio} color={tema.texto} />
    </Toque>
  );
}
