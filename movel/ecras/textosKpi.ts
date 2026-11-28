// Os textos dos quadros de resumo de Receitas e Despesas (os dois irmãos usam as mesmas palavras e a
// mesma regra para o «vs mês passado» e a «Média (3 meses)»). Os NÚMEROS vêm de
// `@partilhado/utils/lancamentos/kpisDeLista`; aqui só se escrevem.
import type { Cents, Currency, YearMonth } from "@partilhado/types";
import {
  nomeDoMes,
  rotuloVariacao,
  type MediaMensal,
} from "@partilhado/utils/lancamentos/calculos";
import { formatMoney, semQuebra } from "@partilhado/utils/dinheiro/money";
import type { PropsKpi } from "../componentes/KpiCard";

/** «vs junho»: o rótulo muda com o mês; a escolha de destaque casa pela chave fixa. `subir` diz se
 *  uma subida é boa (receitas) ou má (despesas): inverte o verde e o vermelho. */
export function kpiContraMesAnterior(p: {
  mesAnterior: YearMonth;
  variacao: number | null;
  totalMes: Cents;
  totalMesAnterior: Cents;
  moeda: Currency;
  subir: "bom" | "mau";
}): PropsKpi {
  const { variacao } = p;
  const bom = p.subir === "bom";
  return {
    rotulo: `vs ${nomeDoMes(p.mesAnterior)}`,
    chave: "vs mês passado",
    // Sem base de comparação (mês anterior a zero) diz-se em palavras, nunca «∞%».
    valor: variacao === null ? (p.totalMes > 0 ? "Novo" : "Sem dados") : rotuloVariacao(variacao),
    sub: semQuebra(`era ${formatMoney(p.totalMesAnterior, p.moeda)}`),
    tom:
      variacao === null || variacao === 0 ? "neutro" : variacao > 0 === bom ? "verde" : "vermelho",
  };
}

/** «Média (3 meses)»: dado contextual, nunca sinal de bom ou mau (por isso «neutro»). */
export function kpiMedia(media: MediaMensal | null, moeda: Currency): PropsKpi {
  return {
    rotulo: "Média (3 meses)",
    valor: media ? formatMoney(media.media, moeda) : "Sem dados",
    sub: media
      ? media.meses < 3
        ? `só ${media.meses} ${media.meses === 1 ? "mês" : "meses"} de dados`
        : undefined
      : "sem meses anteriores",
    tom: "neutro",
  };
}
