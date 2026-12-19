// Comparar a lista de pagamentos de uma fatura que o ecrã mostrava com a que a conta tem agora. A
// app nativa pede esta prova antes de pagar, apagar um pagamento ou reabrir: a lista grava-se
// inteira, por isso gravá-la a partir de uma lista velha apagaria um pagamento feito entretanto
// noutro aparelho. A ordem conta (é a ordem em que estão guardados); `de` ausente e `undefined`
// são o mesmo (um pagamento do formato antigo pode não ter `from`).

import type {
  Cents,
  DespesaCorrente,
  IsoDate,
  PagamentoFatura,
  Parcela,
  YearMonth,
} from "../../types";
import { semIndefinidos } from "../dados/semIndefinidos";
import { ciclosDaFatura } from "./fatura";
import { chaveDivisao, chavesDivididas, mesesDaParcela, valorDaParcela } from "./parcelas";

export function mesmosPagamentos(a: PagamentoFatura[], b: PagamentoFatura[]): boolean {
  return (
    a.length === b.length &&
    a.every((p, i) => {
      const q = b[i];
      return (
        p.id === q.id &&
        p.data === q.data &&
        p.valor === q.valor &&
        (p.juros ?? 0) === (q.juros ?? 0) &&
        (p.de ?? "") === (q.de ?? "")
      );
    })
  );
}

/** Tudo o que um pagamento de fatura precisa. É o `ContextoPagamento` do serviço, mas com a data
 *  obrigatória: esta função é pura e não sabe qual é «hoje» (`hojeIso` fica com quem chama). */
export interface ContextoPagamentoFatura {
  cartao: string;
  mes: YearMonth;
  /** Valor deste pagamento (parcial ou total). */
  valor: Cents;
  /** Conta/cartão de débito de onde saiu o dinheiro. */
  de: string;
  /** Pagamentos já existentes desta fatura. */
  pagamentosAtuais: PagamentoFatura[];
  /** Devido, para saber se este pagamento quita a fatura. */
  devido: Cents;
  /** Todas as parcelas da conta: dão as em débito automático do ciclo. */
  parcelas: Parcela[];
  /** Lançamentos já gravados: dão os espelhos de pagamentos parciais anteriores, para o que falta
   *  contar na quitação não ser contado duas vezes. */
  despesas?: DespesaCorrente[];
  /** Do valor, quanto foi de juros e encargos identificados (não abate o saldo). */
  juros?: Cents;
  /** Pagamento registado pelo débito automático. */
  automatico?: boolean;
  /** Pagamento confirmado na passagem para a v1.2.0 (sem conta de origem). */
  migracao?: boolean;
  /** Dia em que o pagamento foi feito (também a data das parcelas que ele arrasta). */
  data: IsoDate;
  /** Fecho e vencimento do cartão: com eles se sabe que ciclo esta fatura cobra
   *  (`ciclosDaFatura`). Sem eles, o ciclo é o do mês anterior, como sempre. */
  diaFechamento?: number;
  diaVencimento?: number;
}

export interface PagamentoMontado {
  /** As escritas, relativas a `fin_v5`, pela ordem de sempre: o lançamento do pagamento, a lista de
   *  pagamentos e, por cada parcela do ciclo, a marca «fatura» (se quita) e o seu lançamento. */
  atualizacoes: Record<string, unknown>;
  /** A lista de pagamentos da fatura com este incluído. */
  pagamentos: PagamentoFatura[];
  /** Os lançamentos com os novos (o do pagamento e os espelhos das parcelas). */
  despesas: DespesaCorrente[];
  /** As parcelas, com `pagoPorMes[ciclo] = "fatura"` nas que este pagamento quitou. */
  parcelas: Parcela[];
}

/** Monta, sem rede nem histórico, o que registar um pagamento (parcial ou total) escreve:
 *  - o lançamento `origem: 'fat'` (fora dos totais de despesa: a compra já contou);
 *  - a lista de pagamentos da fatura, com este no fim;
 *  - se QUITA a fatura, cada parcela em débito automático do ciclo ainda por resolver fica marcada
 *    `"fatura"` e ganha o seu lançamento mensal `origem: 'parc'` (o que falta contar), para o
 *    dinheiro da parcela nunca ficar invisível nos totais; se não quita, só a parte proporcional
 *    ao que se pagou, ligada ao pagamento por `fatPagId`.
 *  Os ids pedem-se a `novoId` pela ordem de sempre: primeiro o do lançamento do pagamento, depois
 *  um por cada lançamento de parcela. Devolve também o ESTADO SEGUINTE (lista, lançamentos e
 *  parcelas): para dois pagamentos da mesma fatura seguidos, o segundo parte do estado do
 *  primeiro e não do que o ecrã via. `faturaService.pagarFatura` e a importação usam-na. */
export function montarPagamentoFatura(
  ctx: ContextoPagamentoFatura,
  /** Sem argumento, o id do pagamento; com a parcela e o ciclo, o do lançamento dela. */
  novoId: (daParcela?: string) => string,
): PagamentoMontado {
  const ciclos = ciclosDaFatura(ctx.mes, ctx.diaFechamento, ctx.diaVencimento);
  const atualizacoes: Record<string, unknown> = {};

  const dcId = novoId();
  const lancamentoPagamento: Omit<DespesaCorrente, "id"> = {
    descricao: `Cartão de Crédito ${ctx.cartao}`,
    valor: ctx.valor,
    data: ctx.data,
    categoria: "Cartão de Crédito",
    contaCartao: ctx.de,
    origem: "fat",
    nota: `Ref. ${ctx.mes}`,
    fatCartao: ctx.cartao,
    fatMes: ctx.mes,
  };
  atualizacoes[`despesasCorrentes/${dcId}`] = semIndefinidos(lancamentoPagamento);
  const novasDespesas: DespesaCorrente[] = [{ id: dcId, ...lancamentoPagamento }];

  // Um pagamento antigo sem `from` chega com `de: undefined` e o Firebase recusaria o pacote
  // inteiro: `semIndefinidos` tira a chave.
  const pagamentos = [
    ...ctx.pagamentosAtuais.map((p) => semIndefinidos(p)),
    semIndefinidos<PagamentoFatura>({
      id: dcId,
      data: ctx.data,
      valor: ctx.valor,
      de: ctx.de,
      juros: ctx.juros ? Math.min(ctx.juros, ctx.valor) : undefined,
      automatico: ctx.automatico || undefined,
      migracao: ctx.migracao || undefined,
    }),
  ];
  atualizacoes[`cfg/faturasPagas/${ctx.cartao}/${ctx.mes}`] = { pagamentos };

  // Os juros não abatem o saldo.
  const abatido = [...ctx.pagamentosAtuais, { valor: ctx.valor, juros: ctx.juros }].reduce(
    (s, p) => s + p.valor - Math.min(p.juros ?? 0, p.valor),
    0,
  );
  const restanteApos = ctx.devido - abatido;
  const quita = restanteApos <= 0;
  // As parcelas do cartão neste ciclo que ainda não foram resolvidas pela fatura. O
  // dinheiro delas só aparecia nos totais quando a fatura era quitada; um pagamento parcial já
  // tirou dinheiro da conta e ficava invisível.
  const divididas = chavesDivididas(ctx.parcelas);
  const emAberto = ciclos.flatMap((ciclo) =>
    ctx.parcelas
      .filter(
        (p) =>
          p.cartao === ctx.cartao &&
          mesesDaParcela(p).includes(ciclo) &&
          !divididas.has(chaveDivisao(p.id, ciclo)) &&
          !p.pagoPorMes[ciclo],
      )
      .map((p) => ({ p, ciclo })),
  );
  const jaContado = (p: Parcela, ciclo: YearMonth) =>
    (ctx.despesas ?? [])
      .filter(
        (d) => d.origem === "parc" && d.parcelaId === p.id && d.parcelaMes === ciclo && d.fatPagId,
      )
      .reduce((s, d) => s + d.valor, 0);
  for (const { p, ciclo } of emAberto) {
    const total = valorDaParcela(p, ciclo);
    const falta = Math.max(0, total - jaContado(p, ciclo));
    // Parcial: a parte proporcional ao que se pagou da fatura; quitação: o resto.
    const valor = quita
      ? falta
      : ctx.devido > 0
        ? Math.min(falta, Math.round((total * ctx.valor) / ctx.devido))
        : 0;
    const idx = mesesDaParcela(p).indexOf(ciclo) + 1;
    if (quita) atualizacoes[`parcelas/${p.id}/pagoPorMes/${ciclo}`] = "fatura";
    if (valor <= 0) continue;
    const lancamentoParcela: Omit<DespesaCorrente, "id"> = {
      descricao: p.descricao,
      valor,
      data: ctx.data,
      categoria: p.categoria ?? "Parcelas",
      origem: "parc",
      nota: quita
        ? `${idx}ª de ${p.numParcelas} — via fatura`
        : `${idx}ª de ${p.numParcelas} — pagamento parcial da fatura`,
      parcelaId: p.id,
      parcelaMes: ciclo,
      ...(quita ? {} : { fatPagId: dcId }),
    };
    const parcDcId = novoId(`${p.id}_${ciclo}`);
    atualizacoes[`despesasCorrentes/${parcDcId}`] = semIndefinidos(lancamentoParcela);
    novasDespesas.push({ id: parcDcId, ...lancamentoParcela });
  }

  return {
    atualizacoes,
    pagamentos,
    despesas: [...(ctx.despesas ?? []), ...novasDespesas],
    parcelas: quita
      ? ctx.parcelas.map((p) => ({
          ...p,
          pagoPorMes: {
            ...p.pagoPorMes,
            ...Object.fromEntries(
              emAberto.filter((a) => a.p === p).map((a) => [a.ciclo, "fatura" as const]),
            ),
          },
        }))
      : ctx.parcelas,
  };
}
