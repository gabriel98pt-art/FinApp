// Os números dos quadros de resumo de Receitas e Despesas, numa função pura cada um. A web
// (`pages/Receitas.tsx`, `pages/Despesas.tsx`) faz estas mesmas contas à mão, no meio do
// componente; a app nativa não pode importar páginas, por isso a composição vive aqui, com teste
// e sem nada de interface. A ordem e as regras são as das páginas (comentários lá).

import type {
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
  despesasNosTotais,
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
  despesaPorCategoriaMes,
  maiorCategoriaRelevante,
  type FatiaCategoria,
} from "./despesaPorCategoria";
import { despesaRealizadaMes, primeiroMesComDespesa } from "./resumoMensal";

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
}

export interface KpisDespesas {
  doPeriodo: DespesaCorrente[];
  /** Ids das despesas do período que contam nos totais (as outras são pagamento de fatura,
   *  espelho de parcela ou de fixa e aparecem na lista sem contar). */
  contamNosTotais: Set<string>;
  /** O primeiro quadro: o mês (fixas, parcelas e veículo incluídos) ou, com `semana`, a semana. */
  totalKpi: Cents;
  totalDoMes: Cents;
  /** Rodapé da lista: só as correntes do período que contam. */
  totalLista: Cents;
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
  const totalDoMesComVeiculo = despesaRealizadaMes(
    despesas,
    despesasFixas,
    parcelas,
    veiculo,
    mes,
    mesReal,
    hoje,
  );
  // A maior fatia do mês fora veículo e aluguel (as duas lideram quase sempre).
  const maiorCategoria = maiorCategoriaRelevante(
    despesaPorCategoriaMes(despesas, despesasFixas, parcelas, veiculo, mes, mesReal, hoje),
  );
  const status = maiorCategoria
    ? statusOrcamentoMes(despesas, parcelas, d.orcamentos, mes, mesReal, hoje).find(
        (s) => s.categoria === maiorCategoria.categoria,
      )
    : undefined;
  const tetoMaiorCategoria = status?.estourado
    ? "estourou"
    : status && status.pct >= LIMIAR_PERTO_ORCAMENTO
      ? "perto"
      : null;

  const mesAnterior = somarMeses(mes, -1);
  const totalMesAnterior = despesaRealizadaMes(
    despesas,
    despesasFixas,
    parcelas,
    veiculo,
    mesAnterior,
    mesReal,
    hoje,
  );
  // Os três meses ANTERIORES, cada um pela mesma conta do total do mês.
  const media = mediaDeMeses(
    mesesRecentes(3, mesAnterior),
    primeiroMesComDespesa(despesas, despesasFixas, parcelas, veiculo),
    (m) => despesaRealizadaMes(despesas, despesasFixas, parcelas, veiculo, m, mesReal, hoje),
  );

  const doPeriodo = d.semana ? naSemana(despesas, d.semana) : doMes(despesas, mes);
  const contadas = despesasNosTotais(doPeriodo);
  return {
    doPeriodo,
    contamNosTotais: new Set(contadas.map((x) => x.id)),
    totalKpi: d.semana ? total(contadas) : totalDoMesComVeiculo,
    totalDoMes: totalDoMesComVeiculo,
    totalLista: total(contadas),
    mesAnterior,
    totalMesAnterior,
    variacao: variacaoMensal(totalDoMesComVeiculo, totalMesAnterior),
    media,
    maiorCategoria,
    tetoMaiorCategoria,
  };
}
