import { useMemo, useRef, useState } from "react";
import { ScrollView, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { ChevronRight } from "lucide-react-native";
import type { Currency, Parcela } from "@partilhado/types";
import { mesesDaParcela } from "@partilhado/utils/cartoes-e-parcelas/parcelas";
import type { LinhaCartao } from "@partilhado/utils/cartoes-e-parcelas/quadroCartoes";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { comOpacidade, estiloVidro, numeros, useReduzirMovimento } from "../../componentes/base";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import QuadroResumo, { NotaDoQuadro, ValorGrande } from "../../componentes/QuadroResumo";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";
import { useValorVivo } from "../../componentes/useValorVivo";
import { vibrarSelecao } from "../../componentes/vibrar";
import { adaptarAoIdioma, fraseComDado } from "../../idioma/idioma";
import { altura, duracao, espaco, icones, letra, mola, peso, raio, useTema } from "../../tema";

/** Conta quantas parcelas ainda em aberto pertencem a `idCartao` (aceita id ou nome atual). */
export function contarParcelasAtivasDoCartao(
  parcelas: Parcela[],
  idCartao: string,
  nomeDoMetodo: (id: string) => string,
): number {
  let total = 0;
  for (const p of parcelas) {
    if (!p.cartao) continue;
    const mesmoMetodo = p.cartao === idCartao || nomeDoMetodo(p.cartao) === idCartao;
    if (!mesmoMetodo) continue;
    if (mesesDaParcela(p).some((m) => !p.pagoPorMes[m])) total++;
  }
  return total;
}

/** Cartão grande em foco no topo de Cartões (referência Dribbble + Motion #7): mostra o cartão
 *  ou conta escolhido com ação clara, seletor horizontal animado entre os cartões e faixa compacta
 *  separando saldo disponível (débito) das faturas a pagar (crédito). */
export default function CartaoDestaque({
  linhas,
  parcelasPorCartao,
  moeda,
  discreto,
  aoAbrirDetalhe,
  aoPagarFatura,
}: {
  linhas: LinhaCartao[];
  parcelasPorCartao: Record<string, number>;
  moeda: Currency;
  discreto: boolean;
  aoAbrirDetalhe: (linha: LinhaCartao) => void;
  aoPagarFatura: (linha: LinhaCartao) => void;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();

  // Pílulas ordenadas com os cartões de crédito em primeiro lugar e as contas de débito a seguir.
  const ordenadas = useMemo(() => {
    const creditos = linhas.filter((l) => l.tipo === "credit");
    const debitos = linhas.filter((l) => l.tipo !== "credit");
    return [...creditos, ...debitos];
  }, [linhas]);

  const padraoId = ordenadas[0]?.id ?? null;
  const [escolhidoId, setEscolhidoId] = useState<string | null>(padraoId);
  const atual = ordenadas.find((l) => l.id === escolhidoId) ?? ordenadas[0] ?? null;
  const indiceAtual = atual ? ordenadas.findIndex((l) => l.id === atual.id) : 0;

  const indiceAnterior = useRef(indiceAtual);
  const deslocamentoX = useSharedValue(0);
  const opacidade = useSharedValue(1);
  const estiloTroca = useAnimatedStyle(() => ({
    opacity: opacidade.get(),
    transform: [{ translateX: deslocamentoX.get() }],
  }));

  const { saldoDisponivel, faturasAPagar, temDebito, temCredito } = useMemo(() => {
    let saldo = 0;
    let faturas = 0;
    let debitos = 0;
    let creditos = 0;
    for (const l of linhas) {
      if (l.tipo === "credit") {
        creditos++;
        // Só a fatura que vence no mês: a «próxima», que a lista mostra depois de esta estar paga,
        // conta no mês dela.
        faturas += l.fatura?.restante ?? 0;
      } else {
        debitos++;
        saldo += l.saldoAtual;
      }
    }
    return {
      saldoDisponivel: saldo,
      faturasAPagar: faturas,
      temDebito: debitos > 0,
      temCredito: creditos > 0,
    };
  }, [linhas]);

  const dinheiro = (c: number) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));
  const saldoVivo = useValorVivo(dinheiro(saldoDisponivel), discreto);
  const faturasVivas = useValorVivo(dinheiro(faturasAPagar), discreto);

  if (!atual) return null;

  const selecionar = (id: string, novoIndice: number) => {
    if (id === atual.id) return;
    vibrarSelecao();
    const direcao = novoIndice > indiceAnterior.current ? 1 : -1;
    indiceAnterior.current = novoIndice;
    setEscolhidoId(id);

    if (reduzir) {
      deslocamentoX.set(0);
      opacidade.set(1);
      return;
    }
    deslocamentoX.set(direcao * 20);
    opacidade.set(0.65);
    deslocamentoX.set(withSpring(0, mola.padrao));
    opacidade.set(
      withTiming(1, {
        duration: duracao.rapido,
        easing: Easing.out(Easing.cubic),
      }),
    );
  };

  const credito = atual.tipo === "credit";
  const parcelasAtivas = parcelasPorCartao[atual.id] ?? 0;
  const subCredito = [
    atual.listaNaSeguinte ? "Próxima fatura" : "Fatura",
    atual.diaFecho ? `fecha dia ${atual.diaFecho}` : "",
    atual.diaVencimento ? `vence dia ${atual.diaVencimento}` : "",
    parcelasAtivas > 0
      ? `${parcelasAtivas} ${parcelasAtivas === 1 ? "parcela ativa" : "parcelas ativas"}`
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const detalhe = credito ? subCredito : "Saldo disponível hoje";
  const podePagar = credito && Boolean(atual.fatura && atual.fatura.restante > 0);

  return (
    <View style={{ gap: espaco.bloco }}>
      {ordenadas.length > 1 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: espaco.medio, paddingVertical: espaco.fino }}
        >
          {ordenadas.map((l, i) => {
            const selecionado = l.id === atual.id;
            return (
              <Toque
                key={l.id}
                resposta="encolher"
                accessibilityRole="button"
                accessibilityState={{ selected: selecionado }}
                accessibilityLabel={fraseComDado("Selecionar {}", l.nome)}
                hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
                onPress={() => selecionar(l.id, i)}
                style={{
                  minHeight: altura.pilula,
                  paddingHorizontal: espaco.margem,
                  borderRadius: raio.capsula,
                  backgroundColor: selecionado ? tema.abaAtiva : tema.superficie2,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Texto
                  literal
                  numberOfLines={1}
                  style={{
                    color: selecionado ? tema.sobreAbaAtiva : tema.textoSuave,
                    fontSize: letra.rotulo,
                    fontWeight: selecionado ? peso.medio : peso.leve,
                  }}
                >
                  {l.nome}
                </Texto>
              </Toque>
            );
          })}
        </ScrollView>
      )}

      <QuadroResumo
        rotulo={`${atual.nome} · ${adaptarAoIdioma(credito ? "Crédito" : "Conta")}`}
        destaque
        acao={
          credito && atual.estadoNaLista ? (
            <View
              accessible
              accessibilityLabel={`Estado: ${atual.estadoNaLista}`}
              style={{
                paddingHorizontal: espaco.selo,
                paddingVertical: espaco.pequeno,
                borderRadius: raio.capsula,
                backgroundColor: comOpacidade(tema.sobreDegrade, 0.18),
              }}
            >
              <Texto
                style={{
                  color: tema.sobreDegrade,
                  fontSize: letra.micro,
                  fontWeight: peso.forte,
                }}
              >
                {atual.estadoNaLista === "Pago" ? "Pago" : "A pagar"}
              </Texto>
            </View>
          ) : undefined
        }
      >
        <Animated.View style={estiloTroca}>
          <ValorGrande texto={formatMoney(atual.valor, moeda)} discreto={discreto} sobreDestaque />
          <NotaDoQuadro sobreDestaque>{adaptarAoIdioma(detalhe)}</NotaDoQuadro>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              gap: espaco.medio,
              marginTop: espaco.bloco,
            }}
          >
            {podePagar && (
              <Toque
                resposta="encolher"
                accessibilityRole="button"
                accessibilityLabel={fraseComDado("Pagar fatura de {}", atual.nome)}
                hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
                onPress={() => aoPagarFatura(atual)}
                style={{
                  minHeight: altura.pilula,
                  paddingHorizontal: espaco.margem,
                  borderRadius: raio.capsula,
                  backgroundColor: tema.sobreDegrade,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Texto
                  style={{
                    color: tema.degrade[1],
                    fontSize: letra.rotulo,
                    fontWeight: peso.forte,
                  }}
                >
                  Pagar fatura
                </Texto>
              </Toque>
            )}
            <Toque
              resposta="encolher"
              accessibilityRole="button"
              accessibilityLabel={fraseComDado("Ver detalhes de {}", atual.nome)}
              hitSlop={{ top: 6, bottom: 6, left: 0, right: 0 }}
              onPress={() => aoAbrirDetalhe(atual)}
              style={{
                minHeight: altura.pilula,
                paddingHorizontal: espaco.bloco,
                borderRadius: raio.capsula,
                backgroundColor: comOpacidade(tema.sobreDegrade, 0.18),
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: espaco.pequeno,
              }}
            >
              <Texto
                style={{
                  color: tema.sobreDegrade,
                  fontSize: letra.rotulo,
                  fontWeight: peso.medio,
                }}
              >
                Ver detalhes
              </Texto>
              <ChevronRight size={icones.pequeno} color={tema.sobreDegrade} />
            </Toque>
          </View>
        </Animated.View>
      </QuadroResumo>

      {temDebito && temCredito && (
        <View
          style={[
            estiloVidro(tema),
            {
              flexDirection: "row",
              alignItems: "center",
              paddingVertical: espaco.bloco,
              paddingHorizontal: espaco.margem,
            },
          ]}
        >
          <View
            accessible
            accessibilityLabel={`Saldo disponível: ${discreto ? "valor oculto" : dinheiro(saldoDisponivel)}`}
            style={{ flex: 1, gap: espaco.fino }}
          >
            <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
              Saldo disponível
            </Texto>
            <Texto
              literal
              numberOfLines={1}
              style={{
                color: saldoDisponivel < 0 ? tema.vermelho : tema.verde,
                fontSize: letra.titulo,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {saldoVivo}
            </Texto>
          </View>
          <View
            style={{
              width: 1,
              alignSelf: "stretch",
              backgroundColor: tema.separador,
              marginHorizontal: espaco.bloco,
            }}
          />
          <View
            accessible
            accessibilityLabel={`Faturas a pagar: ${discreto ? "valor oculto" : dinheiro(faturasAPagar)}`}
            style={{ flex: 1, alignItems: "flex-end", gap: espaco.fino }}
          >
            <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
              Faturas a pagar
            </Texto>
            <Texto
              literal
              numberOfLines={1}
              style={{
                color: tema.texto,
                fontSize: letra.titulo,
                fontWeight: peso.medio,
                ...numeros,
              }}
            >
              {faturasVivas}
            </Texto>
          </View>
        </View>
      )}
    </View>
  );
}
