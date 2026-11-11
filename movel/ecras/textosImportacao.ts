// Os textos de uma linha de extrato analisada, só para mostrar (a importação nativa é só de
// leitura na P6a). A web mostra o mesmo por `ROTULO_DECISAO`, `pendenciasDaLinha` e
// `descricaoExistente`, que vivem em ficheiros com ícones e CSS da web.
import type { LinhaAnalisada } from "@partilhado/types";
import { pendenciasDaLinha, type StatusLinha } from "@partilhado/pages/importar/agrupamento";

export const ROTULO_ESTADO: Record<StatusLinha, string> = {
  atencao: "Atenção",
  duplicata: "Duplicata",
  novo: "Novo",
  pronto: "Pronto",
};

/** O que a análise sugere para a linha: categoria (despesa) ou fonte (receita), ou o destino
 *  especial (recarga, transferência, pagamento de fatura). Vazio diz que falta escolher. */
export function sugestaoDaLinha(l: LinhaAnalisada): string {
  if (l.destino === "carga") return "Recarga elétrica";
  if (l.destino === "transferencia_cartao") return "Transferência";
  if (l.destino === "pagamento_fatura") return "Pagamento de fatura";
  if (l.categoriaEscolhida) return l.categoriaEscolhida;
  return l.tipoEscolhido === "receita" ? "Sem fonte" : "Sem categoria";
}

/** A segunda linha por baixo do estado: o que falta, ou com que registo se parece. */
export function detalheDaLinha(l: LinhaAnalisada, temContas: boolean): string {
  const pendencias = pendenciasDaLinha(l, temContas);
  if (pendencias.length > 0) return pendencias.map((p) => p.curta).join(" · ");
  const parecida = l.duplicata.status !== "new" ? l.duplicata.correspondencia : null;
  return parecida ? `Já registado: ${parecida.descricao}` : "";
}
