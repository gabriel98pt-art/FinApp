import type { Cents, IsoDate, Parcela, TipoCartao } from "../../types";
import { mesDe } from "../lancamentos/calculos";
import { etiquetaOuOutros, validarCampos } from "../lancamentos/montarRegisto";
import { totalDaCompra } from "./parcelas";

// Do que a pessoa preenche ao criar uma compra parcelada (a folha «Prestações» do registo rápido)
// ao que se grava em `parcelas/{id}`. É a lógica do ramo `ehParcelada` de `guardar` em
// `layout/RegistroRapido.tsx`, em função pura para a app nativa. A web não a usa: continua com a
// sua cópia (passar a usá-la é um passo à parte). `testes/casosRegisto.ts` prova que as duas dão o
// mesmo pacote.
//
// A parcela guarda o TOTAL e o número de parcelas, nunca uma lista de prestações: cada mês vale a
// divisão do total em cêntimos inteiros, com o resto às primeiras (`valorBaseDaParcela`), por isso a
// soma das prestações dá sempre exatamente o total.

/** Os números de parcelas com botão próprio (o caminho rápido), como na web. */
export const ATALHOS_PARCELAS = [3, 6, 9, 12];
/** O limite da web: o seletor «Outro número» vai de 2x a 36x (3 anos). */
export const MIN_PARCELAS = 2;
export const MAX_PARCELAS = 36;
/** Os números do seletor «Outro número»: de 2 a 36 menos os que já têm botão. */
export const OUTROS_NUMEROS_DE_PARCELAS: number[] = Array.from(
  { length: MAX_PARCELAS - MIN_PARCELAS + 1 },
  (_, i) => i + MIN_PARCELAS,
).filter((n) => !ATALHOS_PARCELAS.includes(n));

export interface EntradaParcelada {
  descricao: string;
  /** Cêntimos, ou null se o campo está vazio. Vale como total ou como valor de cada parcela, conforme `modo`. */
  valor: Cents | null;
  /** A data da primeira parcela: só conta o mês dela. */
  data: IsoDate;
  /** Categoria; vazio cai em «Outros». */
  etiqueta: string;
  /** Cartão ou conta; vazio = não escolhido (obrigatório havendo contas). */
  conta: string;
  opcoes: string[];
  contasCartoes: string[];
  numParcelas: number;
  /** «Sei o valor total» ou «Sei o valor da parcela». */
  modo: "total" | "parcela";
  /** Dia do vencimento (1 a 31) como escrito no campo; vazio = sem dia. */
  diaVencimento: string;
  /** Débito direto: entra na fatura do cartão. */
  debitoDireto: boolean;
  /** Vazio = sem intermediador. */
  intermediador: string;
}

export type ResultadoParcelada =
  { ok: true; dados: Omit<Parcela, "id"> } | { ok: false; erro: string };

/** O débito direto sugerido pelo cartão escolhido: o crédito entra na fatura, o débito não. Vale até
 *  a pessoa tocar no interruptor (a web faz a mesma conta). */
export function debitoDiretoSugerido(conta: string, tipoCartao: Record<string, TipoCartao>) {
  return !!conta && tipoCartao[conta] === "credit";
}

/** Valida e monta a parcela a gravar. `cartao` vazio fica `null` e `intermediador` vazio fica
 *  `undefined` (quem grava tira-o com `semIndefinidos`). A descrição vai como foi escrita, como na
 *  web. Diferenças para a web (que só tem o `required` do HTML e opções fixas no ecrã): a descrição
 *  só com espaços, o valor com fração de cêntimo e a data que não existe são recusados, e o número
 *  de parcelas fora de 2 a 36 também (o seletor da web nunca o deixa escolher). */
export function montarParcelada(e: EntradaParcelada): ResultadoParcelada {
  const v = validarCampos(e);
  if ("erro" in v) return { ok: false, erro: v.erro };
  if (!Number.isInteger(e.numParcelas) || e.numParcelas < MIN_PARCELAS) {
    return { ok: false, erro: "Escolha em quantas parcelas — pelo menos 2." };
  }
  if (e.numParcelas > MAX_PARCELAS) {
    return { ok: false, erro: `No máximo ${MAX_PARCELAS} parcelas.` };
  }
  const dia = e.diaVencimento.trim() === "" ? undefined : Number(e.diaVencimento);
  if (dia !== undefined && (!Number.isInteger(dia) || dia < 1 || dia > 31)) {
    return { ok: false, erro: "Dia do vencimento deve ser entre 1 e 31." };
  }
  return {
    ok: true,
    dados: {
      descricao: e.descricao,
      total: totalDaCompra(v.valor, e.numParcelas, e.modo),
      numParcelas: e.numParcelas,
      primeiroMes: mesDe(e.data),
      diaVencimento: dia,
      categoria: etiquetaOuOutros(e.etiqueta, e.opcoes),
      cartao: e.conta || null,
      autoDebit: e.debitoDireto,
      intermediador: e.intermediador || undefined,
      pagoPorMes: {},
    },
  };
}
