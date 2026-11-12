// As partes puras de `constantes.ts` (rótulos, tipos possíveis, meses da fatura, descrição de um
// registo existente): sem ícones nem CSS, para a app nativa as importar (`@partilhado/pages/importar/rotulos`;
// segunda exceção, depois de `agrupamento.ts`, a `pages/` que a nativa lê). A web continua a importar
// tudo de `constantes.ts`, que as reexporta.
import { formatMoney } from "../../utils/dinheiro/money";
import { somarMeses } from "../../utils/lancamentos/calculos";
import type {
  Confianca,
  Currency,
  DecisaoLinha,
  DestinoLinha,
  ExistenteParaDedup,
  LinhaAnalisada,
  OrigemExistente,
} from "../../types";
import type { StatusLinha } from "./agrupamento";

export const ROTULO_DECISAO: Record<DecisaoLinha, string> = {
  auto_classificada: "Auto-classificada",
  nova: "Nova",
  duplicata_provavel: "Provável duplicata",
  revisao: "Revisão",
};

/** A confiança do reconhecimento, por extenso — o selo mostra-a em cor, e
 *  isto é o que o leitor de tela lê no lugar dela. */
export const ROTULO_CONFIANCA: Record<Confianca, string> = {
  high: "confiança alta",
  medium: "confiança média",
  low: "confiança baixa",
};

/** Onde um registo já existente mora, em português — usado no "ver detalhes"
 *  de um possível cruzamento (duplicata ou outra ponta de transferência). */
export const ROTULO_ORIGEM: Record<OrigemExistente, string> = {
  receita: "Receitas",
  despesa: "Despesas",
  carga: "Veículo — carga elétrica",
  despesaVeiculo: "Veículo — despesa",
  transferencia: "Transferências",
  despesaFixa: "Despesas fixas",
};

/** Tipo do registo de cada linha na revisão. "Lançamento simples" é o que
 *  sempre houve (receita ou despesa); os outros dois gravam noutros domínios.
 *
 *  A recarga só existe do lado das saídas — não se recarrega o carro a receber
 *  dinheiro. A transferência interna existe dos dois lados: a mesma passagem de
 *  dinheiro aparece a sair no extrato de uma conta e a entrar no da outra. */
export const DESTINOS_SAIDA: DestinoLinha[] = [
  "lancamento",
  "carga",
  "transferencia_cartao",
  "pagamento_fatura",
];
export const DESTINOS_ENTRADA: DestinoLinha[] = ["lancamento", "transferencia_cartao"];

/** A transferência tem o mesmo nome dos dois lados: a direção já se lê no sinal
 *  e na cor do valor, ao lado, e não precisa de ser repetida aqui. */
export function rotuloDestino(destino: DestinoLinha): string {
  if (destino === "lancamento") return "Lançamento simples";
  if (destino === "carga") return "Recarga elétrica";
  if (destino === "pagamento_fatura") return "Fatura paga";
  return "Transferência interna";
}

/** Receita ou despesa, à mão. O automático acerta quase sempre, mas quando
 *  erra o lado — um estorno do supermercado que bate numa regra de despesa —
 *  a revisão é a última oportunidade de corrigir: depois de gravado, o tipo
 *  não se muda (são coleções separadas). */
export const ROTULO_TIPO: Record<LinhaAnalisada["tipoEscolhido"], string> = {
  despesa: "Despesa",
  receita: "Receita",
};

/** Filtro da lista: os segmentos do resumo do topo ("N revisar · N
 *  duplicatas · …"). "todas" é nenhum segmento escolhido. */
export type FiltroImportacao = StatusLinha | "todas";

/** O "Tipo" do editor da linha junta num só campo o lado do lançamento
 *  (despesa/receita) e o destino (recarga, transferência, fatura). Os destinos
 *  continuam os mesmos de sempre — "Lançamento simples" aparece como Despesa
 *  ou Receita, que é o que ele de facto é. */
export type TipoLinha = "despesa" | "receita" | Exclude<DestinoLinha, "lancamento">;

export function tipoDaLinha(l: LinhaAnalisada): TipoLinha {
  return l.destino === "lancamento" ? l.tipoEscolhido : l.destino;
}

/** O lado natural do sinal vem primeiro: despesa numa saída, receita numa
 *  entrada. O outro lado continua disponível (um estorno). */
export function tiposPossiveis(valor: number): TipoLinha[] {
  const destinos = valor < 0 ? DESTINOS_SAIDA : DESTINOS_ENTRADA;
  return destinos.flatMap((d): TipoLinha[] =>
    d === "lancamento" ? (valor < 0 ? ["despesa", "receita"] : ["receita", "despesa"]) : [d],
  );
}

export function rotuloTipoLinha(t: TipoLinha): string {
  if (t === "despesa" || t === "receita") return ROTULO_TIPO[t];
  return rotuloDestino(t);
}

/** Meses possíveis para a fatura paga nesta linha: o mês da linha, dois antes
 *  e um depois. Cobre o pagamento adiantado e o atrasado sem obrigar a
 *  escrever uma data. */
export function mesesDaFatura(data: string): string[] {
  const base = data.slice(0, 7);
  return [-2, -1, 0, 1].map((n) => somarMeses(base, n));
}

/** Descrição legível de um lançamento já existente, pro aviso de duplicata.
 *  A carga elétrica não guarda um texto de descrição — só o local do posto
 *  (ver `construirExistentes`) —, e mostrar isso sozinho ("Ionity A1") não diz
 *  a quem lê que é uma carga nem quanto custou. Os outros domínios já guardam
 *  descrição legível, por isso ficam como estão. */
export function descricaoExistente(ex: ExistenteParaDedup, currency: Currency): string {
  if (ex.origem === "carga") {
    return `Carga elétrica em ${ex.descricao} no valor de ${formatMoney(Math.abs(ex.valor), currency)}`;
  }
  return ex.descricao;
}
