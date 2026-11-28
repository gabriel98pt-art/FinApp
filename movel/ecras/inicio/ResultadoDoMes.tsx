import { Text, View } from "react-native";
import type { Cents, Currency } from "@partilhado/types";
import { CURRENCY_SYMBOLS, formatCents, formatMoney } from "@partilhado/utils/dinheiro/money";
import { comOpacidade, numeros } from "../../componentes/base";
import BarraCresce from "../../componentes/BarraCresce";
import QuadroResumo, { NotaDoQuadro, ValorGrande } from "../../componentes/QuadroResumo";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { espaco, letra, raio, useTema, peso, alvo, altura } from "../../tema";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";

/** Quadro de destaque do Início (porte de `components/ResultadoDoMes.tsx`): o resultado do mês
 *  (receitas menos despesas, em fluxo de caixa; os totais chegam prontos), a proporção entre o que
 *  entrou e o que saiu e os dois totais, que levam aos ecrãs respetivos. Não é o saldo das
 *  contas, e a nota diz isso. */
export default function ResultadoDoMes({
  receitas,
  despesas,
  moeda,
  discreto,
  aoAbrirReceitas,
  aoAbrirDespesas,
}: {
  receitas: Cents;
  despesas: Cents;
  moeda: Currency;
  discreto: boolean;
  aoAbrirReceitas: () => void;
  aoAbrirDespesas: () => void;
}) {
  const tema = useTema();
  const saldo = receitas - despesas;
  const negativo = saldo < 0;
  const total = receitas + despesas;
  // Sem movimento nenhum a barra não tem proporção para mostrar: fica a faixa neutra.
  const pctReceitas = total > 0 ? (receitas / total) * 100 : null;
  const esbatido = comOpacidade(tema.sobreDegrade, 0.38);

  const totalDe = (
    rotulo: string,
    valor: Cents,
    cor: string,
    aoTocar: () => void,
    direita: boolean,
  ) => (
    <Toque
      resposta="encolher"
      accessibilityRole="button"
      accessibilityLabel={`${rotulo}: ${discreto ? "valor oculto" : formatMoney(valor, moeda)}`}
      onPress={aoTocar}
      style={{
        flex: 1,
        minHeight: alvo,
        justifyContent: "center",
        alignItems: direita ? "flex-end" : "flex-start",
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.rotulo }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: cor }} />
        <Texto style={{ color: tema.sobreDegrade, fontSize: letra.rotulo }}>{rotulo}</Texto>
      </View>
      <Text
        style={{
          marginTop: espaco.fino,
          color: tema.sobreDegrade,
          fontSize: letra.titulo,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {discreto ? VALOR_DISCRETO : formatMoney(valor, moeda)}
      </Text>
    </Toque>
  );

  return (
    <QuadroResumo rotulo="Resultado do mês" destaque>
      <ValorGrande
        texto={`${negativo ? "−" : ""}${CURRENCY_SYMBOLS[moeda]} ${formatCents(Math.abs(saldo))}`}
        discreto={discreto}
        sobreDestaque
      />
      <NotaDoQuadro sobreDestaque>Receitas menos despesas · não é o saldo das contas</NotaDoQuadro>

      <View style={{ paddingTop: espaco.margem }}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: "row", height: altura.barra, gap: espaco.fino }}
        >
          {pctReceitas === null ? (
            <View style={{ flex: 1, borderRadius: raio.capsula, backgroundColor: esbatido }} />
          ) : (
            <>
              <BarraCresce
                pct={pctReceitas}
                style={{
                  borderRadius: raio.capsula,
                  backgroundColor: tema.sobreDegrade,
                }}
              />
              <View style={{ flex: 1, borderRadius: raio.capsula, backgroundColor: esbatido }} />
            </>
          )}
        </View>
        <View style={{ flexDirection: "row", gap: espaco.bloco, marginTop: espaco.bloco }}>
          {totalDe("Receitas", receitas, tema.sobreDegrade, aoAbrirReceitas, false)}
          {totalDe("Despesas", despesas, esbatido, aoAbrirDespesas, true)}
        </View>
      </View>
    </QuadroResumo>
  );
}
