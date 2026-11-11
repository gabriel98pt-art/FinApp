import type { Cents, IsoDate, Transferencia } from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";
import { dataValida } from "./montarRegisto";

// Do que a pessoa preenche ao registar (ou editar) uma transferência entre contas ao que se grava.
// É a lógica de `salvarTransferencia` em `pages/Cartoes.tsx`, em função pura para a app nativa. A
// web não a usa: continua com a sua cópia (passar a usá-la é um passo à parte).
// `src/testes/casosTransferencias.ts` prova que as duas dão o mesmo pacote.

export const MAX_DESCRICAO_TRANSFERENCIA = 120;

export interface EntradaTransferencia {
  /** Cêntimos, ou null se o campo está vazio. */
  valor: Cents | null;
  data: IsoDate;
  de: string;
  para: string;
  /** Texto livre; aparado, vazio não se grava. */
  descricao: string;
  /** O texto com que a folha abriu (só na edição). Se a descrição não mudou em relação a ele, o
   *  limite de 120 não se aplica: guardar sem mexer preserva uma transferência antiga (descrição e
   *  nota juntas por `descricaoParaEditar`) em vez de obrigar a cortar texto. */
  descricaoDeAbertura?: string;
}

export type ResultadoTransferencia =
  { ok: true; dados: Omit<Transferencia, "id"> } | { ok: false; erro: string };

/** Valida e monta os dados a gravar. As três primeiras frases são as da web. Diferenças de
 *  propósito (a nativa é mais estrita): valor que não é um inteiro seguro, data que não existe e
 *  descrição alterada com mais de 120 caracteres (a web só tem o `maxLength` do HTML). A `nota` nunca vai: o
 *  campo único grava só em `descricao`, e a nota de uma transferência antiga já veio junta ao abrir
 *  (ver `descricaoParaEditar`). Sem chaves `undefined` (o RTDB recusaria o pacote). */
export function montarTransferencia(e: EntradaTransferencia): ResultadoTransferencia {
  if (e.valor === null || !Number.isSafeInteger(e.valor) || e.valor <= 0) {
    return { ok: false, erro: "Valor inválido." };
  }
  if (!e.de || !e.para) return { ok: false, erro: "Escolha origem e destino." };
  if (e.de === e.para) return { ok: false, erro: "Origem e destino não podem ser iguais." };
  if (!dataValida(e.data)) return { ok: false, erro: "Escolha uma data válida." };
  const descricao = e.descricao.trim();
  const inalterada =
    e.descricaoDeAbertura !== undefined && descricao === e.descricaoDeAbertura.trim();
  if (descricao.length > MAX_DESCRICAO_TRANSFERENCIA && !inalterada) {
    return {
      ok: false,
      erro: `A descrição pode ter no máximo ${MAX_DESCRICAO_TRANSFERENCIA} caracteres.`,
    };
  }
  return {
    ok: true,
    dados: semIndefinidos({
      data: e.data,
      de: e.de,
      para: e.para,
      valor: e.valor,
      descricao: descricao || undefined,
    }),
  };
}

/** O texto do campo único ao abrir uma transferência: uma antiga com `descricao` e `nota` mostra as
 *  duas juntas, em vez de esconder a nota num campo que já não existe; guardar migra o registo. */
export const descricaoParaEditar = (t: Pick<Transferencia, "descricao" | "nota">): string =>
  [t.descricao, t.nota].filter(Boolean).join(" — ");
