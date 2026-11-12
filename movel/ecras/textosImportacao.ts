// Os textos de uma linha de extrato analisada e os das falhas na leitura de um PDF, mais o que
// falta numa linha na NATIVA: as pendências são as da web (`pendenciasDaLinha`) e uma a mais, que
// trava: um pagamento de fatura marcado para importar (ainda não se importa na app, é a P6d).
import type { LinhaAnalisada } from "@partilhado/types";
import {
  pendenciasDaLinha,
  statusDaLinha,
  type Pendencia,
  type StatusLinha,
} from "@partilhado/pages/importar/agrupamento";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";
import { MSG_PAGAMENTO_FATURA } from "@partilhado/utils/importacao/confirmacaoImportacao";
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

/** Uma pendência da nativa: o campo `tipo` é o seletor «Tipo» da folha da linha, onde aparece a
 *  frase do pagamento de fatura. */
export type PendenciaNativa = Omit<Pendencia, "campo"> & { campo: Pendencia["campo"] | "tipo" };

/** O que falta numa linha marcada para importar: o da web mais o pagamento de fatura, que trava
 *  (a linha fica em «Atenção» e os campos da fatura continuam à vista para se desmarcar ou mudar
 *  o tipo). */
export function pendenciasNativas(l: LinhaAnalisada, temContas: boolean): PendenciaNativa[] {
  const web = pendenciasDaLinha(l, temContas);
  if (l.acao !== "import" || l.destino !== "pagamento_fatura") return web;
  return [
    { campo: "tipo", curta: "Pagamento de fatura", mensagem: MSG_PAGAMENTO_FATURA, bloqueia: true },
    ...web,
  ];
}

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

/** A segunda linha por baixo do estado: o que falta, ou com que registo se parece. */
export function detalheDaLinha(l: LinhaAnalisada, temContas: boolean): string {
  const pendencias = pendenciasNativas(l, temContas);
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
