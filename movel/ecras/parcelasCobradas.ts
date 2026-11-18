import type { DadosVeiculo, DespesaCorrente, IsoDate, Parcela, YearMonth } from "@partilhado/types";
import { transacoesDoMes } from "@partilhado/utils/lancamentos/transacoes";
import type { ItemLista } from "../componentes/ListaLancamentos";

/** Parcelas em débito direto já cobradas no mês e que ainda NÃO têm despesa gravada: entram em
 *  Despesas como linhas só de leitura. Reutiliza `transacoesDoMes` (a mesma regra de Transações),
 *  nada se grava. Com o mês pago à mão ou pela fatura nasce o espelho (`origem: "parc"`), que a
 *  lista já mostra: aí a parcela fica de fora, o mesmo critério com que Transações o deixa de fora.
 *  O valor já está no «Total do mês» (`kpisDeLista`): as linhas são `foraDoTotal`, não somam outra vez. */
export function parcelasCobradasComoLinhas(d: {
  despesas: DespesaCorrente[];
  parcelas: Parcela[];
  veiculo: DadosVeiculo;
  mes: YearMonth;
  mesReal: YearMonth;
  hoje: IsoDate;
}): ItemLista[] {
  const emDebito = new Map(
    d.parcelas
      .filter((p) => p.autoDebit && p.cartao && p.pagoPorMes[d.mes] === undefined)
      .map((p) => [p.id, p]),
  );
  if (emDebito.size === 0) return [];
  const comEspelho = new Set(
    d.despesas
      .filter((x) => x.origem === "parc" && (x.parcelaMes === d.mes || x.parcelaMes === "quit"))
      .map((x) => x.parcelaId),
  );
  return transacoesDoMes(
    {
      receitas: [],
      despesasCorrentes: d.despesas,
      despesasFixas: [],
      parcelas: [...emDebito.values()],
      transferencias: [],
      veiculo: d.veiculo,
    },
    d.mes,
    d.mesReal,
    d.hoje,
  )
    .filter((t) => t.origem === "parcela" && !comEspelho.has(t.refId))
    .map((t) => ({
      id: t.chave,
      descricao: t.titulo,
      valor: t.valor,
      data: t.data,
      etiqueta: `${t.categoria} · Débito direto`,
      categoria: t.categoria,
      foraDoTotal: true,
      somenteLeitura: true,
    }));
}
