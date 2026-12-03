// As contas e os cartões de crédito em dois grupos, para as listas (Definições e Cartões) e para o
// seletor da Transferência. Os dados continuam `credit`/`debit`; só a apresentação separa.
import type { ConfigConta } from "@partilhado/types";

const ehCredito = (cfg: ConfigConta, id: string) => cfg.tipoCartao[id] === "credit";

/** Os ids de `cfg.contasCartoes` em dois grupos, com a ordem atual dentro de cada um. Um id sem
 *  tipo conta como conta (é o que o resto da app faz). Um grupo vazio vem como lista vazia. */
export function agruparContasECartoes(cfg: ConfigConta): { contas: string[]; cartoes: string[] } {
  return {
    contas: cfg.contasCartoes.filter((id) => !ehCredito(cfg, id)),
    cartoes: cfg.contasCartoes.filter((id) => ehCredito(cfg, id)),
  };
}

/** O que a Transferência oferece em De e Para: só contas. `jaEscolhidos` (a de uma transferência
 *  antiga) entra no fim se ficou de fora, mesmo sendo cartão: ver ou editar não a esconde nem a troca. */
export function contasParaTransferir(cfg: ConfigConta, jaEscolhidos: string[]): string[] {
  const opcoes = agruparContasECartoes(cfg).contas;
  const extra = jaEscolhidos.filter((id) => id !== "" && !opcoes.includes(id));
  return [...opcoes, ...extra];
}
