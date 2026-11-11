import type { Cents, Parcela, TipoCartao, YearMonth } from "../../types";
import { mesesDaParcela } from "./parcelas";

// Do que a pessoa preenche ao EDITAR uma parcela (a folha «Editar parcela» de `FormParcela` em
// `pages/Parcelas.tsx`) ao registo inteiro que se grava em `parcelas/{id}`. É a lógica de `guardar`
// ali, em função pura para a app nativa. A web não a usa: continua com a sua cópia (passar a usá-la
// é um passo à parte). `testes/casosParcelasEscrita.ts` prova que as duas dão o mesmo pacote.
//
// O registo é gravado INTEIRO (`{ ...editando, ...campos }`, como na web): o que o formulário não
// mostra (`pagoPorMes`, `overridePorMes`) mantém-se tal e qual. Mudar o total, o número de parcelas
// ou o primeiro mês de uma parcela com meses pagos NÃO mexe nos lançamentos desses meses nem
// reconcilia as marcas de pago (igual à web): um mês pago que fica fora do novo plano continua
// marcado, e um lançamento já criado mantém o valor com que foi pago.

/** O que a web aceita no campo «Nº parcelas» (`min` e `max` do campo). */
export const MIN_PARCELAS_EDICAO = 1;
export const MAX_PARCELAS_EDICAO = 120;

export interface EntradaEdicaoParcela {
  descricao: string;
  /** Cêntimos, ou null se o campo está vazio. */
  total: Cents | null;
  /** Como escrito no campo. */
  numParcelas: string;
  primeiroMes: YearMonth;
  /** Dia do vencimento (1 a 31) como escrito; vazio = sem dia. */
  diaVencimento: string;
  /** Vazio cai em «Parcelas». */
  categoria: string;
  /** Vazio = sem cartão. */
  cartao: string;
  /** Vazio = sem serviço de prestações. */
  intermediador: string;
  debitoDireto: boolean;
  tipoCartao: Record<string, TipoCartao>;
}

export type ResultadoEdicaoParcela = { ok: true; parcela: Parcela } | { ok: false; erro: string };

/** Os campos da folha ao abrir: o que a parcela guarda. Uma parcela antiga pode ter a descrição E a
 *  nota gravadas — juntas ficam à vista e editáveis (a web faz o mesmo), e ao guardar a nota sai. */
export function camposDaEdicao(p: Parcela): Omit<EntradaEdicaoParcela, "tipoCartao"> {
  return {
    descricao: [p.descricao, p.nota].filter(Boolean).join(" · "),
    total: p.total,
    numParcelas: String(p.numParcelas),
    primeiroMes: p.primeiroMes,
    diaVencimento: p.diaVencimento ? String(p.diaVencimento) : "",
    categoria: p.categoria ?? "",
    cartao: p.cartao ?? "",
    intermediador: p.intermediador ?? "",
    debitoDireto: Boolean(p.autoDebit),
  };
}

/** Valida e monta a parcela a gravar. Diferenças para a web (que só tem o `required`, o `min` e o
 *  `max` do HTML e a mensagem de três campos): a descrição só com espaços, o total com fração de
 *  cêntimo, o número de parcelas que não é inteiro ou passa de 120 e um primeiro mês que não existe
 *  são recusados com uma frase. O débito direto só vale num cartão de crédito. */
export function montarEdicaoParcela(
  editando: Parcela,
  e: EntradaEdicaoParcela,
): ResultadoEdicaoParcela {
  if (e.descricao.trim() === "") return { ok: false, erro: "Escreva uma descrição." };
  if (e.total === null || !Number.isInteger(e.total) || e.total <= 0) {
    return { ok: false, erro: "Valor total inválido." };
  }
  const texto = e.numParcelas.trim();
  const numParcelas = /^\d+$/.test(texto) ? Number(texto) : NaN;
  if (!Number.isInteger(numParcelas) || numParcelas < MIN_PARCELAS_EDICAO) {
    return { ok: false, erro: "Nº de parcelas inválido." };
  }
  if (numParcelas > MAX_PARCELAS_EDICAO) {
    return { ok: false, erro: `No máximo ${MAX_PARCELAS_EDICAO} parcelas.` };
  }
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(e.primeiroMes)) {
    return { ok: false, erro: "Escolha o primeiro mês." };
  }
  const dia = e.diaVencimento.trim() === "" ? undefined : Number(e.diaVencimento);
  if (dia !== undefined && (!Number.isInteger(dia) || dia < 1 || dia > 31)) {
    return { ok: false, erro: "Dia do vencimento deve ser entre 1 e 31." };
  }
  const cartaoCredito = e.tipoCartao[e.cartao] === "credit";
  return {
    ok: true,
    parcela: {
      ...editando,
      descricao: e.descricao.trim(),
      // A nota antiga já entrou no campo da descrição ao abrir: apagá-la aqui não perde nada.
      nota: undefined,
      total: e.total,
      numParcelas,
      primeiroMes: e.primeiroMes,
      diaVencimento: dia,
      categoria: e.categoria || "Parcelas",
      cartao: e.cartao || null,
      intermediador: e.intermediador || undefined,
      autoDebit: cartaoCredito && e.debitoDireto,
    },
  };
}

export interface MesesPagosAfetados {
  /** Meses pagos que o plano novo deixa de fora: o lançamento deles deixa de aparecer no extrato e
   *  nos totais do mês. */
  fora: YearMonth[];
  /** Meses pagos que ficam dentro do plano mas com outro número de parcela (mudou o primeiro mês). */
  deslocados: YearMonth[];
}

/** O que a edição faz aos meses JÁ PAGOS (a web não reconcilia nada, ver o cabeçalho): quais ficam
 *  fora do plano novo e quais mudam de número. A nativa pede confirmação antes de gravar se houver
 *  algum. `depois` é a parcela de `montarEdicaoParcela`. */
export function mesesPagosAfetados(antes: Parcela, depois: Parcela): MesesPagosAfetados {
  const pagos = Object.keys(antes.pagoPorMes)
    .filter((m) => Boolean(antes.pagoPorMes[m]))
    .sort();
  const noPlano = new Set(mesesDaParcela(depois));
  const fora = pagos.filter((m) => !noPlano.has(m));
  const deslocados =
    antes.primeiroMes === depois.primeiroMes ? [] : pagos.filter((m) => noPlano.has(m));
  return { fora, deslocados };
}
