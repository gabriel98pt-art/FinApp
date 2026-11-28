// Uma linha do extrato na lista da revisão (porte de `LinhaImportacao`): caixa de marcar à esquerda
// (alvo de 44 pt) e, no resto, descrição, data, sugestão e estado. Tocar no resto abre a folha da
// linha. Uma linha de fora fica mais apagada (cor suave do tema). Com o rascunho selado (a
// importação já foi pedida) a linha é só de leitura: sem caixa e sem folha.
import { memo } from "react";
import { Text, View } from "react-native";
import { Check } from "lucide-react-native";
import type { StatusLinha } from "@partilhado/pages/importar/agrupamento";
import type { Currency, LinhaAnalisada } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { numeros } from "../componentes/base";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import { useLetraGrande } from "../componentes/useLetraGrande";
import { alvo, espaco, letra, peso, raio, useTema, icones } from "../tema";
import { detalheDaLinha, ROTULO_ESTADO, sugestaoDaLinha } from "./textosImportacao";
import Toque from "../componentes/Toque";
import { adaptarAoIdioma } from "../idioma/idioma";

const dataCurta = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

function LinhaDoExtrato({
  l,
  moeda,
  temContas,
  status,
  primeira,
  discreto,
  somenteLeitura,
  aoMarcar,
  aoAbrir,
}: {
  l: LinhaAnalisada;
  moeda: Currency;
  temContas: boolean;
  /** O grupo em que a linha está (pode estar «congelado» enquanto se mexe nela). */
  status: StatusLinha;
  primeira: boolean;
  /** Modo discreto: o valor não se vê nem se lê (decisão a favor da privacidade no iPhone). */
  discreto: boolean;
  somenteLeitura: boolean;
  aoMarcar: (id: number, marcar: boolean) => void;
  aoAbrir: (id: number) => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const detalhe = detalheDaLinha(l, temContas);
  const sugestao = sugestaoDaLinha(l);
  const valor = discreto ? VALOR_DISCRETO : formatMoney(l.valor, moeda);
  const entrada = l.valor > 0;
  const marcada = l.acao === "import";
  // Uma linha de fora fica mais apagada, só com cores do tema.
  const corTexto = marcada ? tema.texto : tema.textoSuave;
  const rotulo = `${l.descricao}, ${dataCurta(l.data)}, ${discreto ? "valor oculto" : valor}, ${sugestao}, ${ROTULO_ESTADO[status]}${detalhe ? `, ${detalhe}` : ""}`;

  const corpo = (
    <View style={{ flex: 1, gap: espaco.fino, paddingVertical: espaco.medio }}>
      {/* Letra muito grande: o valor passa para baixo da descrição, que assim não fica sem largura. */}
      <View
        style={{
          flexDirection: letraGrande ? "column" : "row",
          alignItems: letraGrande ? "flex-start" : "center",
          gap: letraGrande ? espaco.fino : espaco.bloco,
        }}
      >
        <Text
          numberOfLines={letraGrande ? undefined : 2}
          style={{
            ...(letraGrande ? {} : { flex: 1 }),
            color: corTexto,
            fontSize: letra.titulo,
            fontWeight: peso.leve,
          }}
        >
          {l.descricao || "Sem descrição"}
        </Text>
        <Text
          style={{
            color: entrada && marcada ? tema.verde : corTexto,
            fontSize: letra.titulo,
            fontWeight: peso.medio,
            ...numeros,
          }}
        >
          {entrada ? "+" : ""}
          {valor}
        </Text>
      </View>
      <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
        {`${dataCurta(l.data)} · ${sugestao}`}
      </Text>
      <Text
        style={{
          color: status === "atencao" ? tema.amarelo : tema.textoSuave,
          fontSize: letra.rotulo,
        }}
      >
        {detalhe ? `${ROTULO_ESTADO[status]} · ${detalhe}` : ROTULO_ESTADO[status]}
      </Text>
    </View>
  );

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        minHeight: alvo + 10,
        gap: espaco.medio,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      {somenteLeitura ? null : (
        <Toque
          resposta="encolher"
          accessibilityRole="checkbox"
          accessibilityLabel={`Importar ${l.descricao}`}
          accessibilityState={{ checked: marcada }}
          onPress={() => aoMarcar(l.id, !marcada)}
          style={{ width: alvo, height: alvo, alignItems: "center", justifyContent: "center" }}
        >
          <View
            style={{
              width: 24,
              height: 24,
              borderRadius: raio.interno,
              borderWidth: 1,
              borderColor: marcada ? tema.botao : tema.contorno,
              backgroundColor: marcada ? tema.botao : tema.superficie2,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {marcada ? <Check size={icones.pequeno} color={tema.sobreBotao} /> : null}
          </View>
        </Toque>
      )}
      {somenteLeitura ? (
        <View accessible accessibilityLabel={rotulo} style={{ flex: 1 }}>
          {corpo}
        </View>
      ) : (
        <Toque
          resposta="fundo"
          accessibilityRole="button"
          accessibilityLabel={rotulo}
          accessibilityHint={adaptarAoIdioma("Abre a edição da linha")}
          onPress={() => aoAbrir(l.id)}
          style={{ flex: 1 }}
        >
          {corpo}
        </Toque>
      )}
    </View>
  );
}

/** `memo`: marcar ou editar uma linha só desenha essa linha (as outras mantêm a identidade). */
export default memo(LinhaDoExtrato);
