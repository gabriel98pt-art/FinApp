// Aba Orçamento (P7b, SÓ LEITURA): porte da aba da web (`pages/Planejamento.tsx` e
// `components/OrcamentoCard.tsx`). Os quatro cartões do plano do mês, o aviso de quando os tetos
// passam do total e o gasto contra o teto de cada categoria. Os números vêm de `statusOrcamentoMes`
// e os textos de `textosPlaneamento` (nada de cálculo novo aqui). Definir ou editar um teto, o total
// mensal e o toque nas linhas chegam na P7c: por agora as linhas e o KPI «Definir» não têm toque.
import { useMemo } from "react";
import { Text, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { statusOrcamentoMes } from "@partilhado/utils/planeamento/orcamento";
import {
  TEXTO_SEM_TETOS,
  avisoDoTotal,
  kpisDoOrcamento,
  leituraDaLinhaOrcamento,
  linhaDoOrcamento,
  resumoDoOrcamento,
} from "@partilhado/utils/planeamento/textosPlaneamento";
import AvisoDados from "../../componentes/AvisoDados";
import { numeros } from "../../componentes/base";
import CategoriaBolha from "../../componentes/CategoriaBolha";
import { Kpis } from "../../componentes/QuadroResumo";
import { espaco, letra, raio, useTema } from "../../tema";
import CartaoAnalise from "../analise/CartaoAnalise";
import { formatadoresDaAnalise } from "../analise/formatadores";
import TextoDinheiro from "./TextoDinheiro";

export default function SecaoOrcamento() {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const despesas = useDespesasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const mes = useMesVisivelStore((s) => s.mes);
  // Um total incompleto lê-se como um total certo: avisa quando um dos dois domínios não sincronizou.
  const erroDados = [useDespesasStore((s) => s.erro), useParcelasStore((s) => s.erro)].some(
    Boolean,
  );

  const status = useMemo(
    () => statusOrcamentoMes(despesas, parcelas, cfg.orcamentos, mes, mesAtual(), hojeIso()),
    [despesas, parcelas, cfg.orcamentos, mes],
  );
  const resumo = resumoDoOrcamento(status, cfg.orcamentoTotalMensal, mes);
  const kpis = kpisDoOrcamento(resumo, (c) => formatMoney(c, moeda));
  const { exato, lidoExato } = formatadoresDaAnalise(moeda, cfg.modoDiscreto);

  return (
    <>
      {erroDados && <AvisoDados mensagem="Alguns dados não sincronizaram" />}
      <View>
        <Kpis pagina="planejamento" kpis={kpis} />
        {/* Só quando há conflito: os tetos das categorias somam mais do que o total definido. */}
        {avisoDoTotal(resumo, exato) !== null && (
          <TextoDinheiro
            accessibilityRole="alert"
            montar={(f) => avisoDoTotal(resumo, f) ?? ""}
            style={{
              marginTop: espaco.medio,
              color: tema.vermelho,
              fontSize: letra.rotulo,
              fontWeight: "600",
            }}
          />
        )}
      </View>

      <CartaoAnalise titulo="Orçamento por categoria">
        {status.length === 0 ? (
          <Text
            style={{
              color: tema.textoSuave,
              fontSize: letra.corpo,
              lineHeight: 21,
              paddingVertical: espaco.medio,
            }}
          >
            {TEXTO_SEM_TETOS}
          </Text>
        ) : (
          <View style={{ marginTop: espaco.pequeno }}>
            {status.map((s) => {
              const linha = linhaDoOrcamento(s);
              const selo =
                linha.selo === "Estourou"
                  ? { fundo: tema.suaveVermelho, cor: tema.vermelho }
                  : { fundo: tema.suaveAmarelo, cor: tema.amarelo };
              return (
                <View
                  key={s.categoria}
                  testID="linha-orcamento"
                  accessible
                  accessibilityLabel={leituraDaLinhaOrcamento(s.categoria, s, lidoExato)}
                  style={{ gap: 7, paddingVertical: 10 }}
                >
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <CategoriaBolha categoria={s.categoria} tamanho={24} />
                      <Text
                        numberOfLines={1}
                        style={{
                          flexShrink: 1,
                          color: tema.texto,
                          fontSize: letra.corpo,
                          fontWeight: "600",
                        }}
                      >
                        {s.categoria}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: tema.texto,
                        fontSize: letra.corpo,
                        fontWeight: "700",
                        ...numeros,
                      }}
                    >
                      {exato(s.gasto)}
                      <Text style={{ color: tema.textoSuave, fontWeight: "500" }}>
                        {` / ${exato(s.teto)}`}
                      </Text>
                    </Text>
                  </View>
                  <View
                    style={{
                      height: 8,
                      borderRadius: raio.capsula,
                      backgroundColor: tema.superficie2,
                      overflow: "hidden",
                    }}
                  >
                    <View
                      testID="barra-orcamento"
                      style={{
                        width: `${linha.larguraBarra}%`,
                        height: "100%",
                        borderRadius: raio.capsula,
                        // Vermelho só quando estourou; senão a terracota, que é progresso.
                        backgroundColor: linha.estourou ? tema.vermelho : tema.destaque,
                      }}
                    />
                  </View>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                      {linha.pct}
                    </Text>
                    {linha.selo && (
                      <View
                        style={{
                          backgroundColor: selo.fundo,
                          borderRadius: raio.capsula,
                          paddingHorizontal: espaco.medio,
                          paddingVertical: 2,
                        }}
                      >
                        <Text style={{ color: selo.cor, fontSize: letra.micro, fontWeight: "700" }}>
                          {linha.selo}
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </CartaoAnalise>
    </>
  );
}
