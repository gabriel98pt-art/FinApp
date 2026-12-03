// Prova de paridade de Cartões (fase P5a, só leitura): a MESMA conta fixa e os mesmos números
// esperados correm na página da web (`pages/CartoesParidade.test.tsx`, vitest), no ecrã da app
// nativa (`movel/ecras/EcraCartoes.test.tsx`, jest) e sobre a função pura
// (`utils/cartoes-e-parcelas/quadroCartoes.test.ts`). Os três têm de dar exatamente os mesmos
// números.
//
// Os valores esperados são cêntimos escritos À MÃO, com a soma ao lado. NUNCA se obtêm chamando
// `calcularFatura` ou outra função sob teste. «Hoje» é 15/07/2026.
//
// Como se lê a conta (regras de `utils/cartoes-e-parcelas/fatura.ts` e `contas.ts`):
//  - a fatura do mês F cobra o ciclo do mês civil ANTERIOR (F-1); exceção, desde dez/2026: cartão
//    com fecho e vencimento DEPOIS dele (A: fecha 10, vence 25) cobra o ciclo do próprio mês F;
//  - com dia de fecho, uma compra depois dele pertence ao ciclo do mês seguinte (fecho 10: uma
//    compra a 20/05 entra no ciclo de junho, a 05/06 fica em junho);
//  - sem dia de fecho, a compra fica no mês em que aconteceu;
//  - a despesa de um pagamento de fatura (origem fat), o espelho de uma fixa (origem fixa) e a
//    recarga da frota ficam fora da fatura;
//  - os contadores «Despesas em» e «Receitas em» são do mês civil, por competência;
//  - o saldo de hoje conta tudo o que a conta tem, qualquer que seja o mês mostrado.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type {
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  Parcela,
  Receita,
  Transferencia,
} from "../types";

export const HOJE_CARTOES = "2026-07-15";

const VISA_A = "Visa A";
const MASTER_B = "Mastercard B";
const AMEX_C = "Amex C";
const CONTA_D = "Conta D";
const CONTA_E = "Conta E";

/** O cartão C foi renomeado: o id fica, o nome que se vê é outro. */
export const NOME_DO_C = "Amex Platinum";

// Os pagamentos de fatura guardados no formato novo e, no cartão B de junho, no formato ANTIGO
// (`payments`, valor em euros): o tipo da configuração só conhece o novo, por isso a passagem
// por `unknown`.
const faturasPagas = {
  [MASTER_B]: {
    "2026-06": { payments: [{ val: 120, date: "2026-06-09", from: CONTA_D, dcId: 77 }] },
    "2026-07": { pagamentos: [{ id: "pgB1", data: "2026-07-10", valor: 4000, de: CONTA_D }] },
  },
  [AMEX_C]: {
    "2026-07": {
      pagamentos: [
        { id: "pgC1", data: "2026-07-05", valor: 5000, de: CONTA_D },
        { id: "pgC2", data: "2026-07-12", valor: 3000, de: CONTA_D },
      ],
    },
    "2026-08": { pagamentos: [{ id: "pgC3", data: "2026-07-14", valor: 5000, de: CONTA_D }] },
  },
} as unknown as ConfigConta["faturasPagas"];

export const cfgCartoes: ConfigConta = {
  ...CONFIG_PADRAO,
  contasCartoes: [VISA_A, MASTER_B, AMEX_C, CONTA_D, CONTA_E],
  tipoCartao: {
    [VISA_A]: "credit",
    [MASTER_B]: "credit",
    [AMEX_C]: "credit",
    [CONTA_D]: "debit",
    [CONTA_E]: "debit",
  },
  instituicoes: [{ id: AMEX_C, nome: NOME_DO_C, metodos: [{ id: AMEX_C, tipo: "credito" }] }],
  // A fecha a 10 e vence a 25; B não fecha (o ciclo é o mês civil) e vence a 8; C vence a 20.
  diaFechamentoFatura: { [VISA_A]: 10 },
  diaVencimentoFatura: { [VISA_A]: 25, [MASTER_B]: 8, [AMEX_C]: 20 },
  saldosIniciais: { [CONTA_D]: 100000 },
  // B, julho: o cálculo dá 10000 (ver abaixo) e o utilizador acertou à mão para 11000.
  faturaManual: { [MASTER_B]: { "2026-07": 11000 } },
  faturasPagas,
};

export const despesasCartoes: DespesaCorrente[] = [
  // ---- A (fecha dia 10) ----
  {
    id: "dA1",
    descricao: "Compra",
    valor: 10000,
    data: "2026-05-20",
    categoria: "Compras",
    contaCartao: VISA_A,
  }, // depois do fecho: ciclo de junho
  {
    id: "dA2",
    descricao: "Compra",
    valor: 25000,
    data: "2026-06-05",
    categoria: "Compras",
    contaCartao: VISA_A,
  }, // antes do fecho: ciclo de junho
  {
    id: "dA3",
    descricao: "Compra",
    valor: 8000,
    data: "2026-06-12",
    categoria: "Compras",
    contaCartao: VISA_A,
  }, // depois do fecho: ciclo de julho
  {
    id: "dA4",
    descricao: "Compra",
    valor: 6000,
    data: "2026-07-03",
    categoria: "Compras",
    contaCartao: VISA_A,
  },
  {
    id: "dA5",
    descricao: "Reembolso",
    valor: -2000,
    data: "2026-07-08",
    categoria: "Compras",
    contaCartao: VISA_A,
    origem: "reemb",
  },
  {
    id: "dA6",
    descricao: "Compra",
    valor: 4000,
    data: "2026-07-18",
    categoria: "Compras",
    contaCartao: VISA_A,
  }, // depois do fecho: ciclo de agosto
  {
    id: "dA7",
    descricao: "Compra",
    valor: 5000,
    data: "2026-12-08",
    categoria: "Compras",
    contaCartao: VISA_A,
  }, // ciclo de dezembro
  {
    id: "dA8",
    descricao: "Compra",
    valor: 12000,
    data: "2026-12-20",
    categoria: "Compras",
    contaCartao: VISA_A,
  }, // depois do fecho: ciclo de janeiro de 2027
  // O espelho de uma fixa marcada como paga: fica fora da fatura.
  {
    id: "dA9",
    descricao: "Seguro",
    valor: 3000,
    data: "2026-06-20",
    categoria: "Casa",
    contaCartao: VISA_A,
    origem: "fixa",
    fixaId: "fA",
    fixaMes: "2026-06",
  },
  // ---- B (não fecha) ----
  {
    id: "dB1",
    descricao: "Compra",
    valor: 12000,
    data: "2026-05-14",
    categoria: "Compras",
    contaCartao: MASTER_B,
  },
  {
    id: "dB2",
    descricao: "Compra",
    valor: 7500,
    data: "2026-06-10",
    categoria: "Compras",
    contaCartao: MASTER_B,
  },
  {
    id: "dB3",
    descricao: "Compra",
    valor: 2500,
    data: "2026-06-28",
    categoria: "Compras",
    contaCartao: MASTER_B,
  },
  {
    id: "dB4",
    descricao: "Compra",
    valor: 9000,
    data: "2026-07-09",
    categoria: "Compras",
    contaCartao: MASTER_B,
  },
  {
    id: "dB5",
    descricao: "Compra",
    valor: 6000,
    data: "2026-12-31",
    categoria: "Compras",
    contaCartao: MASTER_B,
  }, // sem fecho fica em dezembro
  {
    id: "dB6",
    descricao: "Compra",
    valor: 3000,
    data: "2027-01-03",
    categoria: "Compras",
    contaCartao: MASTER_B,
  },
  // ---- C ----
  {
    id: "dC1",
    descricao: "Compra",
    valor: 8000,
    data: "2026-06-15",
    categoria: "Compras",
    contaCartao: AMEX_C,
  },
  {
    id: "dC2",
    descricao: "Compra",
    valor: 5000,
    data: "2026-07-02",
    categoria: "Compras",
    contaCartao: AMEX_C,
  },
  // ---- D (débito) ----
  {
    id: "dD1",
    descricao: "Mercado",
    valor: 15000,
    data: "2026-06-20",
    categoria: "Alimentação",
    contaCartao: CONTA_D,
  },
  {
    id: "dD2",
    descricao: "Mercado",
    valor: 28000,
    data: "2026-07-04",
    categoria: "Alimentação",
    contaCartao: CONTA_D,
  },
  {
    id: "dD3",
    descricao: "Jantar",
    valor: 8000,
    data: "2026-07-14",
    categoria: "Alimentação",
    contaCartao: CONTA_D,
  },
  // Os pagamentos das faturas de C saem de D (o dinheiro sai da conta, a fatura não os conta).
  {
    id: "dD4",
    descricao: "Pagamento da fatura",
    valor: 5000,
    data: "2026-07-05",
    categoria: "Cartão de Crédito",
    contaCartao: CONTA_D,
    origem: "fat",
    fatCartao: AMEX_C,
    fatMes: "2026-07",
  },
  {
    id: "dD5",
    descricao: "Pagamento da fatura",
    valor: 3000,
    data: "2026-07-12",
    categoria: "Cartão de Crédito",
    contaCartao: CONTA_D,
    origem: "fat",
    fatCartao: AMEX_C,
    fatMes: "2026-07",
  },
  {
    id: "dD6",
    descricao: "Pagamento da fatura",
    valor: 5000,
    data: "2026-07-14",
    categoria: "Cartão de Crédito",
    contaCartao: CONTA_D,
    origem: "fat",
    fatCartao: AMEX_C,
    fatMes: "2026-08",
  },
];

export const receitasCartoes: Receita[] = [
  // Um crédito no cartão A (cashback): abate a fatura do ciclo (depois do fecho, ciclo de agosto).
  {
    id: "rA1",
    descricao: "Cashback",
    valor: 1500,
    data: "2026-07-12",
    fonte: "Cashback",
    conta: VISA_A,
  },
  {
    id: "rD1",
    descricao: "Salário",
    valor: 200000,
    data: "2026-06-01",
    fonte: "Salário",
    conta: CONTA_D,
  },
  {
    id: "rD2",
    descricao: "Salário",
    valor: 200000,
    data: "2026-07-01",
    fonte: "Salário",
    conta: CONTA_D,
  },
  {
    id: "rD3",
    descricao: "Projeto",
    valor: 45000,
    data: "2026-07-10",
    fonte: "Freelance",
    conta: CONTA_D,
  },
  // O ajuste de reconciliação mexe no saldo mas não conta como receita do mês.
  {
    id: "rD4",
    descricao: "Ajuste",
    valor: 999,
    data: "2026-07-03",
    fonte: "Salário",
    conta: CONTA_D,
    origem: "recon",
  },
];

export const fixasCartoes: DespesaFixa[] = [
  // Fixa no cartão A, sem débito automático: entra em todas as faturas, paga ou não.
  {
    id: "fA",
    descricao: "Seguro",
    valor: 3000,
    categoria: "Casa",
    contaCartao: VISA_A,
    inicio: "2026-01",
    pagoPorMes: { "2026-06": true },
  },
  // Fixa em débito automático na conta D, a vencer a 20: em 15/07 só saíram maio e junho.
  {
    id: "fD",
    descricao: "Ginásio",
    valor: 2000,
    categoria: "Saúde",
    contaCartao: CONTA_D,
    inicio: "2026-05",
    autoDebit: true,
    diaVencimento: 20,
    pagoPorMes: {},
  },
];

export const parcelasCartoes: Parcela[] = [
  // 300,00 em 3 vezes de 100,00 (junho, julho e agosto), em débito automático no cartão A.
  {
    id: "pA",
    descricao: "Telemóvel",
    total: 30000,
    numParcelas: 3,
    primeiroMes: "2026-06",
    categoria: "Compras",
    cartao: VISA_A,
    autoDebit: true,
    pagoPorMes: {},
  },
];

export const transferenciasCartoes: Transferencia[] = [
  { id: "tD1", data: "2026-07-10", de: CONTA_D, para: MASTER_B, valor: 15000 },
];

export const veiculoCartoes: DadosVeiculo = {
  cargas: [
    {
      id: "cA1",
      data: "2026-06-02",
      kwh: 20,
      precoKwh: 225,
      custo: 4500,
      local: "Casa",
      contaCartao: VISA_A,
    },
    // A recarga paga pela frota não é gasto do próprio: fora da fatura e dos contadores.
    {
      id: "cA2",
      data: "2026-06-03",
      kwh: 44,
      precoKwh: 225,
      custo: 9900,
      local: "Posto",
      contaCartao: VISA_A,
      frota: true,
    },
  ],
  despesas: [],
  despesasFixas: [],
  quilometragem: [],
};

// ---------------------------------------------------------------------------------------------
// O que o ecrã tem de mostrar (cêntimos à mão)
// ---------------------------------------------------------------------------------------------

export interface PagamentoEsperado {
  /** «dd/mm». */
  data: string;
  valor: number;
  /** O nome atual da conta de onde saiu. */
  de: string;
}

export interface FaturaEsperada {
  devido: number;
  pago: number;
  falta: number;
  /** A fatura do mês tem o valor acertado à mão. */
  manual: boolean;
  /** O devido da fatura do mês seguinte. */
  seguinte: number;
}

export interface ContaEsperada {
  id: string;
  /** O nome que se vê. */
  nome: string;
  tipo: "credit" | "debit";
  /** O número da lista: o que falta pagar (crédito) ou o saldo de hoje (débito). */
  valor: number;
  /** O selo da folha: «Pago», «Parcial» ou «A pagar». Só no crédito. */
  estado: "Pago" | "Parcial" | "A pagar" | null;
  /** O texto por baixo do nome, na lista. `null`: a conta de débito não tem (a nativa cortou o
   *  «Saldo de hoje» a 28/11/2026; a web, congelada, ainda o mostra). */
  sub: string | null;
  fatura: FaturaEsperada | null;
  pagamentos: PagamentoEsperado[];
  despesas: number;
  receitas: number;
  /** A data de vencimento da fatura do mês; nula sem dia configurado ou sem nada a pagar. */
  vencimento: string | null;
  /** O mês do ciclo que a fatura desta conta cobra, quando difere do do caso («Compras de …»):
   *  os cartões que vencem depois de fechar cobrem, desde dez/2026, o ciclo do próprio mês. */
  ciclo?: string;
}

export interface CasoMesCartoes {
  mes: string;
  /** «julho 2026». */
  rotulo: string;
  /** O mês do ciclo que a fatura cobra. */
  ciclo: string;
  /** O mês da fatura seguinte. */
  rotuloSeguinte: string;
  /** Com «hoje» em julho de 2026, a fatura seguinte está em formação de julho em diante. */
  emFormacao: boolean;
  contas: ContaEsperada[];
}

const SUB_A = "Fatura · fecha dia 10 · vence dia 25";
const SUB_B = "Fatura · vence dia 8";
const SUB_C = "Fatura · vence dia 20";

// O saldo de D, igual em todos os meses (é o de hoje):
//   inicial 100000
//   + receitas 200000 + 200000 + 45000 + 999 (o ajuste entra no saldo) = 445999
//   - despesas 15000 + 28000 + 8000 + 5000 + 3000 + 5000 = 64000
//   - transferência para B 15000
//   - fixa em débito automático: maio e junho já saíram, julho vence a 20 (ainda não): 2 x 2000 = 4000
//   = 100000 + 445999 - 64000 - 15000 - 4000 = 462999
const SALDO_D = 462999;

const contaD = (despesas: number, receitas: number): ContaEsperada => ({
  id: CONTA_D,
  nome: CONTA_D,
  tipo: "debit",
  valor: SALDO_D,
  estado: null,
  sub: null,
  fatura: null,
  pagamentos: [],
  despesas,
  receitas,
  vencimento: null,
});
const contaE: ContaEsperada = {
  id: CONTA_E,
  nome: CONTA_E,
  tipo: "debit",
  valor: 0,
  estado: null,
  sub: null,
  fatura: null,
  pagamentos: [],
  despesas: 0,
  receitas: 0,
  vencimento: null,
};

export const CASOS_CARTOES: CasoMesCartoes[] = [
  {
    mes: "2026-06",
    rotulo: "junho 2026",
    ciclo: "maio 2026",
    rotuloSeguinte: "julho 2026",
    emFormacao: false,
    contas: [
      // A, fatura de junho (ciclo de maio): só a fixa 3000. Seguinte (julho, ciclo de junho):
      //   fixa 3000 + dA1 10000 + dA2 25000 + parcela 10000 + carga 4500 = 52500 (a frota fica fora).
      // Despesas em junho: dA2, dA3, a fixa, a parcela e a carga cA1 = 5.
      {
        id: VISA_A,
        nome: VISA_A,
        tipo: "credit",
        valor: 3000,
        estado: "A pagar",
        sub: SUB_A,
        fatura: { devido: 3000, pago: 0, falta: 3000, manual: false, seguinte: 52500 },
        pagamentos: [],
        despesas: 5,
        receitas: 0,
        vencimento: "2026-06-25",
      },
      // B, junho (ciclo de maio): dB1 12000, pago por inteiro no formato antigo (120 euros).
      // Seguinte (julho): valor acertado à mão, 11000.
      {
        id: MASTER_B,
        nome: MASTER_B,
        tipo: "credit",
        valor: 0,
        estado: "Pago",
        sub: SUB_B,
        fatura: { devido: 12000, pago: 12000, falta: 0, manual: false, seguinte: 11000 },
        pagamentos: [{ data: "09/06", valor: 12000, de: CONTA_D }],
        despesas: 2,
        receitas: 0,
        vencimento: null,
      },
      // C, junho (ciclo de maio): nada. Seguinte (julho, ciclo de junho): dC1 8000.
      {
        id: AMEX_C,
        nome: NOME_DO_C,
        tipo: "credit",
        valor: 0,
        estado: "A pagar",
        sub: SUB_C,
        fatura: { devido: 0, pago: 0, falta: 0, manual: false, seguinte: 8000 },
        pagamentos: [],
        despesas: 1,
        receitas: 0,
        vencimento: null,
      },
      // D em junho: dD1 e a fixa = 2 despesas; o salário = 1 receita.
      contaD(2, 1),
      contaE,
    ],
  },
  {
    mes: "2026-07",
    rotulo: "julho 2026",
    ciclo: "junho 2026",
    rotuloSeguinte: "agosto 2026",
    emFormacao: true,
    contas: [
      // A, julho (ciclo de junho): 52500 (ver acima). Seguinte (agosto, ciclo de julho):
      //   fixa 3000 + dA3 8000 + dA4 6000 + reembolso -2000 + parcela 10000 = 25000.
      // Despesas em julho: dA4, dA5, dA6, a fixa e a parcela = 5; receitas: o cashback = 1.
      {
        id: VISA_A,
        nome: VISA_A,
        tipo: "credit",
        valor: 52500,
        estado: "A pagar",
        sub: SUB_A,
        fatura: { devido: 52500, pago: 0, falta: 52500, manual: false, seguinte: 25000 },
        pagamentos: [],
        despesas: 5,
        receitas: 1,
        vencimento: "2026-07-25",
      },
      // B, julho (ciclo de junho): dB2 7500 + dB3 2500 = 10000, acertado à mão para 11000;
      //   pago 4000, falta 7000 (parcial). Seguinte (agosto, ciclo de julho): dB4 9000.
      // Despesas em julho: dB4 = 1; receitas: a transferência de D para B = 1.
      {
        id: MASTER_B,
        nome: MASTER_B,
        tipo: "credit",
        valor: 7000,
        estado: "Parcial",
        sub: SUB_B,
        fatura: { devido: 11000, pago: 4000, falta: 7000, manual: true, seguinte: 9000 },
        pagamentos: [{ data: "10/07", valor: 4000, de: CONTA_D }],
        despesas: 1,
        receitas: 1,
        vencimento: "2026-07-08",
      },
      // C, julho (ciclo de junho): dC1 8000, pago 5000 + 3000 = 8000. Seguinte (agosto): dC2 5000.
      {
        id: AMEX_C,
        nome: NOME_DO_C,
        tipo: "credit",
        valor: 0,
        estado: "Pago",
        sub: SUB_C,
        fatura: { devido: 8000, pago: 8000, falta: 0, manual: false, seguinte: 5000 },
        pagamentos: [
          { data: "05/07", valor: 5000, de: CONTA_D },
          { data: "12/07", valor: 3000, de: CONTA_D },
        ],
        despesas: 1,
        receitas: 0,
        vencimento: null,
      },
      // D em julho: dD2, dD3, os três pagamentos de fatura, a fixa e a transferência = 7;
      //   receitas: salário e projeto = 2 (o ajuste não conta).
      contaD(7, 2),
      contaE,
    ],
  },
  {
    mes: "2026-08",
    rotulo: "agosto 2026",
    ciclo: "julho 2026",
    rotuloSeguinte: "setembro 2026",
    emFormacao: true,
    contas: [
      // A, agosto: 25000. Seguinte (setembro, ciclo de agosto):
      //   fixa 3000 + dA6 4000 + parcela 10000 - cashback 1500 = 15500.
      // Despesas em agosto: a fixa e a parcela = 2.
      {
        id: VISA_A,
        nome: VISA_A,
        tipo: "credit",
        valor: 25000,
        estado: "A pagar",
        sub: SUB_A,
        fatura: { devido: 25000, pago: 0, falta: 25000, manual: false, seguinte: 15500 },
        pagamentos: [],
        despesas: 2,
        receitas: 0,
        vencimento: "2026-08-25",
      },
      // B, agosto (ciclo de julho): dB4 9000, nada pago. Seguinte (setembro): 0.
      {
        id: MASTER_B,
        nome: MASTER_B,
        tipo: "credit",
        valor: 9000,
        estado: "A pagar",
        sub: SUB_B,
        fatura: { devido: 9000, pago: 0, falta: 9000, manual: false, seguinte: 0 },
        pagamentos: [],
        despesas: 0,
        receitas: 0,
        vencimento: "2026-08-08",
      },
      // C, agosto (ciclo de julho): dC2 5000, pago 5000. Seguinte (setembro): 0.
      {
        id: AMEX_C,
        nome: NOME_DO_C,
        tipo: "credit",
        valor: 0,
        estado: "Pago",
        sub: SUB_C,
        fatura: { devido: 5000, pago: 5000, falta: 0, manual: false, seguinte: 0 },
        pagamentos: [{ data: "14/07", valor: 5000, de: CONTA_D }],
        despesas: 0,
        receitas: 0,
        vencimento: null,
      },
      // D em agosto: só a fixa = 1.
      contaD(1, 0),
      contaE,
    ],
  },
  {
    mes: "2027-01",
    rotulo: "janeiro 2027",
    ciclo: "dezembro 2026",
    rotuloSeguinte: "fevereiro 2027",
    emFormacao: true,
    contas: [
      // A, janeiro de 2027: fecha a 10 e vence a 25 (depois do fecho), por isso, desde dez/2026, a
      //   fatura de janeiro cobre o ciclo de JANEIRO: fixa 3000 + dA8 12000 = 15000 (dA7, de 8/12,
      //   é do ciclo de dezembro, fatura de dezembro). Seguinte (fevereiro, ciclo de fevereiro):
      //   só a fixa 3000. Despesas em janeiro: a fixa = 1.
      {
        id: VISA_A,
        nome: VISA_A,
        tipo: "credit",
        valor: 15000,
        estado: "A pagar",
        sub: SUB_A,
        ciclo: "janeiro 2027",
        fatura: { devido: 15000, pago: 0, falta: 15000, manual: false, seguinte: 3000 },
        pagamentos: [],
        despesas: 1,
        receitas: 0,
        vencimento: "2027-01-25",
      },
      // B, janeiro de 2027 (ciclo de dezembro): dB5 6000. Seguinte (fevereiro): dB6 3000.
      // Despesas em janeiro: dB6 = 1.
      {
        id: MASTER_B,
        nome: MASTER_B,
        tipo: "credit",
        valor: 6000,
        estado: "A pagar",
        sub: SUB_B,
        fatura: { devido: 6000, pago: 0, falta: 6000, manual: false, seguinte: 3000 },
        pagamentos: [],
        despesas: 1,
        receitas: 0,
        vencimento: "2027-01-08",
      },
      // C: nada em janeiro nem em fevereiro.
      {
        id: AMEX_C,
        nome: NOME_DO_C,
        tipo: "credit",
        valor: 0,
        estado: "A pagar",
        sub: SUB_C,
        fatura: { devido: 0, pago: 0, falta: 0, manual: false, seguinte: 0 },
        pagamentos: [],
        despesas: 0,
        receitas: 0,
        vencimento: null,
      },
      contaD(1, 0),
      contaE,
    ],
  },
];
