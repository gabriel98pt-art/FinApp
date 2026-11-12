// Valida o que a pessoa escreveu nas folhas dos Fundos (registar um fundo e contribuir) e devolve o
// que se grava. Pura e testada; a app nativa usa-a antes de gravar. A web mantém a validação dentro
// de `Planejamento.tsx` (mesmas frases): passar a usar esta é um passo à parte (ver `PENDENCIAS.md`).
// Diferença para a web: o nome grava-se SEM os espaços das pontas (a web grava-o como foi escrito).
// O que se grava é o de `criarFundo` (`fundosService.ts`): cêntimos inteiros, sem chaves vazias.

import type { Cents, Fundo } from "../../types";
import { dataValida } from "../lancamentos/montarRegisto";

export const MSG_NOME_OBRIGATORIO = "Nome obrigatório.";
export const MSG_META_INVALIDA = "Meta inválida.";
export const MSG_PRAZO_INVALIDO = "Escolha uma data válida.";
export const MSG_CONTRIBUICAO_INVALIDA = "Valor inválido.";
export const MSG_FUNDO_JA_NAO_EXISTE = "Este fundo já não existe.";

export type ResultadoFundo = { ok: true; dados: Omit<Fundo, "id"> } | { ok: false; erro: string };

/** Um fundo novo como a pessoa o pediu. Verifica, por esta ordem: o nome (sem espaços nas pontas e
 *  não vazio), o alvo (inteiro seguro e maior que zero) e o prazo (vazio fica sem chave; se vier,
 *  tem de ser uma data que existe). `atual` começa sempre em zero. */
export function montarFundo(entrada: {
  nome: string;
  alvo: Cents | null;
  prazo: string;
}): ResultadoFundo {
  const nome = entrada.nome.trim();
  if (nome === "") return { ok: false, erro: MSG_NOME_OBRIGATORIO };
  const { alvo, prazo } = entrada;
  if (alvo === null || !Number.isSafeInteger(alvo) || alvo <= 0) {
    return { ok: false, erro: MSG_META_INVALIDA };
  }
  if (prazo === "") return { ok: true, dados: { nome, alvo, atual: 0 } };
  if (!dataValida(prazo)) return { ok: false, erro: MSG_PRAZO_INVALIDO };
  return { ok: true, dados: { nome, alvo, atual: 0, prazo } };
}

export type ResultadoContribuicao = { ok: true; valor: Cents } | { ok: false; erro: string };

/** O valor a somar a um fundo: inteiro seguro e maior que zero (NaN, fração e negativos nunca vêm
 *  do campo de dinheiro, mas recusam-se se chegarem). */
export function montarContribuicao(valor: Cents | null): ResultadoContribuicao {
  if (valor === null || !Number.isSafeInteger(valor) || valor <= 0) {
    return { ok: false, erro: MSG_CONTRIBUICAO_INVALIDA };
  }
  return { ok: true, valor };
}
