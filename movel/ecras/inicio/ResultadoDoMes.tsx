import { View } from "react-native";
import type { Cents, Currency, IsoDate, YearMonth } from "@partilhado/types";
import { CURRENCY_SYMBOLS, formatCents, formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { comOpacidade, numeros } from "../../componentes/base";
import BarraCresce from "../../componentes/BarraCresce";
import QuadroResumo, { ValorGrande } from "../../componentes/QuadroResumo";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { espaco, letra, raio, useTema, peso, alvo, altura } from "../../tema";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";
import { useValorVivo } from "../../componentes/useValorVivo";
import { calcularRitmoDoMes } from "./ritmoDoMes";

function ValorVivoTotal({
  valor,
  moeda,
  discreto,
  cor,
}: {
  valor: Cents;
  moeda: Currency;
  discreto: boolean;
  cor: string;
}) {
  const texto = useValorVivo(discreto ? VALOR_DISCRETO : formatMoney(valor, moeda), discreto);
  return (
    <Texto
      literal
      style={{
        marginTop: espaco.fino,
        color: cor,
        fontSize: letra.titulo,
        fontWeight: peso.medio,
        ...numeros,
      }}
    >
      {texto}
    </Texto>
  );
}

/** Quadro de destaque do Início (porte de `components/ResultadoDoMes.tsx`): o resultado do mês
 *  (receitas menos despesas, em fluxo de caixa; os totais chegam prontos), a barra de ritmo do mês
 *  com marcador do dia atual e os dois totais, que levam aos ecrãs respetivos. */
export default function ResultadoDoMes({
  receitas,
  despesas,
  previsto = 0,
  moeda,
  discreto,
  mes = mesAtual(),
  hoje = hojeIso(),
  aoAbrirReceitas,
  aoAbrirDespesas,
}: {
  receitas: Cents;
  despesas: Cents;
  /** Fixas e parcelas do mês ainda por pagar: aparecem à parte, fora das despesas. */
  previsto?: Cents;
  moeda: Currency;
  discreto: boolean;
  mes?: YearMonth;
  hoje?: IsoDate;
  aoAbrirReceitas: () => void;
  aoAbrirDespesas: () => void;
}) {
  const tema = useTema();
  const saldo = receitas - despesas;
  const negativo = saldo < 0;
  const ritmo = calcularRitmoDoMes({ receitas, despesas, mes, hoje });
  const esbatido = comOpacidade(tema.sobreDegrade, 0.38);
  const suave = comOpacidade(tema.sobreDegrade, 0.85);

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
      <ValorVivoTotal valor={valor} moeda={moeda} discreto={discreto} cor={tema.sobreDegrade} />
    </Toque>
  );

  return (
    <QuadroResumo rotulo="Resultado do mês" destaque>
      <ValorGrande
        texto={`${negativo ? "−" : ""}${CURRENCY_SYMBOLS[moeda]} ${formatCents(Math.abs(saldo))}`}
        discreto={discreto}
        sobreDestaque
      />

      <View style={{ paddingTop: espaco.bloco }}>
        {ritmo && !discreto && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: espaco.medio,
              marginBottom: espaco.pequeno,
            }}
          >
            <Texto style={{ color: suave, fontSize: letra.rotulo, fontWeight: peso.medio }}>
              {ritmo.rotulo}
            </Texto>
            {ritmo.detalhe && (
              <Texto
                literal
                style={{
                  color: tema.sobreDegrade,
                  fontSize: letra.rotulo,
                  fontWeight: peso.forte,
                  ...numeros,
                }}
              >
                {ritmo.detalhe}
              </Texto>
            )}
          </View>
        )}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ justifyContent: "center", height: altura.barra + 6 }}
        >
          <View
            style={{
              height: altura.barra,
              borderRadius: raio.capsula,
              backgroundColor: esbatido,
              overflow: "hidden",
              flexDirection: "row",
            }}
          >
            {ritmo && (
              <BarraCresce
                pct={ritmo.pctBarra}
                style={{
                  borderRadius: raio.capsula,
                  backgroundColor: tema.sobreDegrade,
                }}
              />
            )}
          </View>
          {ritmo?.pctDia !== null && ritmo?.pctDia !== undefined && (
            <View
              testID="marcador-dia-atual"
              style={{
                position: "absolute",
                left: `${Math.max(2, Math.min(98, ritmo.pctDia))}%`,
                transform: [{ translateX: -1 }],
                width: 2,
                height: altura.barra + 6,
                borderRadius: raio.capsula,
                backgroundColor: tema.sobreDegrade,
              }}
            />
          )}
        </View>
        <View style={{ flexDirection: "row", gap: espaco.bloco, marginTop: espaco.medio }}>
          {totalDe("Receitas", receitas, tema.sobreDegrade, aoAbrirReceitas, false)}
          {totalDe("Despesas", despesas, esbatido, aoAbrirDespesas, true)}
        </View>
        {previsto > 0 && (
          <Texto
            style={{
              marginTop: espaco.pequeno,
              textAlign: "right",
              color: suave,
              fontSize: letra.rotulo,
              ...numeros,
            }}
          >
            {`A pagar: ${discreto ? VALOR_DISCRETO : formatMoney(previsto, moeda)}`}
          </Texto>
        )}
      </View>
    </QuadroResumo>
  );
}
