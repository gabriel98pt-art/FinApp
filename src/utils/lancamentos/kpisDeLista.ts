// Os números dos quadros de resumo de Receitas e Despesas, numa função pura cada um. A web
// (`pages/Receitas.tsx`, `pages/Despesas.tsx`) faz estas mesmas contas à mão, no meio do
// componente; a app nativa não pode importar páginas, por isso a composição vive aqui, com teste
// e sem nada de interface. A ordem e as regras são as das páginas (comentários lá).

import type {
  ConfigConta,
  Cents,
  DespesaCorrente,
  DespesaFixa,
  DadosVeiculo,
  IsoDate,
  Parcela,
  Receita,
  YearMonth,
} from "../../types";
import { naSemana, type Semana } from "../datas-e-semanas/semanas";
import { LIMIAR_PERTO_ORCAMENTO, statusOrcamentoMes } from "../planeamento/orcamento";
import {
  agruparPorChave,
  doMes,
  mediaDeMeses,
  mediaMensal,
  mesesRecentes,
  receitasNosTotais,
  somarMeses,
  total,
  totalDoMes,
  variacaoMensal,
  type Grupo,
  type MediaMensal,
} from "./calculos";
import {
  despesaPorCategoriaRegistradaMes,
  maiorCategoriaRelevante,
  type FatiaCategoria,
} from "./despesaPorCategoria";
import { cartoesDaConta } from "./contagemCartoes";
import type { DadosFatura } from "../cartoes-e-parcelas/fatura";
import {
  despesaRegistradaMes,
  previstoDoMes,
  primeiroMesComDespesa,
  saidasDoMes,
  type SaidaDeCaixa,
} from "./resumoMensal";

export interface KpisReceitas {
  /** O que a lista mostra: o mês inteiro ou só a semana. */
  doPeriodo: Receita[];
  totalMes: Cents;
  /** Soma de `doPeriodo` sem o ajuste de reconciliação. */
  totalPeriodo: Cents;
  mesAnterior: YearMonth;
  totalMesAnterior: Cents;
  /** `null` quando o mês anterior fechou a zero (ou negativo). */
  variacao: number | null;
  media: MediaMensal | null;
  maiorFonte: Grupo | null;
}

export function kpisDeReceitas(receitas: Receita[], mes: YearMonth, semana?: Semana): KpisReceitas {
  const contadas = receitasNosTotais(receitas);
  const doPeriodo = semana ? naSemana(receitas, semana) : doMes(receitas, mes);
  const totalMes = totalDoMes(contadas, mes);
  const mesAnterior = somarMeses(mes, -1);
  const totalMesAnterior = totalDoMes(contadas, mesAnterior);
  return {
    doPeriodo,
    totalMes,
    totalPeriodo: total(receitasNosTotais(doPeriodo)),
    mesAnterior,
    totalMesAnterior,
    variacao: variacaoMensal(totalMes, totalMesAnterior),
    // Os três meses ANTERIORES ao exibido, sem o incluir.
    media: mediaMensal(contadas, mesesRecentes(3, mesAnterior)),
    maiorFonte: agruparPorChave(doMes(contadas, mes), (r) => r.fonte)[0] ?? null,
  };
}

export interface DadosKpisDespesas {
  despesas: DespesaCorrente[];
  despesasFixas: DespesaFixa[];
  parcelas: Parcela[];
  veiculo: DadosVeiculo;
  orcamentos: Record<string, Cents>;
  mes: YearMonth;
  mesReal: YearMonth;
  hoje: IsoDate;
  /** Só com a vista «Semana» das correntes: o primeiro número passa a falar da semana. */
  semana?: Semana;
  /** Com os cartões, o «a pagar» conta as faturas no mês em que vencem (`aPagarDoMes`). */
  cartoes?: { dados: DadosFatura; cfg: ConfigConta };
}

export interface KpisDespesas {
  doPeriodo: DespesaCorrente[];
  /** Ids das despesas do período que contam nos totais (as outras são pagamento de fatura,
   *  ajuste de saldo ou mês dividido no cartão e aparecem na lista sem contar). */
  contamNosTotais: Set<string>;
  /** As saídas do período que somam `totalLista`: a lista mostra também as que não são
   *  despesas correntes (fixas, parcelas e veículo). */
  saidasDoPeriodo: SaidaDeCaixa[];
  /** O primeiro quadro: o mês ou, com `semana`, a semana. */
  totalKpi: Cents;
  totalDoMes: Cents;
  /** Rodapé da lista: o mesmo que o primeiro quadro. */
  totalLista: Cents;
  /** O que vence no mês e falta pagar (não entra nos totais). */
  previsto: Cents;
  mesAnterior: YearMonth;
  totalMesAnterior: Cents;
  variacao: number | null;
  media: MediaMensal | null;
  maiorCategoria: FatiaCategoria | null;
  /** Estado do teto da maior categoria, se houver teto. */
  tetoMaiorCategoria: "estourou" | "perto" | null;
}

export function kpisDeDespesas(d: DadosKpisDespesas): KpisDespesas {
  const { despesas, despesasFixas, parcelas, veiculo, mes, mesReal, hoje } = d;
  const cartoes =
    d.cartoes &&
    cartoesDaConta(d.cartoes.cfg, d.cartoes.dados.transferencias, d.cartoes.dados.receitas ?? []);
  const caixa = { despesasCorrentes: despesas, despesasFixas, parcelas, veiculo, cartoes };
  const doMesM = (m: YearMonth) =>
    despesaRegistradaMes(
      despesas,
      despesasFixas,
      veiculo,
      m,
      mesReal,
      hoje,
      parcelas,
      undefined,
      cartoes,
    );
  const totalMes = doMesM(mes);
  // A maior fatia do mês fora veículo e aluguel (as duas lideram quase sempre).
  const maiorCategoria = maiorCategoriaRelevante(
    despesaPorCategoriaRegistradaMes(
      despesas,
      despesasFixas,
      veiculo,
      mes,
      mesReal,
      hoje,
      parcelas,
      undefined,
      cartoes,
    ),
  );
  const status = maiorCategoria
    ? statusOrcamentoMes(despesas, parcelas, d.orcamentos, mes, mesReal, hoje, caixa).find(
        (s) => s.categoria === maiorCategoria.categoria,
      )
    : undefined;
  const tetoMaiorCategoria = status?.estourado
    ? "estourou"
    : status && status.pct >= LIMIAR_PERTO_ORCAMENTO
      ? "perto"
      : null;

  const mesAnterior = somarMeses(mes, -1);
  const totalMesAnterior = doMesM(mesAnterior);
  // Os três meses ANTERIORES, cada um pela mesma conta do total do mês.
  const media = mediaDeMeses(
    mesesRecentes(3, mesAnterior),
    primeiroMesComDespesa(despesas, despesasFixas, parcelas, veiculo),
    doMesM,
  );

  const semana = d.semana;
  const doPeriodo = semana ? naSemana(despesas, semana) : doMes(despesas, mes);
  // A semana pode apanhar dois meses.
  const saidasDoPeriodo = semana
    ? naSemana(
        [...new Set([semana.inicio.slice(0, 7), semana.fim.slice(0, 7)])].flatMap((m) =>
          saidasDoMes(caixa, m as YearMonth, mesReal, hoje),
        ),
        semana,
      )
    : saidasDoMes(caixa, mes, mesReal, hoje);
  const totalPeriodo = saidasDoPeriodo.reduce((s, x) => s + x.valor, 0);
  return {
    doPeriodo,
    contamNosTotais: new Set(
      saidasDoPeriodo.filter((x) => x.tipo === "corrente").map((x) => x.refId),
    ),
    saidasDoPeriodo,
    totalKpi: totalPeriodo,
    totalDoMes: totalMes,
    totalLista: totalPeriodo,
    previsto: previstoDoMes(caixa, mes, mesReal, hoje),
    mesAnterior,
    totalMesAnterior,
    variacao: variacaoMensal(totalMes, totalMesAnterior),
    media,
    maiorCategoria,
    tetoMaiorCategoria,
  };
}
