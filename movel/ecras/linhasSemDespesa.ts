import type { DadosVeiculo, TipoVeiculo } from "@partilhado/types";
import type { SaidaDeCaixa } from "@partilhado/utils/lancamentos/resumoMensal";
import type { ItemLista } from "../componentes/ListaLancamentos";

/** As saídas do mês que não são despesas correntes, como linhas da lista de Despesas. Somam no
 *  total (o dia e o rodapé batem com o quadro de cima). Carga (`vc:`) e despesa do veículo (`vd:`)
 *  abrem o Veículo; fixa e parcela pagas sem lançamento são só de leitura. */
export function linhasSemDespesa(
  saidas: SaidaDeCaixa[],
  veiculo: DadosVeiculo,
  tipoVeiculo: TipoVeiculo,
): ItemLista[] {
  const rotuloCarga = tipoVeiculo === "eletrico" ? "Carregamento" : "Abastecimento";
  return saidas.flatMap((s): ItemLista[] => {
    const base = { descricao: s.titulo, valor: s.valor, data: s.data, categoria: s.categoria };
    const mes = s.data.slice(0, 7);
    switch (s.tipo) {
      // As faturas têm uma linha só por pagamento (`juntarPorFatura`), feita pelo ecrã.
      case "corrente":
      case "fatura":
        return [];
      case "carga": {
        const c = veiculo.cargas.find((x) => x.id === s.refId);
        const medida = c?.kwh ? `${c.kwh} kWh` : c?.litros ? `${c.litros} L` : null;
        return [
          {
            ...base,
            id: `vc:${s.refId}`,
            descricao: s.titulo || rotuloCarga,
            etiqueta: [rotuloCarga, medida].filter(Boolean).join(" · "),
            tom: "vermelho",
          },
        ];
      }
      case "veiculo": {
        const d = veiculo.despesas.find((x) => x.id === s.refId);
        return [
          {
            ...base,
            id: `vd:${s.refId}`,
            descricao: s.titulo || "Veículo",
            etiqueta: d?.nota ? `${s.categoria} · ${d.nota}` : s.categoria,
            categoria: "Veículo",
            tom: "vermelho",
          },
        ];
      }
      default:
        return [
          {
            ...base,
            id: `${s.tipo}-${s.refId}-${mes}`,
            etiqueta: `${s.categoria} · ${s.debitoDireto ? "automático" : s.tipo === "parcela" ? "Parcela" : "Fixa"}`,
            categoria: s.tipo === "fixaVeiculo" ? "Veículo" : s.categoria,
            somenteLeitura: true,
          },
        ];
    }
  });
}
