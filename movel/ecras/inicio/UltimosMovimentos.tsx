import { Text, View } from "react-native";
import type { Currency } from "@partilhado/types";
import { MESES_CURTOS_PT } from "@partilhado/utils/lancamentos/calculos";
import { CURRENCY_SYMBOLS, formatCents } from "@partilhado/utils/dinheiro/money";
import { entraDinheiro, type Transacao } from "@partilhado/utils/lancamentos/transacoes";
import { numeros } from "../../componentes/base";
import IconeLinha from "../../componentes/IconeLinha";
import { VALOR_DISCRETO } from "../../componentes/KpiCard";
import { espaco, letra, useTema } from "../../tema";
import SecaoInicio, { FioDeLinha } from "./SecaoInicio";

/** Quantos movimentos se mostram no cartão. */
export const QUANTOS_MOVIMENTOS = 4;

/** Os últimos movimentos do mês do seletor (porte de `UltimosMovimentos`): a lista de
 *  `transacoesDoMes`, já cortada nos mais recentes. Só leitura: abrir e editar chegam com o
 *  registo (P4) e com Cartões (P5). */
export default function UltimosMovimentos({
  movimentos,
  moeda,
  discreto,
  aoVerTodos,
}: {
  movimentos: Transacao[];
  moeda: Currency;
  discreto: boolean;
  aoVerTodos: () => void;
}) {
  const tema = useTema();
  if (movimentos.length === 0) return null;
  return (
    <SecaoInicio titulo="Últimos movimentos" verTodos="Ver todos" aoVerTodos={aoVerTodos}>
      {movimentos.slice(0, QUANTOS_MOVIMENTOS).map((t, i) => {
        const entrada = entraDinheiro(t);
        const data = `${Number(t.data.slice(8, 10))} ${MESES_CURTOS_PT[Number(t.data.slice(5, 7)) - 1]}`;
        const sub = `${t.categoria ? `${t.categoria} · ` : ""}${data}`;
        const valor = discreto
          ? VALOR_DISCRETO
          : `${entrada ? "+" : "−"}${CURRENCY_SYMBOLS[moeda]} ${formatCents(Math.abs(t.valor))}`;
        return (
          <View key={t.chave}>
            {i > 0 && <FioDeLinha />}
            <View
              accessible
              accessibilityLabel={`${t.titulo}, ${sub}, ${discreto ? "valor oculto" : valor}`}
              style={{
                minHeight: 54,
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
              }}
            >
              <IconeLinha categoria={t.categoria} entrada={entrada} />
              <View style={{ flex: 1 }}>
                <Text
                  numberOfLines={1}
                  style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "500" }}
                >
                  {t.titulo}
                </Text>
                <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, marginTop: 1 }}>
                  {sub}
                </Text>
              </View>
              <Text
                style={{
                  color: entrada ? tema.verde : tema.texto,
                  fontSize: letra.titulo,
                  fontWeight: "600",
                  ...numeros,
                }}
              >
                {valor}
              </Text>
            </View>
          </View>
        );
      })}
    </SecaoInicio>
  );
}
