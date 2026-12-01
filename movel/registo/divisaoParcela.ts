// Dividir no cartão um mês já pago de uma parcela (plano `docs/planos/dividir-prestacao-no-cartao.md`):
// paga-se a prestação com um cartão de crédito e divide-se lá em várias fatias, com juros. Funções
// puras: o que se oferece, a validação e o pacote a gravar (um só `gravarPatch`, em
// `registarParcelas.ts`). A fatia é uma parcela nova em débito direto no cartão, ligada ao mês da
// original por `divisaoDeParcela`/`divisaoDeMes`; o espelho desse mês perde o cartão, para a fatura
// não contar o dinheiro duas vezes (as fatias já lá estão).
import type {
  Cents,
  ConfigConta,
  DespesaCorrente,
  Id,
  IsoDate,
  Parcela,
  YearMonth,
} from "@partilhado/types";
import { espelhosDoMes } from "@partilhado/utils/cartoes-e-parcelas/acoesParcela";
import { mesDoCiclo, pagamentosDaFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import {
  chaveDivisao,
  chavesDivididas,
  estaEfetivamentePaga,
  mesesDaParcela,
} from "@partilhado/utils/cartoes-e-parcelas/parcelas";
import { nomeDoMes, somarMeses } from "@partilhado/utils/lancamentos/calculos";

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MAX_FATIAS = 120;

/** A parcela é uma fatia (a divisão de um mês de outra), com a ligação válida. */
export const ehFatia = (p: Parcela): boolean => chavesDivididas([p]).size > 0;

/** O único espelho do mês que se pode tirar do cartão: pago com `true`, um só lançamento e sem
 *  pagamento parcial de fatura (`fatPagId`), que pertence a esse pagamento. `null` se não houver. */
function espelhoDivisivel(
  p: Parcela,
  mes: YearMonth,
  despesas: DespesaCorrente[],
): DespesaCorrente | null {
  if (p.pagoPorMes[mes] !== true) return null;
  const espelhos = espelhosDoMes(p, mes, despesas);
  return espelhos.length === 1 && !espelhos[0].fatPagId ? espelhos[0] : null;
}

/** O mês que «Dividir no cartão» divide: o último do plano pago à mão (`true`), com o seu lançamento
 *  e ainda não dividido. Uma fatia não se divide. `null` se não houver. */
export function mesParaDividir(
  p: Parcela,
  parcelas: Parcela[],
  despesas: DespesaCorrente[],
): YearMonth | null {
  if (ehFatia(p)) return null;
  const divididos = chavesDivididas(parcelas);
  const meses = [...mesesDaParcela(p)].reverse();
  return (
    meses.find(
      (m) => !divididos.has(chaveDivisao(p.id, m)) && espelhoDivisivel(p, m, despesas) !== null,
    ) ?? null
  );
}

/** Este mês da original está dividido (algum dos pares das fatias aponta para ele). */
export const mesDividido = (p: Parcela, mes: YearMonth, parcelas: Parcela[]): boolean =>
  chavesDivididas(parcelas).has(chaveDivisao(p.id, mes));

export interface EntradaDivisao {
  original: Parcela;
  mes: YearMonth;
  cartao: string;
  vezes: number;
  valorCada: Cents | null;
  primeiroMes: YearMonth;
}

export interface ContaDaDivisao {
  parcelas: Parcela[];
  despesas: DespesaCorrente[];
  tipoCartao: ConfigConta["tipoCartao"];
}

export type ResultadoDivisao =
  | { ok: true; fatia: Parcela; espelho: DespesaCorrente; patch: Record<string, unknown> }
  | { ok: false; erro: string };

/** Valida e monta a divisão. A fatia herda a categoria da original (qualquer compra tem categoria)
 *  e o total é o valor de cada vezes o número de fatias, sem resto. */
export function montarDivisao(
  e: EntradaDivisao,
  conta: ContaDaDivisao,
  idNovo: Id,
): ResultadoDivisao {
  const { original: p, mes } = e;
  if (ehFatia(p)) return { ok: false, erro: "Esta parcela já é a divisão de outra." };
  if (mesDividido(p, mes, conta.parcelas)) return { ok: false, erro: "Este mês já está dividido." };
  const espelho = espelhoDivisivel(p, mes, conta.despesas);
  if (!espelho) return { ok: false, erro: "Só se divide um mês já pago, com o seu lançamento." };
  if (conta.tipoCartao[e.cartao] !== "credit") {
    return { ok: false, erro: "Escolha um cartão de crédito." };
  }
  if (!Number.isInteger(e.vezes) || e.vezes < 2 || e.vezes > MAX_FATIAS) {
    return { ok: false, erro: `Divida em 2 a ${MAX_FATIAS} vezes.` };
  }
  if (e.valorCada === null || !Number.isInteger(e.valorCada) || e.valorCada <= 0) {
    return { ok: false, erro: "Escreva o valor de cada vez." };
  }
  if (!MES_VALIDO.test(e.primeiroMes)) return { ok: false, erro: "Escolha o primeiro mês." };
  const fatia: Parcela = {
    id: idNovo,
    descricao: `${p.descricao} parcela ${nomeDoMes(mes)}`,
    total: e.valorCada * e.vezes,
    numParcelas: e.vezes,
    primeiroMes: e.primeiroMes,
    categoria: p.categoria ?? "Parcelas",
    cartao: e.cartao,
    autoDebit: true,
    pagoPorMes: {},
    divisaoDeParcela: p.id,
    divisaoDeMes: mes,
  };
  return {
    ok: true,
    fatia,
    espelho,
    patch: {
      [`parcelas/${idNovo}`]: fatia,
      [`despesasCorrentes/${espelho.id}/contaCartao`]: null,
    },
  };
}

/** O que a folha mostra antes de dividir: «3 × 61,72 € = 185,16 € · juros 3,13 €». Os juros são o
 *  total das fatias menos o que o mês custou; nunca negativos. */
export function resumoDaDivisao(
  vezes: number,
  valorCada: Cents | null,
  valorDoMes: Cents,
): { total: Cents; juros: Cents } | null {
  if (!Number.isInteger(vezes) || vezes < 2 || valorCada === null || valorCada <= 0) return null;
  const total = valorCada * vezes;
  return { total, juros: Math.max(0, total - valorDoMes) };
}

/** Os valores com que a folha abre: o cartão do espelho se for de crédito (senão o primeiro de
 *  crédito), 3 vezes, o valor do mês dividido por 3 (arredondado para cima) e o mês seguinte. */
export function valoresIniciaisDaDivisao(
  espelho: DespesaCorrente,
  mes: YearMonth,
  cfg: Pick<ConfigConta, "contasCartoes" | "tipoCartao">,
): { cartao: string; vezes: number; valorCada: Cents; primeiroMes: YearMonth } {
  const creditos = cfg.contasCartoes.filter((c) => cfg.tipoCartao[c] === "credit");
  const doEspelho = espelho.contaCartao;
  const cartao = doEspelho && creditos.includes(doEspelho) ? doEspelho : (creditos[0] ?? "");
  return {
    cartao,
    vezes: 3,
    valorCada: Math.ceil(espelho.valor / 3),
    primeiroMes: somarMeses(mes, 1),
  };
}

/** O espelho perde o cartão: se a fatura do ciclo dele nesse cartão já tem pagamentos, ela passa a
 *  dever menos e pode mostrar pago a mais. Devolve o cartão e o mês da fatura, ou `null`. */
export function faturaJaComPagamentos(
  espelho: DespesaCorrente,
  cfg: Pick<ConfigConta, "faturasPagas" | "diaFechamentoFatura">,
): { cartao: string; mesFatura: YearMonth } | null {
  const cartao = espelho.contaCartao;
  if (!cartao) return null;
  const mesFatura = somarMeses(mesDoCiclo(espelho.data, cfg.diaFechamentoFatura?.[cartao]), 1);
  return pagamentosDaFatura(cfg.faturasPagas?.[cartao]?.[mesFatura]).length > 0
    ? { cartao, mesFatura }
    : null;
}

/** Desfazer a divisão: só enquanto nenhum mês da fatia está pago (marcado ou já cobrado em débito
 *  direto), porque esses já entraram numa fatura. Apaga a fatia e devolve ao espelho o cartão que
 *  `pagarMesParcela` lhe daria por omissão, num só pacote. */
export function montarDesfazerDivisao(
  fatia: Parcela,
  conta: { parcelas: Parcela[]; despesas: DespesaCorrente[] },
  mesRef: YearMonth,
  hoje: IsoDate,
): { ok: true; patch: Record<string, unknown> } | { ok: false; erro: string } {
  if (!ehFatia(fatia)) return { ok: false, erro: "Esta parcela não é uma divisão." };
  if (mesesDaParcela(fatia).some((m) => estaEfetivamentePaga(fatia, m, mesRef, hoje))) {
    return { ok: false, erro: "Já há meses pagos desta divisão: não se pode desfazer." };
  }
  const original = conta.parcelas.find((p) => p.id === fatia.divisaoDeParcela);
  if (!original) return { ok: false, erro: "A parcela original já não existe." };
  const patch: Record<string, unknown> = { [`parcelas/${fatia.id}`]: null };
  const mes = fatia.divisaoDeMes as YearMonth;
  const porOmissao = original.autoDebit ? null : (original.cartao ?? null);
  for (const d of espelhosDoMes(original, mes, conta.despesas).filter((x) => !x.fatPagId)) {
    patch[`despesasCorrentes/${d.id}/contaCartao`] = porOmissao;
  }
  return { ok: true, patch };
}

/** «Desfazer divisão» oferece-se numa fatia sem meses pagos e com a original ainda na conta. */
export const podeDesfazerDivisao = (
  fatia: Parcela,
  conta: { parcelas: Parcela[]; despesas: DespesaCorrente[] },
  mesRef: YearMonth,
  hoje: IsoDate,
): boolean => montarDesfazerDivisao(fatia, conta, mesRef, hoje).ok;
