// Como se descreve, em palavras, um pacote da caixa de saída (P3): «Despesa: Café» em vez do
// caminho do banco. Só para o utilizador reconhecer o registo; nada daqui é enviado.
import type { EntradaOutbox } from "@partilhado/services/outbox";
import type { Currency } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";

const NOMES: Record<string, string> = {
  receitas: "Receita",
  despesasCorrentes: "Despesa",
  despesasFixas: "Despesa fixa",
  parcelas: "Parcela",
  transferencias: "Transferência",
  eventos: "Evento",
  fundos: "Fundo",
  cfg: "Configuração",
  veiculo: "Veículo",
  // O TVDE saiu da nativa, mas pacotes antigos na caixa de saída ainda se mostram com este nome.
  tvde: "TVDE",
};

/** Quantas linhas se mostram por pacote; o resto vira «e mais N». */
export const LINHAS_POR_PACOTE = 3;

function nomeDe(valor: unknown): string | null {
  if (typeof valor !== "object" || valor === null) return null;
  const v = valor as { descricao?: unknown; titulo?: unknown; nome?: unknown; local?: unknown };
  for (const campo of [v.descricao, v.titulo, v.nome, v.local]) {
    if (typeof campo === "string" && campo.trim() !== "") return campo.trim();
  }
  return null;
}

/** Uma linha por caminho do pacote: o tipo do registo, o nome se o tiver, e «apagar» quando o
 *  valor é `null`. O valor em dinheiro vem com a moeda da conta. */
export function descreverEntrada(
  entrada: EntradaOutbox,
  moeda: Currency,
): { linhas: string[]; resto: number } {
  const todas = Object.entries(entrada.patch).map(([caminho, valor]) => {
    const [raiz, , ...resto] = caminho.split("/");
    const tipo = NOMES[raiz] ?? raiz;
    if (valor === null) return `${tipo}: apagar`;
    // Escrever num campo solto (uma lista da configuração) não é um registo com nome.
    if (resto.length > 0 || typeof valor !== "object") return tipo;
    const nome = nomeDe(valor);
    const dinheiro =
      typeof (valor as { valor?: unknown }).valor === "number"
        ? ` (${formatMoney((valor as { valor: number }).valor, moeda)})`
        : "";
    return `${tipo}${nome ? `: ${nome}` : ""}${dinheiro}`;
  });
  return {
    linhas: todas.slice(0, LINHAS_POR_PACOTE),
    resto: Math.max(0, todas.length - LINHAS_POR_PACOTE),
  };
}
