import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { Check, Clock } from "lucide-react-native";
import type { Currency, IsoDate } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { detalheDaAgendada, type Agendada } from "../../agendadas/agendadas";
import {
  comOpacidade,
  numeros,
  OPACIDADE_DESATIVADO,
  useReduzirMovimento,
} from "../../componentes/base";
import Botao, { ALTURA_BOTAO } from "../../componentes/Botao";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";
import { vibrarSucesso } from "../../componentes/vibrar";
import { adaptarAoIdioma, fraseComDado } from "../../idioma/idioma";
import { altura, duracao, espaco, icones, letra, peso, raio, useTema } from "../../tema";
import SecaoInicio, { FioDeLinha } from "./SecaoInicio";

/** Quantos agendamentos pendentes se mostram no Início; o resumo conta todos os que esperam. */
export const QUANTAS_PENDENTES = 4;

/** Cartão acionável no Início com os agendamentos de hoje ou atrasados por confirmar (Monarch):
 *  um toque confirma com feedback háptico e colapso suave; tocar na linha abre a edição. */
export default function AcoesPendentes({
  itens,
  moeda,
  hoje,
  discreto,
  aoConfirmar,
  aoDescartar,
  aoEditar,
}: {
  itens: Agendada[];
  moeda: Currency;
  hoje: IsoDate;
  discreto: boolean;
  aoConfirmar: (a: Agendada) => Promise<void> | void;
  aoDescartar: (a: Agendada) => Promise<void> | void;
  aoEditar: (a: Agendada) => void;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const [ocupadaId, setOcupadaId] = useState<string | null>(null);
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const montado = useRef(true);

  useEffect(
    () => () => {
      montado.current = false;
    },
    [],
  );

  if (itens.length === 0) return null;

  const n = itens.length;
  const resumoTexto = n === 1 ? "1 agendamento à espera" : `${n} agendamentos à espera`;
  const ocupada = ocupadaId !== null;

  async function confirmar(a: Agendada) {
    if (ocupada) return;
    setOcupadaId(a.id);
    setConfirmandoId(a.id);
    vibrarSucesso();
    try {
      if (!reduzir && !process.env.JEST_WORKER_ID) {
        await new Promise<void>((resolve) => setTimeout(resolve, duracao.rapido));
      }
      await aoConfirmar(a);
    } finally {
      if (montado.current) {
        setOcupadaId(null);
        setConfirmandoId(null);
      }
    }
  }

  async function descartar(a: Agendada) {
    if (ocupada) return;
    setOcupadaId(a.id);
    try {
      await aoDescartar(a);
    } finally {
      if (montado.current) setOcupadaId(null);
    }
  }

  return (
    <SecaoInicio
      titulo="Por confirmar"
      resumo={
        <Texto
          style={{
            marginTop: espaco.fino,
            color: tema.textoSuave,
            fontSize: letra.rotulo,
            ...numeros,
          }}
        >
          {resumoTexto}
        </Texto>
      }
    >
      {itens.slice(0, QUANTAS_PENDENTES).map((a, i) => {
        const atrasada = a.data < hoje;
        const detalhe = detalheDaAgendada(a, hoje);
        const sub = a.etiqueta ? `${a.etiqueta} · ${detalhe}` : detalhe;
        const valorBruto = `${a.tipo === "receita" ? "+" : ""}${formatMoney(a.valor, moeda)}`;
        const valor = discreto ? VALOR_DISCRETO : valorBruto;
        const confirmando = confirmandoId === a.id;

        return (
          <Animated.View
            key={a.id}
            layout={reduzir ? undefined : LinearTransition.duration(220)}
            exiting={reduzir ? undefined : FadeOut.duration(180)}
          >
            {i > 0 && <FioDeLinha />}
            <View style={{ paddingVertical: espaco.medio, gap: espaco.medio }}>
              <Toque
                resposta="fundo"
                accessibilityRole="button"
                accessibilityLabel={`${a.descricao}, ${sub}, ${discreto ? "valor oculto" : valor}`}
                accessibilityHint={adaptarAoIdioma("Abre para editar e confirmar")}
                disabled={ocupada}
                onPress={() => aoEditar(a)}
                style={{
                  minHeight: altura.linhaLista,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: espaco.bloco,
                }}
              >
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={{
                    width: icones.quadrado,
                    height: icones.quadrado,
                    borderRadius: raio.pequeno,
                    backgroundColor: atrasada
                      ? tema.suaveVermelho
                      : comOpacidade(tema.destaque, 0.14),
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Clock
                    size={icones.pequeno}
                    color={atrasada ? tema.vermelho : tema.destaqueTexto}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: tema.texto,
                      fontSize: letra.titulo,
                      fontWeight: peso.medio,
                    }}
                  >
                    {a.descricao}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{
                      color: atrasada ? tema.vermelho : tema.textoSuave,
                      fontSize: letra.rotulo,
                      marginTop: espaco.fino,
                    }}
                  >
                    {sub}
                  </Text>
                </View>
                <Text
                  style={{
                    color: a.tipo === "receita" ? tema.verde : tema.texto,
                    fontSize: letra.titulo,
                    fontWeight: peso.medio,
                    ...numeros,
                  }}
                >
                  {valor}
                </Text>
              </Toque>

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: espaco.medio,
                  marginLeft: icones.quadrado + espaco.bloco,
                }}
              >
                <Toque
                  resposta="encolher"
                  accessibilityRole="button"
                  accessibilityLabel={fraseComDado(
                    confirmando ? "{} confirmado" : "Confirmar {}",
                    a.descricao,
                  )}
                  accessibilityState={{
                    disabled: ocupada,
                    busy: confirmando || undefined,
                  }}
                  disabled={ocupada}
                  onPress={() => void confirmar(a)}
                  hitSlop={{ top: 5, bottom: 5, left: 0, right: 0 }}
                  style={{
                    minHeight: ALTURA_BOTAO.pequeno,
                    paddingHorizontal: espaco.margem,
                    borderRadius: raio.capsula,
                    backgroundColor: confirmando ? tema.suaveVerde : tema.botao,
                    borderWidth: 1,
                    borderColor: confirmando ? tema.verde : tema.contornoBotao,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: espaco.rotulo,
                    opacity: ocupada && !confirmando ? OPACIDADE_DESATIVADO : 1,
                  }}
                >
                  <Check size={icones.pequeno} color={confirmando ? tema.verde : tema.sobreBotao} />
                  <Texto
                    style={{
                      color: confirmando ? tema.verde : tema.sobreBotao,
                      fontSize: letra.corpo,
                      fontWeight: peso.forte,
                    }}
                  >
                    {confirmando ? "Confirmado" : "Confirmar"}
                  </Texto>
                </Toque>

                <Botao
                  variante="neutro"
                  tamanho="pequeno"
                  desativado={ocupada}
                  rotuloLiteral
                  accessibilityLabel={fraseComDado("Não aconteceu {}", a.descricao)}
                  aoTocar={() => void descartar(a)}
                >
                  Não aconteceu
                </Botao>
              </View>
            </View>
          </Animated.View>
        );
      })}
    </SecaoInicio>
  );
}
