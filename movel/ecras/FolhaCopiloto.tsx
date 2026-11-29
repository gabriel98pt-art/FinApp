// A folha do Copiloto LOCAL (P7e), porte do `CopilotoCard` da web: sem rede e sem IA (a IA é outra
// fase). De cima para baixo: o aviso de dados por sincronizar, o sub, o campo (máximo 200; enviar
// pelo teclado ou por «Perguntar», e fecha o teclado), as 5 sugestões em pílulas e a conversa, com
// a troca mais recente em cima. Estado vazio: só o campo e as sugestões.
//
// Cada resposta é um `Text` com `Text` aninhados a negrito (nunca HTML nem WebView): `partirNegrito`
// lê o único `<b>` que as respostas têm. O leitor de ecrã anuncia o texto simples da resposta nova
// (feito no `useConversaCopiloto`). Modo discreto: as respostas mostram-se inteiras, porque foram
// pedidas (como o valor que se escreve nas folhas de editar).
import { useState } from "react";
import { Keyboard, Text, TextInput, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { Currency } from "@partilhado/types";
import { textoSimples } from "@partilhado/utils/analise/partirNegrito";
import { SUGESTOES_COPILOTO } from "@partilhado/utils/analise/respostaLocal";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import AvisoDados from "../componentes/AvisoDados";
import Botao from "../componentes/Botao";
import BottomSheet from "../componentes/BottomSheet";
import { useContribuicaoEmCurso } from "../registo/registarFundos";
import { altura, entrelinha, espaco, largura, letra, peso, raio, useTema } from "../tema";
import { MAX_PERGUNTA, type ConversaCopiloto, type Troca } from "./useConversaCopiloto";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

export const SUB_COPILOTO = "Pergunte sobre os seus dados. As contas são feitas aqui, sempre.";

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
  return (
    <View style={{ gap: espaco.medio }}>
      <Text numberOfLines={2} style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
        {troca.pergunta}
      </Text>
      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.pequeno,
          paddingHorizontal: espaco.bloco,
          paddingVertical: espaco.balao,
          gap: espaco.medio,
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
          <Botao
            variante="neutro"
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

  function perguntar(pergunta: string) {
    Keyboard.dismiss();
    conversa.perguntar(pergunta);
  }

  return (
    <BottomSheet tituloFixo aberta={aberta} aoFechar={aoFechar} titulo="Copiloto" tamanho="grande">
      <View style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}>
        {erroDados ? <AvisoDados mensagem="Alguns dados não sincronizaram" /> : null}
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{SUB_COPILOTO}</Texto>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: espaco.medio,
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
              // Com letra grande o botão passa para a linha de baixo, em vez de esmagar o campo.
              flexGrow: 1,
              flexBasis: largura.campoComBotao,
              ...alturaDoCampo,
              borderWidth: 1,
              borderRadius: raio.pequeno,
              paddingHorizontal: espaco.bloco,
              fontSize: letra.titulo,
              backgroundColor: tema.superficie2,
              color: tema.texto,
              borderColor: tema.contorno,
            }}
          />
          <Botao
            variante="neutro"
            tamanho="pequeno"
            desativado={texto.trim() === ""}
            aoTocar={() => perguntar(texto)}
          >
            Perguntar
          </Botao>
        </View>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
          {SUGESTOES_COPILOTO.map((s) => (
            <Toque
              resposta="encolher"
              key={s}
              accessibilityRole="button"
              accessibilityLabel={adaptarAoIdioma(SUGESTOES_PT[s])}
              // O desenho tem 32 de altura (cresce com a letra grande); `hitSlop` completa os 44 de alvo.
              hitSlop={{ top: 6, bottom: 6 }}
              onPress={() => {
                setTexto(adaptarAoIdioma(SUGESTOES_PT[s]));
                perguntar(adaptarAoIdioma(SUGESTOES_PT[s]));
              }}
              style={{
                minHeight: altura.pilula,
                paddingVertical: espaco.pequeno,
                paddingHorizontal: espaco.bloco,
                borderRadius: raio.capsula,
                justifyContent: "center",
                backgroundColor: tema.superficie2,
              }}
            >
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                {SUGESTOES_PT[s]}
              </Texto>
            </Toque>
          ))}
        </View>

        {conversa.trocas.length > 0 ? (
          <View style={{ gap: espaco.margem }}>
            {conversa.trocas.map((t) => (
              <Resposta key={t.id} troca={t} moeda={moeda} conversa={conversa} />
            ))}
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}
