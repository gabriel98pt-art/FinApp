// Valida o que a pessoa escreveu nas folhas do Orçamento (teto de uma categoria e total mensal) e
// diz o que vai ser feito. Pura e testada; a app nativa usa-a antes de gravar. A web mantém a
// validação inline em `OrcamentoCard` e `FolhaOrcamentoTotal` (mesmas frases): passar a usar esta
// é um passo à parte (ver `PENDENCIAS.md`). O que se grava é o de `definirOrcamento` e
// `definirOrcamentoTotal` (`cfgService.ts`): cêntimos inteiros, e `null` apaga.

import type { Cents, ConfigConta } from "../../types";
import { PROIBIDOS, MSG_NOME_COMO_CHAVE } from "../dados/renomear";

export const MSG_ESCOLHA_CATEGORIA = "Escolha uma categoria.";
export const MSG_TETO_MAIOR_QUE_ZERO = "Informe um teto maior que zero.";
export const MSG_TOTAL_NEGATIVO = "O total não pode ser negativo.";
export const MSG_VALOR_INVALIDO = "Valor inválido.";
export const MSG_CATEGORIA_JA_NAO_EXISTE = "Esta categoria já não existe.";
export const MSG_TETO_JA_NAO_EXISTE = "Este teto já não existe.";

export type ModoTeto = "criar" | "editar";

export type ResultadoTeto =
  { ok: true; categoria: string; valor: Cents; modo: ModoTeto } | { ok: false; erro: string };

/** O teto de uma categoria como a pessoa o pediu, confrontado com a configuração AGORA.
 *
 *  `modo` é o que a folha era ao abrir (a categoria fixa ao editar, o seletor ao criar). Ao editar o
 *  teto tem de existir ainda (outro aparelho pode tê-lo apagado ou a categoria renomeado: gravar
 *  criaria um teto órfão); ao criar a categoria tem de existir ainda na lista. */
export function montarTeto(
  categoria: string,
  valor: Cents | null,
  cfg: Pick<ConfigConta, "categoriasDespesa" | "orcamentos">,
  modo: ModoTeto,
): ResultadoTeto {
  if (!categoria) return { ok: false, erro: MSG_ESCOLHA_CATEGORIA };
  // O nome vira parte do caminho no banco (`orcamentos/{categoria}`).
  if (PROIBIDOS.test(categoria)) return { ok: false, erro: MSG_NOME_COMO_CHAVE };
  if (valor === null || valor <= 0) return { ok: false, erro: MSG_TETO_MAIOR_QUE_ZERO };
  if (!Number.isSafeInteger(valor)) return { ok: false, erro: MSG_VALOR_INVALIDO };
  if (modo === "editar" && !((cfg.orcamentos[categoria] ?? 0) > 0)) {
    return { ok: false, erro: MSG_TETO_JA_NAO_EXISTE };
  }
  if (modo === "criar" && !cfg.categoriasDespesa.includes(categoria)) {
    return { ok: false, erro: MSG_CATEGORIA_JA_NAO_EXISTE };
  }
  return { ok: true, categoria, valor, modo };
}

/** Apagar o teto: a categoria tem de ter ainda um teto (e um nome que seja chave válida). */
export function montarApagarTeto(
  categoria: string,
  cfg: Pick<ConfigConta, "orcamentos">,
): { ok: true } | { ok: false; erro: string } {
  if (PROIBIDOS.test(categoria)) return { ok: false, erro: MSG_NOME_COMO_CHAVE };
  if (!((cfg.orcamentos[categoria] ?? 0) > 0)) return { ok: false, erro: MSG_TETO_JA_NAO_EXISTE };
  return { ok: true };
}

export type ResultadoTotal =
  /** `valor` `null` apaga o total (vazio ou 0, como `definirOrcamentoTotal`). */
  { ok: true; valor: Cents | null } | { ok: false; erro: string };

/** O total planeado por mês: vazio ou 0 apaga (um total de 0 € seria um plano sempre estourado e
 *  «não definido» é o que se quer dizer); negativo recusa. */
export function montarTotal(valor: Cents | null): ResultadoTotal {
  if (valor === null || valor === 0) return { ok: true, valor: null };
  if (!Number.isSafeInteger(valor)) return { ok: false, erro: MSG_VALOR_INVALIDO };
  if (valor < 0) return { ok: false, erro: MSG_TOTAL_NEGATIVO };
  return { ok: true, valor };
}

/** «Restante para alocar» da folha do total: o total menos a soma dos tetos. `null` enquanto o
 *  total não está escrito (tratá-lo como 0 dizia «Passou do total» sobre um total que não existe).
 *  Negativo mostra-se: os tetos passarem do total é uma contradição do plano. */
export function restanteParaAlocar(
  valor: Cents | null,
  somaTetos: Cents,
): { rotulo: "Restante para alocar" | "Passou do total em"; valor: Cents | null; passou: boolean } {
  if (valor === null) return { rotulo: "Restante para alocar", valor: null, passou: false };
  const resto = valor - somaTetos;
  return resto < 0
    ? { rotulo: "Passou do total em", valor: -resto, passou: true }
    : { rotulo: "Restante para alocar", valor: resto, passou: false };
}
