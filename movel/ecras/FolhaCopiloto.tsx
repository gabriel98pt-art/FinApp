// A folha do Copiloto LOCAL (P7e), porte do `CopilotoCard` da web: sem rede e sem IA (a IA é outra
// fase). Redesenhada a 01/12/2026 (lote C). De cima para baixo: o aviso de dados por sincronizar, o
// campo a toda a largura (máximo 200; enviar pelo teclado ou pela seta dentro do campo, «Perguntar»,
// e fecha o teclado), a nota, e depois ou as 5 sugestões em linhas (sem conversa) ou as trocas, a
// mais recente em cima, com as sugestões no fim como «Outras perguntas». O campo fica em cima:
// nada fica preso ao teclado.
//
// Cada resposta é um `Text` com `Text` aninhados a negrito (nunca HTML nem WebView): `partirNegrito`
// lê o único `<b>` que as respostas têm. O leitor de ecrã anuncia o texto simples da resposta nova
// (feito no `useConversaCopiloto`). Modo discreto: as respostas mostram-se inteiras, porque foram
// pedidas (como o valor que se escreve nas folhas de editar).
import { useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import { ArrowUp } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Currency } from "@partilhado/types";
import { textoSimples } from "@partilhado/utils/analise/partirNegrito";
import { SUGESTOES_COPILOTO } from "@partilhado/utils/analise/respostaLocal";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import BottomSheet from "../componentes/BottomSheet";
import { useContribuicaoEmCurso } from "../registo/registarFundos";
import { alvo, entrelinha, espaco, icones, letra, peso, raio, useTema } from "../tema";
import { MAX_PERGUNTA, type ConversaCopiloto, type Troca } from "./useConversaCopiloto";
import Toque from "../componentes/Toque";
import SecaoDefinicoes from "./definicoes/SecaoDefinicoes";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

export const NOTA_COPILOTO = "As contas são feitas aqui, no telemóvel.";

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
export const EXEMPLO_COPILOTO = "Ex.: quanto gastei em mercado?";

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
  const contribuicaoEmCurso = useContribuicaoEmCurso();
  const { acao, nota } = troca;
  // A pergunta separa-se da resposta pela hierarquia (letra média por cima, cartão por baixo).
  return (
    <View style={{ gap: espaco.medio }}>
      <Text
        numberOfLines={2}
        style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
      >
        {troca.pergunta}
      </Text>
      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.cartao,
          padding: espaco.margem,
          gap: espaco.bloco,
        }}
      >
        <Text
          testID={`resposta-${troca.id}`}
          accessibilityLabel={textoSimples(troca.segmentos)}
          style={{ color: tema.texto, fontSize: letra.corpo, lineHeight: entrelinha.corpo }}
        >
          {troca.segmentos.map((s, i) => (
            <Text key={i} style={s.negrito ? { fontWeight: peso.forte } : undefined}>
              {s.texto}
            </Text>
          ))}
        </Text>
        {acao ? (
          // Secundário: o neutro tem a cor do cartão e sumia lá dentro.
          <Botao
            variante="secundario"
            tamanho="pequeno"
            carregando={conversa.aSeparar}
            desativado={contribuicaoEmCurso}
            aoTocar={() => conversa.separar(troca.id)}
            style={{ alignSelf: "flex-start" }}
          >
            {`Separar ${formatMoney(acao.valor, moeda)} para ${acao.nomeFundo}`}
          </Botao>
        ) : null}
        {nota ? (
          <Text
            accessibilityRole={nota.erro ? "alert" : undefined}
            style={{ color: nota.erro ? tema.vermelho : tema.textoSuave, fontSize: letra.corpo }}
          >
            {nota.texto}
          </Text>
        ) : null}
      </View>
    </View>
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
  const alturaDoCampo = useAlturaDoCampo();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const [texto, setTexto] = useState("");
  const comConversa = conversa.trocas.length > 0;

  function perguntar(pergunta: string) {
    Keyboard.dismiss();
    conversa.perguntar(pergunta);
  }

  return (
    <BottomSheet tituloFixo aberta={aberta} aoFechar={aoFechar} titulo="Copiloto" tamanho="grande">
      <View style={{ gap: espaco.secao, paddingBottom: espaco.margem }}>
        <View style={{ gap: espaco.medio }}>
          {erroDados ? <AvisoDados mensagem="Alguns dados não sincronizaram" /> : null}
          {/* O enviar vive dentro do campo, à direita: o campo ocupa a largura toda. */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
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
              maxLength={MAX_PERGUNTA}
              returnKeyType="send"
              placeholder={EXEMPLO_COPILOTO}
              placeholderTextColor={tema.textoSuave}
              style={{
                flex: 1,
                ...alturaDoCampo,
                fontSize: letra.titulo,
                color: tema.texto,
              }}
            />
            <Botao
              variante="primario"
              soIcone
              accessibilityLabel="Perguntar"
              desativado={texto.trim() === ""}
              aoTocar={() => perguntar(texto)}
              style={{ alignSelf: "center" }}
            >
              <ArrowUp size={icones.grande} color={tema.sobreBotao} />
            </Botao>
          </View>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{NOTA_COPILOTO}</Texto>
        </View>

        {comConversa ? (
          <View style={{ gap: espaco.secao }}>
            {conversa.trocas.map((t) => (
              <Resposta key={t.id} troca={t} moeda={moeda} conversa={conversa} />
            ))}
          </View>
        ) : null}

        <SecaoDefinicoes
          titulo={comConversa ? "Outras perguntas" : "Sugestões"}
          fundo="superficie2"
        >
          {SUGESTOES_COPILOTO.map((s) => (
            <Toque
              resposta="fundo"
              key={s}
              accessibilityRole="button"
              accessibilityLabel={adaptarAoIdioma(SUGESTOES_PT[s])}
              onPress={() => {
                setTexto(adaptarAoIdioma(SUGESTOES_PT[s]));
                perguntar(adaptarAoIdioma(SUGESTOES_PT[s]));
              }}
              style={{ minHeight: alvo, justifyContent: "center", paddingVertical: espaco.medio }}
            >
              <Texto style={{ color: tema.texto, fontSize: letra.titulo }}>{SUGESTOES_PT[s]}</Texto>
            </Toque>
          ))}
        </SecaoDefinicoes>
      </View>
    </BottomSheet>
  );
}
