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
import {
  faturaDoCiclo,
  mesDoCiclo,
  pagamentosDaFatura,
} from "@partilhado/utils/cartoes-e-parcelas/fatura";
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

/** O único espelho do mês que se pode dividir: pago com `true`, um só lançamento, sem pagamento
 *  parcial de fatura (`fatPagId`, que pertence a esse pagamento) e num cartão de CRÉDITO. Divide-se
 *  no cartão onde se pagou: noutro, o dinheiro saía de uma conta e a dívida ia para outro cartão.
 *  `null` se não houver. */
function espelhoDivisivel(
  p: Parcela,
  mes: YearMonth,
  despesas: DespesaCorrente[],
  tipoCartao: ConfigConta["tipoCartao"],
): DespesaCorrente | null {
  if (p.pagoPorMes[mes] !== true) return null;
  const espelhos = espelhosDoMes(p, mes, despesas);
  if (espelhos.length !== 1 || espelhos[0].fatPagId) return null;
  const cartao = espelhos[0].contaCartao;
  return cartao && tipoCartao[cartao] === "credit" ? espelhos[0] : null;
}

/** O mês que «Dividir no cartão» divide: o último do plano pago à mão (`true`) com um cartão de
 *  crédito, com o seu lançamento e ainda não dividido. Uma fatia não se divide. `null` se não houver
 *  (um mês pago por uma conta à ordem paga-se primeiro com o cartão: «Cartão deste pagamento»). */
export function mesParaDividir(
  p: Parcela,
  parcelas: Parcela[],
  despesas: DespesaCorrente[],
  tipoCartao: ConfigConta["tipoCartao"],
): YearMonth | null {
  if (ehFatia(p)) return null;
  const divididos = chavesDivididas(parcelas);
  const meses = [...mesesDaParcela(p)].reverse();
  return (
    meses.find(
      (m) =>
        !divididos.has(chaveDivisao(p.id, m)) &&
        espelhoDivisivel(p, m, despesas, tipoCartao) !== null,
    ) ?? null
  );
}

/** Este mês da original está dividido (algum dos pares das fatias aponta para ele). */
export const mesDividido = (p: Parcela, mes: YearMonth, parcelas: Parcela[]): boolean =>
  chavesDivididas(parcelas).has(chaveDivisao(p.id, mes));

export interface EntradaDivisao {
  original: Parcela;
  mes: YearMonth;
  /** Tem de ser o cartão do lançamento do mês (a folha não deixa escolher outro). */
  cartao: string;
  vezes: number;
  valorCada: Cents | null;
  primeiroMes: YearMonth;
}

export interface ContaDaDivisao {
  parcelas: Parcela[];
  despesas: DespesaCorrente[];
  tipoCartao: ConfigConta["tipoCartao"];
  /** O mês de hoje: a primeira fatia não pode ser num mês que já passou. */
  mesAtual: YearMonth;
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
  const espelho = espelhoDivisivel(p, mes, conta.despesas, conta.tipoCartao);
  if (!espelho) {
    return {
      ok: false,
      erro: "Só se divide um mês já pago com um cartão de crédito, com o seu lançamento.",
    };
  }
  if (e.cartao !== espelho.contaCartao) {
    return { ok: false, erro: "Divide-se no cartão com que este mês foi pago." };
  }
  if (!Number.isInteger(e.vezes) || e.vezes < 2 || e.vezes > MAX_FATIAS) {
    return { ok: false, erro: `Divida em 2 a ${MAX_FATIAS} vezes.` };
  }
  if (e.valorCada === null || !Number.isInteger(e.valorCada) || e.valorCada <= 0) {
    return { ok: false, erro: "Escreva o valor de cada vez." };
  }
  if (!MES_VALIDO.test(e.primeiroMes)) return { ok: false, erro: "Escolha o primeiro mês." };
  if (e.primeiroMes < conta.mesAtual) {
    return { ok: false, erro: "O primeiro mês já passou. Escolha este mês ou um dos seguintes." };
  }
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

/** Os valores com que a folha abre: o cartão do lançamento (fixo), 3 vezes, o valor do mês dividido
 *  por 3 (arredondado para cima) e o mês seguinte ao dividido, ou o de hoje se esse já passou. */
export function valoresIniciaisDaDivisao(
  espelho: DespesaCorrente,
  mes: YearMonth,
  mesAtual: YearMonth,
): { cartao: string; vezes: number; valorCada: Cents; primeiroMes: YearMonth } {
  const seguinte = somarMeses(mes, 1);
  return {
    cartao: espelho.contaCartao ?? "",
    vezes: 3,
    valorCada: Math.ceil(espelho.valor / 3),
    primeiroMes: seguinte < mesAtual ? mesAtual : seguinte,
  };
}

/** O espelho perde o cartão: se a fatura do ciclo dele nesse cartão já tem pagamentos, ela passa a
 *  dever menos e pode mostrar pago a mais. Devolve o cartão e o mês da fatura, ou `null`. */
export function faturaJaComPagamentos(
  espelho: DespesaCorrente,
  cfg: Pick<ConfigConta, "faturasPagas" | "diaFechamentoFatura" | "diaVencimentoFatura">,
): { cartao: string; mesFatura: YearMonth } | null {
  const cartao = espelho.contaCartao;
  if (!cartao) return null;
  const fecho = cfg.diaFechamentoFatura?.[cartao];
  // `null`: o ciclo não cai em fatura nenhuma (ver `faturaDoCiclo`), por isso não há pagamentos a estragar.
  const mesFatura = faturaDoCiclo(
    mesDoCiclo(espelho.data, fecho),
    fecho,
    cfg.diaVencimentoFatura?.[cartao],
  );
  if (mesFatura === null) return null;
  return pagamentosDaFatura(cfg.faturasPagas?.[cartao]?.[mesFatura]).length > 0
    ? { cartao, mesFatura }
    : null;
}

type ContaDaFatia = { parcelas: Parcela[]; despesas: DespesaCorrente[] };

const algumMesPago = (fatia: Parcela, mesRef: YearMonth, hoje: IsoDate) =>
  mesesDaParcela(fatia).some((m) => estaEfetivamentePaga(fatia, m, mesRef, hoje));

/** O pacote que tira a fatia: apaga-a e devolve ao lançamento do mês dividido o cartão onde se
 *  dividiu (é onde o mês foi pago). Se a original já não existe, o lançamento solta-se também dela
 *  e passa a despesa normal nesse cartão, que conta uma vez (ligado a uma parcela que não existe,
 *  saía dos gastos e de todas as faturas). Os lançamentos da própria fatia (um «Pagar tudo») soltam-
 *  se como em `excluirParcela`. `devolverCartao` falso (fatia com meses pagos): o lançamento solta-se
 *  sem cartão, porque esses meses já entraram nas faturas e devolvê-lo contava setembro a dobrar e
 *  reabria uma fatura paga. */
function pacoteSemFatia(
  fatia: Parcela,
  conta: ContaDaFatia,
  devolverCartao = true,
): Record<string, unknown> {
  const patch: Record<string, unknown> = { [`parcelas/${fatia.id}`]: null };
  const soltar = (id: Id) => {
    patch[`despesasCorrentes/${id}/origem`] = null;
    patch[`despesasCorrentes/${id}/parcelaId`] = null;
    patch[`despesasCorrentes/${id}/parcelaMes`] = null;
  };
  const originalExiste = conta.parcelas.some((p) => p.id === fatia.divisaoDeParcela);
  for (const d of conta.despesas) {
    if (d.origem !== "parc") continue;
    if (d.parcelaId === fatia.id) soltar(d.id);
    else if (
      d.parcelaId === fatia.divisaoDeParcela &&
      d.parcelaMes === fatia.divisaoDeMes &&
      !d.fatPagId
    ) {
      if (devolverCartao) patch[`despesasCorrentes/${d.id}/contaCartao`] = fatia.cartao ?? null;
      if (!originalExiste) soltar(d.id);
    }
  }
  return patch;
}

/** Desfazer a divisão: só enquanto nenhum mês da fatia está pago (marcado ou já cobrado em débito
 *  direto), porque esses já entraram numa fatura. Ver `pacoteSemFatia`; um só pacote. */
export function montarDesfazerDivisao(
  fatia: Parcela,
  conta: ContaDaFatia,
  mesRef: YearMonth,
  hoje: IsoDate,
): { ok: true; patch: Record<string, unknown> } | { ok: false; erro: string } {
  if (!ehFatia(fatia)) return { ok: false, erro: "Esta parcela não é uma divisão." };
  if (algumMesPago(fatia, mesRef, hoje)) {
    return { ok: false, erro: "Já há meses pagos desta divisão: não se pode desfazer." };
  }
  return { ok: true, patch: pacoteSemFatia(fatia, conta) };
}

/** «Desfazer divisão» oferece-se numa fatia sem meses pagos. */
export const podeDesfazerDivisao = (
  fatia: Parcela,
  conta: ContaDaFatia,
  mesRef: YearMonth,
  hoje: IsoDate,
): boolean => montarDesfazerDivisao(fatia, conta, mesRef, hoje).ok;

/** O que acontece ao apagar uma parcela que é fatia:
 *  - `desfaz`: sem meses pagos, é o mesmo que «Desfazer divisão» (o cartão volta ao lançamento);
 *  - `solta`: a original já não existe e a fatia não tem meses pagos: o lançamento volta ao cartão
 *    como despesa normal;
 *  - `soltaSemCartao`: a original já não existe e a fatia tem meses pagos: o lançamento fica despesa
 *    normal sem cartão (o cartão já cobrou as fatias pagas);
 *  - `volta`: há meses pagos e a original existe: apaga-se como qualquer parcela
 *    (`excluirParcela`) e o mês da original volta a contar nos gastos.
 *  `patch` é o pacote a gravar nos dois primeiros casos; `null` no último. `null` se não é fatia. */
export function montarApagarFatia(
  fatia: Parcela,
  conta: ContaDaFatia,
  mesRef: YearMonth,
  hoje: IsoDate,
):
  | { efeito: "desfaz" | "solta" | "soltaSemCartao"; patch: Record<string, unknown> }
  | { efeito: "volta"; patch: null }
  | null {
  if (!ehFatia(fatia)) return null;
  const pagos = algumMesPago(fatia, mesRef, hoje);
  if (!conta.parcelas.some((p) => p.id === fatia.divisaoDeParcela)) {
    return pagos
      ? { efeito: "soltaSemCartao", patch: pacoteSemFatia(fatia, conta, false) }
      : { efeito: "solta", patch: pacoteSemFatia(fatia, conta) };
  }
  if (!pagos) {
    return { efeito: "desfaz", patch: pacoteSemFatia(fatia, conta) };
  }
  return { efeito: "volta", patch: null };
}
