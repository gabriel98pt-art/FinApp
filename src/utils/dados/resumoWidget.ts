import type {
  Cents,
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  IsoDate,
  Parcela,
  Receita,
  Transferencia,
  YearMonth,
} from "../../types";
import { montarDadosFatura } from "../cartoes-e-parcelas/fatura";
import { mesDe } from "../lancamentos/calculos";
import { cartoesDaConta } from "../lancamentos/contagemCartoes";
import { resultadoDoMes } from "../lancamentos/resumoMensal";
import { todasNotificacoes } from "./notificacoes";

// O resumo que o widget do ecrã principal desenha (P11a). A app grava-o como JSON num ficheiro
// partilhado fora dela (App Group) e o Swift só o lê: nenhuma conta se faz fora daqui. Os números
// vêm das MESMAS funções do Início (`resultadoDoMes`) e do sino (`todasNotificacoes`). O ecrã
// bloqueado mostra widgets, por isso no modo discreto NENHUM valor sai daqui.

/** Quantos itens «por pagar» cabem no widget. */
export const MAX_POR_PAGAR_WIDGET = 3;

export interface ItemPorPagarWidget {
  titulo: string;
  /** Falta no modo discreto. */
  valorCent?: Cents;
  /** Dias desde o vencimento. Falta no modo discreto. */
  diasAtraso?: number;
}

/** Só JSON: campos sem valor são omitidos, nunca `undefined`. */
export interface ResumoWidget {
  versao: 1;
  mes: YearMonth;
  geradoEm: string;
  discreto: boolean;
  saldoMesCent?: Cents;
  receitasCent?: Cents;
  despesasCent?: Cents;
  porPagar: ItemPorPagarWidget[];
}

export interface EntradaResumoWidget {
  /** `hojeIso()`; o mês do resumo é o mês de hoje (o widget não navega). */
  hoje: IsoDate;
  /** Carimbo do momento (ISO 8601), para o widget saber quão velho é. */
  geradoEm: string;
  cfg: ConfigConta;
  receitas: Receita[];
  despesas: DespesaCorrente[];
  despesasFixas: DespesaFixa[];
  parcelas: Parcela[];
  transferencias: Transferencia[];
  veiculo: DadosVeiculo;
}

/** Só inteiros finitos passam: um `NaN` nunca chega ao ficheiro partilhado. */
function inteiro(n: number | undefined): number | undefined {
  return n !== undefined && Number.isFinite(n) ? Math.round(n) : undefined;
}

export function resumoParaWidget(e: EntradaResumoWidget): ResumoWidget {
  const mes = mesDe(e.hoje);
  const discreto = e.cfg.modoDiscreto === true;
  const dados = montarDadosFatura({
    despesas: e.despesas,
    despesasFixas: e.despesasFixas,
    transferencias: e.transferencias,
    parcelas: e.parcelas,
    veiculo: e.veiculo,
    receitas: e.receitas,
  });
  // Já vem ordenado: o mais atrasado primeiro. Os tetos estourados não são «por pagar».
  const porPagar = todasNotificacoes(e.hoje, mes, dados, e.cfg, e.parcelas, [
    ...e.despesasFixas,
    ...e.veiculo.despesasFixas,
  ])
    .filter((n) => n.tipo !== "orcamento")
    .slice(0, MAX_POR_PAGAR_WIDGET)
    .map((n): ItemPorPagarWidget => {
      const valorCent = inteiro(n.valor);
      const diasAtraso = inteiro(n.diasAtraso);
      return {
        titulo: n.titulo,
        ...(!discreto && valorCent !== undefined ? { valorCent } : {}),
        ...(!discreto && diasAtraso !== undefined ? { diasAtraso } : {}),
      };
    });

  const base = { versao: 1 as const, mes, geradoEm: e.geradoEm, discreto, porPagar };
  if (discreto) return base;
  const r = resultadoDoMes(
    e.receitas,
    e.despesas,
    e.despesasFixas,
    e.veiculo,
    mes,
    mes,
    e.hoje,
    e.parcelas,
    undefined,
    cartoesDaConta(e.cfg, e.transferencias, e.receitas),
  );
  const saldoMesCent = inteiro(r.saldo);
  const receitasCent = inteiro(r.receitas);
  const despesasCent = inteiro(r.despesas);
  return {
    ...base,
    ...(saldoMesCent !== undefined ? { saldoMesCent } : {}),
    ...(receitasCent !== undefined ? { receitasCent } : {}),
    ...(despesasCent !== undefined ? { despesasCent } : {}),
  };
}
