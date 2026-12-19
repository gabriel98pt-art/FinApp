// Operações de fatura (seção 4.1). Cada operação é um update multi-path
// ATÔMICO no RTDB — o lançamento de pagamento, a lista de pagamentos e as
// parcelas quitadas nunca ficam fora de sincronia entre si.
//
// FORA da caixa de saída da app nativa (`exigirRede`): a lista de pagamentos
// `cfg/faturasPagas/{cartão}/{mês}` grava-se INTEIRA a partir do que o ecrã vê.
// Um pagamento pendente reenviado tarde apagaria da lista o pagamento feito
// entretanto noutro aparelho, e a fatura apareceria por pagar com o dinheiro já
// saído. Pedem rede e a fila vazia, escrevem direto (nunca pela fila) e sem rede recusam com um aviso claro. Na
// web `exigirRede` não faz nada.

import { push, ref, update } from "firebase/database";
import { db } from "./firebase";
import { semIndefinidos } from "./lancamentosService";
import { exigirRede } from "./outbox";
import { useCfgStore } from "../stores/cfgStore";
import { snapshotHistorico } from "../stores/historicoStore";
import type {
  Cents,
  DespesaCorrente,
  IsoDate,
  PagamentoFatura,
  Parcela,
  YearMonth,
} from "../types";
import { hojeIso } from "../utils/lancamentos/calculos";
import { ciclosDaFatura } from "../utils/cartoes-e-parcelas/fatura";
import {
  montarPagamentoFatura,
  type ContextoPagamentoFatura,
} from "../utils/cartoes-e-parcelas/pagamentosFatura";

const raiz = (uid: string) => `users/${uid}/fin_v5`;

export interface ContextoPagamento extends Omit<ContextoPagamentoFatura, "data"> {
  /** Dia em que o pagamento foi mesmo feito. Omitido = hoje, como sempre foi —
   *  quem regista no próprio dia não precisa de mexer nisto. Serve para acertar
   *  pagamentos passados: sem isto, todos ficavam com a data em que foram
   *  registados, e vários acertos no mesmo dia amontoavam-se todos aí. */
  data?: IsoDate;
}

/** Registra um pagamento (parcial ou total).
 *  - Cria o lançamento origem 'fat' (fora dos totais de despesa — a compra já
 *    contou; destino claro: tela Cartões).
 *  - Se o pagamento QUITA a fatura: cada parcela autoDebit do ciclo ainda não
 *    paga é marcada `"fatura"` e ganha o seu lançamento mensal origem 'parc'
 *    normal (sem contaCartao — o dinheiro saiu via fatura), para o dinheiro
 *    da parcela nunca ficar invisível nos totais (bug 2 da seção 4.1). */
export async function pagarFatura(uid: string, ctx: ContextoPagamento) {
  // Primeiro a rede, depois o ponto de desfazer: uma recusa não pode deixar um ponto sem escrita.
  await exigirRede(uid);
  snapshotHistorico();
  // A data do pagamento. As parcelas que a quitação da fatura arrasta ficam com
  // a mesma: saíram no mesmo movimento de dinheiro.
  const { atualizacoes } = montarPagamentoFatura(
    { ...ctx, data: ctx.data ?? hojeIso() },
    () => push(ref(db, `${raiz(uid)}/despesasCorrentes`)).key!,
  );
  await update(ref(db, raiz(uid)), atualizacoes);
}

/** Desfaz, dentro de `atualizacoes`, a quitação que `pagarFatura` arrastou
 *  para as parcelas autoDebit do ciclo: limpa o `pagoPorMes[ciclo] === "fatura"`
 *  e apaga o lançamento espelho (origem 'parc') correspondente. Sem isto, ao
 *  remover ou reabrir um pagamento que tinha quitado a fatura, a parcela
 *  continuava marcada como paga e o lançamento dela ficava para sempre no
 *  extrato — dinheiro "voltado" para a conta que a tela de Parcelas e o
 *  extrato de Transações continuavam a dar como gasto. */
function reverterQuitacaoDeParcelas(
  cartao: string,
  mes: YearMonth,
  parcelas: Parcela[],
  despesas: DespesaCorrente[],
  atualizacoes: Record<string, unknown>,
  diaFechamento?: number,
  diaVencimento?: number,
) {
  for (const ciclo of ciclosDaFatura(mes, diaFechamento, diaVencimento)) {
    const idsQuitadosPelaFatura = new Set(
      parcelas
        .filter((p) => p.cartao === cartao && p.pagoPorMes[ciclo] === "fatura")
        .map((p) => p.id),
    );
    for (const id of idsQuitadosPelaFatura) {
      atualizacoes[`parcelas/${id}/pagoPorMes/${ciclo}`] = null;
    }
    for (const d of despesas) {
      if (
        d.origem === "parc" &&
        d.parcelaMes === ciclo &&
        d.parcelaId &&
        // Os espelhos de pagamentos parciais vão com o pagamento deles.
        !d.fatPagId &&
        idsQuitadosPelaFatura.has(d.parcelaId)
      ) {
        atualizacoes[`despesasCorrentes/${d.id}`] = null;
      }
    }
  }
}

const semDebitoAutomatico = (cartao: string, mes: YearMonth): Record<string, unknown> =>
  useCfgStore.getState().cfg.debitoAutomaticoFatura?.[cartao]
    ? { [`cfg/debitoFalhado/${cartao}/${mes}`]: true }
    : {};

/** Acerta a data e o valor de um pagamento já registado (e o lançamento dele). */
export async function corrigirPagamentoFatura(
  uid: string,
  cartao: string,
  mes: YearMonth,
  id: string,
  novo: { data: IsoDate; valor: Cents },
  pagamentosAtuais: PagamentoFatura[],
  despesas: DespesaCorrente[],
) {
  await exigirRede(uid);
  snapshotHistorico();
  const pagamentos = pagamentosAtuais.map((p) =>
    semIndefinidos(p.id === id ? { ...p, data: novo.data, valor: novo.valor } : p),
  );
  const atualizacoes: Record<string, unknown> = {
    [`cfg/faturasPagas/${cartao}/${mes}`]: { pagamentos },
  };
  if (despesas.some((d) => d.id === id)) {
    atualizacoes[`despesasCorrentes/${id}/data`] = novo.data;
    atualizacoes[`despesasCorrentes/${id}/valor`] = novo.valor;
  }
  for (const d of despesas)
    if (d.fatPagId === id) atualizacoes[`despesasCorrentes/${d.id}/data`] = novo.data;
  await update(ref(db, raiz(uid)), atualizacoes);
}

/** Remove um pagamento (e o lançamento origem 'fat' dele). Se, sem ele, a
 *  fatura deixa de estar quitada, desfaz também a quitação que arrastou nas
 *  parcelas autoDebit do ciclo (ver `reverterQuitacaoDeParcelas`). */
export async function removerPagamentoFatura(
  uid: string,
  cartao: string,
  mes: YearMonth,
  pagamento: PagamentoFatura,
  pagamentosAtuais: PagamentoFatura[],
  devido: Cents,
  parcelas: Parcela[],
  despesas: DespesaCorrente[],
  diaFechamento?: number,
  diaVencimento?: number,
) {
  await exigirRede(uid);
  snapshotHistorico();
  // Sem `undefined` (um pagamento antigo sem `from`): ver `pagarFatura`.
  const restantes = pagamentosAtuais
    .filter((p) => p.id !== pagamento.id)
    .map((p) => semIndefinidos(p));
  const atualizacoes: Record<string, unknown> = {
    [`despesasCorrentes/${pagamento.id}`]: null,
    [`cfg/faturasPagas/${cartao}/${mes}`]: restantes.length ? { pagamentos: restantes } : null,
  };
  for (const d of despesas)
    if (d.fatPagId === pagamento.id) atualizacoes[`despesasCorrentes/${d.id}`] = null;
  // Apagado um pagamento de um cartão em débito automático, este não o volta a registar.
  Object.assign(atualizacoes, semDebitoAutomatico(cartao, mes));
  const aindaQuitada = restantes.reduce((s, p) => s + p.valor - (p.juros ?? 0), 0) >= devido;
  if (!aindaQuitada)
    reverterQuitacaoDeParcelas(
      cartao,
      mes,
      parcelas,
      despesas,
      atualizacoes,
      diaFechamento,
      diaVencimento,
    );
  await update(ref(db, raiz(uid)), atualizacoes);
}

/** Reabre a fatura: remove todos os pagamentos e os lançamentos deles, e
 *  desfaz a quitação que eles arrastaram nas parcelas autoDebit do ciclo. */
export async function reabrirFatura(
  uid: string,
  cartao: string,
  mes: YearMonth,
  pagamentos: PagamentoFatura[],
  parcelas: Parcela[],
  despesas: DespesaCorrente[],
  diaFechamento?: number,
  diaVencimento?: number,
) {
  await exigirRede(uid);
  snapshotHistorico();
  const atualizacoes: Record<string, unknown> = {
    [`cfg/faturasPagas/${cartao}/${mes}`]: null,
  };
  Object.assign(atualizacoes, semDebitoAutomatico(cartao, mes));
  for (const p of pagamentos) atualizacoes[`despesasCorrentes/${p.id}`] = null;
  const ids = new Set(pagamentos.map((p) => p.id));
  for (const d of despesas)
    if (d.fatPagId && ids.has(d.fatPagId)) atualizacoes[`despesasCorrentes/${d.id}`] = null;
  reverterQuitacaoDeParcelas(
    cartao,
    mes,
    parcelas,
    despesas,
    atualizacoes,
    diaFechamento,
    diaVencimento,
  );
  await update(ref(db, raiz(uid)), atualizacoes);
}
