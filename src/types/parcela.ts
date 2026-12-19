import type { Cents, Id, YearMonth } from "./common";

/** Compra parcelada (antigo `par`, seção 4.3). Comportamento portado do app
 *  de referência:
 *  - o VALOR de cada mês vem da divisão exata do total em centavos (o resto
 *    vai às primeiras parcelas: 55,99 em 3× → 18,67 + 18,66 + 18,66), a não
 *    ser que haja ajuste manual daquele mês em `overridePorMes`;
 *  - cada mês pago gera um lançamento de despesa vinculado por
 *    `parcelaId`/`parcelaMes` (origem 'parc');
 *  - `autoDebit` + `cartao`: o débito mensal entra no cálculo da fatura
 *    do cartão (seção 4.1). */
export interface Parcela {
  id: Id;
  descricao: string;
  /** Total da compra em centavos. */
  total: Cents;
  numParcelas: number;
  /** Mês da primeira parcela. */
  primeiroMes: YearMonth;
  categoria?: string;
  /** Cartão vinculado (opcional). */
  cartao?: string | null;
  /** Débito automático no cartão: entra no cálculo da fatura. */
  autoDebit?: boolean;
  /** Meses em que o débito automático falhou («Não foi debitado»): ficam em aberto. */
  debitoFalhado?: Record<YearMonth, boolean>;
  /** Ajuste manual do valor de um mês específico. */
  overridePorMes?: Record<YearMonth, Cents>;
  /** Meses já pagos. `true` = pago por fora da fatura (manual/quitação) —
   *  deixa de contar no débito automático das faturas seguintes; `"fatura"` =
   *  quitado pela própria fatura do cartão — continua contando no cálculo,
   *  para o devido histórico não mudar. (Correção do double-charge do app
   *  antigo, mesma família dos bugs da seção 4.1.) */
  pagoPorMes: Record<YearMonth, boolean | "fatura">;
  /** Dia do mês do vencimento (1-31), usado pra marcar no Calendário. Em
   *  débito automático no cartão vale o dia da FATURA — ver
   *  `diaVencimentoEfetivo`. */
  diaVencimento?: number;
  /** Quem intermedia o parcelamento (Klarna, Scalapay…), da lista do usuário.
   *  Opcional: uma parcela sem intermediador é o caso normal. */
  intermediador?: string;
  /** Descrição livre, separada do nome curto em `descricao`. */
  nota?: string;
  /** Esta parcela é a divisão de um mês de outra (prestação paga num cartão
   *  e dividida lá): id da parcela original e o mês dividido. Com os dois, o
   *  mês da original deixa de contar nos gastos, para não contar o mesmo
   *  dinheiro duas vezes (ver `chavesDivididas`). */
  divisaoDeParcela?: Id;
  divisaoDeMes?: YearMonth;
}
