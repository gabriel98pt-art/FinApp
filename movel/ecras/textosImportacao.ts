// Os textos de uma linha de extrato analisada e os das falhas na leitura de um PDF, mais o que
// falta numa linha na NATIVA: as pendências são as da web (`pendenciasDaLinha`).
import type { LinhaAnalisada } from "@partilhado/types";
import {
  pendenciasDaLinha,
  statusDaLinha,
  type Pendencia,
  type StatusLinha,
} from "@partilhado/pages/importar/agrupamento";
import { nomeDoMes } from "@partilhado/utils/lancamentos/calculos";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import type { CodigoErroLeitor } from "../pdf/erroLeitor";

/** Um domínio com erro conta como carregado no sync mas vem vazio ou velho: as duplicatas podem
 *  estar incompletas. Avisa sem bloquear (no ecrã e na folha de confirmação). */
export const MSG_DOMINIO_COM_ERRO =
  "Alguns dados da conta não carregaram. As duplicatas podem estar incompletas.";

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

/** O que falta numa linha marcada para importar: o da web. (Até à P6c um pagamento de fatura
 *  marcado travava a importação; desde a P6d importa-se, com rede.) */
export const pendenciasNativas = (l: LinhaAnalisada, temContas: boolean): Pendencia[] =>
  pendenciasDaLinha(l, temContas);

/** O estado de uma linha na revisão (os quatro contadores do topo), com a pendência da nativa. */
export function statusNativo(l: LinhaAnalisada, temContas: boolean): StatusLinha {
  return pendenciasNativas(l, temContas).length > 0 ? "atencao" : statusDaLinha(l, temContas);
}

export function contarStatusNativo(
  linhas: LinhaAnalisada[],
  temContas: boolean,
): Record<StatusLinha, number> {
  const c: Record<StatusLinha, number> = { atencao: 0, duplicata: 0, novo: 0, pronto: 0 };
  for (const l of linhas) c[statusNativo(l, temContas)]++;
  return c;
}

const PREFIXO_PARCELA_DO_MES = "parcela (valor do mês): ";

/** O que a análise acha que a linha é, em palavras da pessoa: uma despesa fixa por pagar, uma
 *  parcela ou o pagamento de uma fatura. Só sugestão; vazio quando não há nada a dizer. */
export function reconhecimentoDaLinha(l: LinhaAnalisada): string {
  if (l.sugestaoFixa)
    return `Parece a fixa ${l.sugestaoFixa.descricao} de ${nomeDoMes(l.sugestaoFixa.mes)}`;
  const f = l.destino === "pagamento_fatura" ? l.sugestaoFatura : undefined;
  if (f) {
    const quanto = f.tipo === "total" ? "total" : "parcial";
    return f.cartao
      ? `Parece pagamento ${quanto} da fatura de ${f.cartao}`
      : `Parece pagamento ${quanto} de fatura`;
  }
  const motivo = l.classificacao.motivo;
  return motivo.startsWith(PREFIXO_PARCELA_DO_MES)
    ? `Parece a parcela ${motivo.slice(PREFIXO_PARCELA_DO_MES.length)}`
    : "";
}

/** A segunda linha por baixo do estado: o que falta, ou com que registo se parece. */
export function detalheDaLinha(l: LinhaAnalisada, temContas: boolean): string {
  const pendencias = pendenciasNativas(l, temContas);
  if (pendencias.length > 0) return pendencias.map((p) => p.curta).join(" · ");
  const parecida = l.duplicata.status !== "new" ? l.duplicata.correspondencia : null;
  return parecida ? `Já registado: ${parecida.descricao}` : reconhecimentoDaLinha(l);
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
