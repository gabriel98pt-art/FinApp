// Os textos de uma linha de extrato analisada, só para mostrar (a importação nativa é só de
// leitura até à P6c), e os das falhas na leitura de um PDF. A web mostra o mesmo por
// `ROTULO_DECISAO`, `pendenciasDaLinha` e `descricaoExistente`, que vivem em ficheiros com ícones
// e CSS da web.
import type { LinhaAnalisada } from "@partilhado/types";
import { pendenciasDaLinha, type StatusLinha } from "@partilhado/pages/importar/agrupamento";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import type { CodigoErroLeitor } from "../pdf/erroLeitor";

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

/** A frase da web para um PDF que não se consegue ler. */
export const MSG_FALHA_PDF = "Não foi possível processar este PDF.";

/** Porque falhou a leitura de um PDF, em palavras da pessoa. O texto que a página da WebView
 *  mandou nunca aparece (pode trazer pedaços do PDF). Vazio: não há nada a dizer (cancelou). */
export function mensagemDeErroPdf(codigo: CodigoErroLeitor): string {
  switch (codigo) {
    case "cancelado":
      return "";
    case "arranque":
      return "O leitor de PDF não arrancou. Feche e volte a abrir a app.";
    case "paginas":
      return `O PDF tem páginas demais (máximo ${LIMITES_IMPORTACAO.paginasPdf}).`;
    case "tempo":
      return "O PDF demorou demais a ler. Tente de novo.";
    case "processo":
    case "itens":
      return "Este PDF é pesado demais para o telemóvel.";
    case "invalido":
    case "entrada":
    case "ocupado":
      return MSG_FALHA_PDF;
  }
}
