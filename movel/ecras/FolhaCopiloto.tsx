// A folha do Copiloto LOCAL (P7e), porte do `CopilotoCard` da web: sem rede e sem IA (a IA é outra
// fase). Redesenhada a 01/12/2026 (lote C) e outra vez a 02/12/2026 (segunda volta). O Copiloto
// local responde na hora, por isso não há estado «a pensar». De cima para baixo: o campo (1 a 4
// linhas; Enter ou a seta dentro do campo enviam, limpam o campo e fecham o teclado), o aviso de
// dados por sincronizar, e depois ou as boas-vindas com as 5 sugestões em linhas (sem conversa) ou
// as sugestões em pílulas e as trocas, a mais recente em cima (pergunta num balão à direita,
// resposta num cartão à esquerda). O campo fica em cima: nada fica preso ao teclado.
//
// Cada resposta é um `Text` com `Text` aninhados a negrito (nunca HTML nem WebView): `partirNegrito`
// lê o único `<b>` que as respostas têm. O leitor de ecrã anuncia o texto simples da resposta nova
// (feito no `useConversaCopiloto`). Modo discreto: as respostas mostram-se inteiras, porque foram
// pedidas (como o valor que se escreve nas folhas de editar).
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Keyboard, Text, TextInput, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { ArrowUp, ChevronRight, CircleAlert } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Currency } from "@partilhado/types";
import { textoSimples } from "@partilhado/utils/analise/partirNegrito";
import type { SUGESTOES_COPILOTO } from "@partilhado/utils/analise/respostaLocal";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import AvisoDados from "../componentes/AvisoDados";
import { useReduzirMovimento } from "../componentes/base";
import Botao from "../componentes/Botao";
import EcraSobreposto from "../componentes/EcraSobreposto";
import Texto from "../componentes/Texto";
import Toque from "../componentes/Toque";
import { useContribuicaoEmCurso } from "../registo/registarFundos";
import {
  alvo,
  altura,
  duracao,
  entrelinha,
  espaco,
  icones,
  letra,
  peso,
  raio,
  useTema,
} from "../tema";
import { adaptarAoIdioma } from "../idioma/idioma";
import {
  MAX_PERGUNTA,
  MSG_ERRO_RESPONDER,
  type ConversaCopiloto,
  type Troca,
} from "./useConversaCopiloto";

/** As sugestões da web (`SUGESTOES_COPILOTO`, em PT-BR) escritas em PT-PT, a base da app (o `Texto`
 *  adapta-as ao PT-BR). Cada frase cai na mesma resposta do motor partilhado que a da web: «a pesar»
 *  não é uma das formas que ele conhece, por isso essa vai como «acima da média». */
export const SUGESTOES_PT: Record<(typeof SUGESTOES_COPILOTO)[number], string> = {
  "resumo do mês": "resumo do mês",
  "o que está pesando?": "o que está acima da média?",
  "estou dentro do orçamento?": "estou dentro do orçamento?",
  "qual meu saldo?": "qual é o meu saldo?",
  "o que eu devo fazer?": "o que devo fazer?",
};

export const EXEMPLO_COPILOTO = "Pergunte ao Copiloto";
const BOAS_VINDAS = "O que quer saber?";
const APOIO =
  "Gastos, orçamento, parcelas, cartões e poupança. As contas são feitas aqui, no telemóvel.";
const MAX_LINHAS_CAMPO = 4;

/** A ordem em que se mostram (a de `SUGESTOES_COPILOTO` é a da web; um teste garante o mesmo conjunto). */
export const ORDEM_SUGESTOES: (keyof typeof SUGESTOES_PT)[] = [
  "resumo do mês",
  "qual meu saldo?",
  "estou dentro do orçamento?",
  "o que está pesando?",
  "o que eu devo fazer?",
];

const comMaiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** A sugestão como se escreve e se pergunta: PT-PT (ou PT-BR) e com a primeira letra maiúscula. */
const sugestaoEscrita = (s: (typeof SUGESTOES_COPILOTO)[number]) =>
  comMaiuscula(adaptarAoIdioma(SUGESTOES_PT[s]));

function Resposta({
  troca,
  moeda,
  conversa,
}: {
  troca: Troca;
  moeda: Currency;
  conversa: ConversaCopiloto;
}) {
  const tema = useTema();
  const reduzir = useReduzirMovimento();
  const contribuicaoEmCurso = useContribuicaoEmCurso();
  const { acao, nota } = troca;
  return (
    // Um grupo por troca: o leitor de ecrã lê a pergunta e depois a resposta.
    <Animated.View
      role="group"
      testID={`troca-${troca.id}`}
      entering={reduzir ? undefined : FadeIn.duration(duracao.entrada)}
      style={{ gap: espaco.medio }}
    >
      <View
        accessible
        accessibilityLabel={`${adaptarAoIdioma("Perguntou:")} ${troca.pergunta}`}
        style={{
          alignSelf: "flex-end",
          maxWidth: "85%",
          marginVertical: espaco.balao,
          paddingHorizontal: espaco.margem,
          paddingVertical: espaco.balao,
          borderRadius: raio.cartao,
          backgroundColor: tema.superficie3,
        }}
      >
        <Text style={{ color: tema.texto, fontSize: letra.titulo, lineHeight: entrelinha.titulo }}>
          {troca.pergunta}
        </Text>
      </View>
      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.cartao,
          padding: espaco.margem,
          gap: espaco.bloco,
        }}
      >
        {troca.erro ? (
          <>
            <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
              <CircleAlert size={icones.pequeno} color={tema.amarelo} />
              <Texto
                testID={`resposta-${troca.id}`}
                accessibilityLabel={MSG_ERRO_RESPONDER}
                style={{ flex: 1, color: tema.textoSuave, fontSize: letra.titulo }}
              >
                {MSG_ERRO_RESPONDER}
              </Texto>
            </View>
            <Botao
              variante="secundario"
              tamanho="pequeno"
              aoTocar={() => conversa.tentarOutraVez(troca.id)}
            >
              Tentar outra vez
            </Botao>
          </>
        ) : (
          <Text
            selectable
            testID={`resposta-${troca.id}`}
            accessibilityLabel={textoSimples(troca.segmentos)}
            style={{ color: tema.texto, fontSize: letra.titulo, lineHeight: entrelinha.titulo }}
          >
            {troca.segmentos.map((s, i) => (
              <Text key={i} style={s.negrito ? { fontWeight: peso.forte } : undefined}>
                {s.texto}
              </Text>
            ))}
          </Text>
        )}
        {acao ? (
          // Secundário: o neutro tem a cor do cartão e sumia lá dentro.
          <Botao
            variante="secundario"
            tamanho="normal"
            carregando={conversa.aSeparar}
            desativado={contribuicaoEmCurso}
            aoTocar={() => conversa.separar(troca.id)}
            style={{ alignSelf: "stretch" }}
          >
            {`Separar ${formatMoney(acao.valor, moeda)} para ${acao.nomeFundo}`}
          </Botao>
        ) : null}
        {nota ? (
          <Text
            accessibilityRole={nota.erro ? "alert" : undefined}
            style={{ color: nota.erro ? tema.vermelho : tema.verde, fontSize: letra.rotulo }}
          >
            {nota.texto}
          </Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

export default function FolhaCopiloto({
  aberta,
  aoFechar,
  conversa,
  erroDados = false,
}: {
  aberta: boolean;
  aoFechar: () => void;
  conversa: ConversaCopiloto;
  /** Algum domínio não sincronizou: o Copiloto responde na mesma, mas os números podem estar
   *  incompletos (como na web). */
  erroDados?: boolean;
}) {
  const tema = useTema();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const [texto, setTexto] = useState("");
  const comConversa = conversa.trocas.length > 0;

  // O aviso do Separar só se lê em voz alta para a troca mais recente, e só quando é novo (abrir a
  // folha de novo não repete um aviso antigo).
  const notaRecente = conversa.trocas[0]?.nota ?? null;
  const notaAnunciada = useRef(notaRecente);
  useEffect(() => {
    // O erro já se lê pelo `accessibilityRole="alert"` da nota: aqui só o sucesso, para não ler duas vezes.
    if (notaRecente && !notaRecente.erro && notaRecente !== notaAnunciada.current) {
      AccessibilityInfo.announceForAccessibility(notaRecente.texto);
    }
    notaAnunciada.current = notaRecente;
  }, [notaRecente]);

  // O Copiloto responde na hora: o campo limpa-se e o teclado fecha. A lista não volta ao topo
  // sozinha: o `BottomSheet` guarda a sua lista e não a mostra (ver o relatório do lote).
  function perguntar(pergunta: string) {
    if (pergunta.trim() === "") return;
    Keyboard.dismiss();
    setTexto("");
    conversa.perguntar(pergunta);
  }

  const sugestoes = ORDEM_SUGESTOES.map((s) => ({
    chave: s,
    rotulo: adaptarAoIdioma(SUGESTOES_PT[s]),
    escrita: sugestaoEscrita(s),
  }));

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Copiloto"
      tamanho="grande"
    >
      <View style={{ paddingBottom: espaco.margem }}>
        <View style={{ gap: espaco.medio }}>
          {/* A seta de enviar vive dentro do campo, em baixo à direita: o campo ocupa a largura toda. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-end",
              gap: espaco.medio,
              padding: espaco.pequeno,
              paddingLeft: espaco.margem,
              borderWidth: 1,
              borderRadius: raio.cartao,
              backgroundColor: tema.superficie2,
              borderColor: tema.contorno,
            }}
          >
            <TextInput
              accessibilityLabel={adaptarAoIdioma("Pergunta ao Copiloto")}
              value={texto}
              onChangeText={setTexto}
              onSubmitEditing={() => perguntar(texto)}
              multiline
              // Enter envia (em vez de abrir uma linha nova) e tira o foco do campo.
              submitBehavior="blurAndSubmit"
              returnKeyType="send"
              maxLength={MAX_PERGUNTA}
              placeholder={adaptarAoIdioma(EXEMPLO_COPILOTO)}
              placeholderTextColor={tema.textoSuave}
              style={{
                flex: 1,
                minHeight: alvo,
                maxHeight: MAX_LINHAS_CAMPO * entrelinha.titulo + alvo - entrelinha.titulo,
                // Uma linha enche os 44 do alvo, com o texto ao centro.
                paddingVertical: (alvo - entrelinha.titulo) / 2,
                fontSize: letra.titulo,
                lineHeight: entrelinha.titulo,
                color: tema.texto,
                textAlignVertical: "center",
              }}
            />
            <Botao
              variante="primario"
              soIcone
              accessibilityLabel="Perguntar"
              desativado={texto.trim() === ""}
              aoTocar={() => perguntar(texto)}
            >
              <ArrowUp size={icones.grande} color={tema.sobreBotao} />
            </Botao>
          </View>
          {erroDados ? (
            <AvisoDados mensagem="Alguns dados não sincronizaram. Os números podem estar incompletos." />
          ) : null}
        </View>

        {comConversa ? (
          <>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: espaco.medio,
                rowGap: espaco.bloco,
                marginTop: espaco.bloco,
              }}
            >
              {sugestoes.map((s) => (
                <Toque
                  resposta="encolher"
                  key={s.chave}
                  accessibilityRole="button"
                  accessibilityLabel={s.rotulo}
                  hitSlop={{ top: (alvo - altura.pilula) / 2, bottom: (alvo - altura.pilula) / 2 }}
                  onPress={() => perguntar(s.escrita)}
                  style={{
                    minHeight: altura.pilula,
                    justifyContent: "center",
                    paddingHorizontal: espaco.bloco,
                    borderWidth: 1,
                    borderColor: tema.contorno,
                    borderRadius: raio.capsula,
                  }}
                >
                  <Texto style={{ color: tema.texto, fontSize: letra.rotulo }}>{s.escrita}</Texto>
                </Toque>
              ))}
            </View>
            <View style={{ gap: espaco.secao, marginTop: espaco.secao }}>
              {conversa.trocas.map((t) => (
                <Resposta key={t.id} troca={t} moeda={moeda} conversa={conversa} />
              ))}
              <Botao
                variante="fantasma"
                tamanho="pequeno"
                aoTocar={conversa.limpar}
                style={{ alignSelf: "center" }}
              >
                Nova conversa
              </Botao>
            </View>
          </>
        ) : (
          <>
            <View style={{ marginTop: espaco.secao, gap: espaco.medio }}>
              <Texto
                accessibilityRole="header"
                style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
              >
                {BOAS_VINDAS}
              </Texto>
              <Texto
                style={{
                  color: tema.textoSuave,
                  fontSize: letra.corpo,
                  lineHeight: entrelinha.corpo,
                }}
              >
                {APOIO}
              </Texto>
            </View>
            <View
              style={{
                marginTop: espaco.margem,
                backgroundColor: tema.superficie2,
                borderRadius: raio.cartao,
                overflow: "hidden",
              }}
            >
              {sugestoes.map((s, i) => (
                <Toque
                  resposta="fundo"
                  key={s.chave}
                  accessibilityRole="button"
                  accessibilityLabel={s.rotulo}
                  onPress={() => perguntar(s.escrita)}
                  style={{
                    minHeight: alvo,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: espaco.medio,
                    paddingHorizontal: espaco.margem,
                    paddingVertical: espaco.medio,
                    ...(i === 0 ? {} : { borderTopWidth: 1, borderTopColor: tema.separador }),
                  }}
                >
                  <Texto style={{ flex: 1, color: tema.texto, fontSize: letra.titulo }}>
                    {s.escrita}
                  </Texto>
                  <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
                </Toque>
              ))}
            </View>
          </>
        )}
      </View>
    </EcraSobreposto>
  );
}
