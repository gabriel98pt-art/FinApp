// Prova de paridade da ESCRITA das faturas (fase P5d): o que uma pessoa faz na folha de uma conta de
// Cartões (pagar a fatura, apagar um pagamento, reabrir, acertar o valor à mão, ajustar o saldo) e o
// pacote que chega ao ponto de escrita. Os mesmos casos correm em três sítios e têm de dar o MESMO
// pacote, byte a byte (`canonico`, chaves por ordem):
//  - na página da web de verdade (`pages/FaturasParidade.test.tsx`, vitest, serviços a sério e só o
//    ponto de escrita simulado);
//  - no ecrã da app nativa (`movel/ecras/EcraCartoesEscrita.test.tsx`, jest, também com os serviços a
//    sério);
//  - sobre os serviços e a lógica pura (`services/faturasEscrita.test.ts`), que confere ainda o
//    ESTADO FINAL: aplica o pacote à conta e recalcula a fatura, as marcas e o saldo.
//
// A conta é a de `casosCartoes.ts` («hoje» é 15/07/2026) com os ajustes de cada caso. Cada pacote
// esperado está escrito À MÃO, caminho a caminho, com a conta nos comentários, em CÊNTIMOS: nunca se
// obtém chamando as funções sob teste. O `push` do Firebase é simulado com ids que se contam desde
// 1 (`ID_1`, `ID_2`...), pela ordem em que o serviço os pede: primeiro o do lançamento do pagamento,
// depois o de cada lançamento de parcela arrastado.
//
// Como se pagam as parcelas em débito direto (regras de `services/faturaService.ts`):
//  - um pagamento que QUITA a fatura marca cada parcela do ciclo com `"fatura"` e cria o lançamento
//    dela com o que falta contar (o total do mês menos o que os pagamentos parciais já contaram);
//  - um pagamento parcial cria só o lançamento proporcional (total × valor pago ÷ devido,
//    arredondado), ligado ao pagamento por `fatPagId`, e não marca nada.

import type {
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  Parcela,
  Receita,
  Transferencia,
} from "../types";
import {
  cfgCartoes,
  despesasCartoes,
  fixasCartoes,
  parcelasCartoes,
  receitasCartoes,
  transferenciasCartoes,
  veiculoCartoes,
} from "./casosCartoes";

export const HOJE_FATURAS = "2026-07-15";

// ---------------------------------------------------------------------------------------------
// A conta
// ---------------------------------------------------------------------------------------------

/** O que muda na conta de `casosCartoes` para um caso. */
export interface AjusteDeConta {
  /** Substitui a entrada de pagamentos de um cartão num mês (no formato novo ou nos antigos). */
  faturasPagas?: { cartao: string; mes: string; entrada: unknown }[];
  /** Compras parceladas a mais. */
  parcelas?: Parcela[];
  /** Marcas de pago de parcelas que já existem. */
  marcas?: { parcela: string; mes: string; valor: boolean | "fatura" }[];
  /** Lançamentos a mais. */
  despesas?: DespesaCorrente[];
}

export interface ContaFaturas {
  cfg: ConfigConta;
  despesas: DespesaCorrente[];
  despesasFixas: DespesaFixa[];
  receitas: Receita[];
  transferencias: Transferencia[];
  parcelas: Parcela[];
  veiculo: DadosVeiculo;
}

/** A conta de um caso: a de `casosCartoes` mais o ajuste. Devolve cópias (os testes escrevem nelas). */
export function contaDoCaso(ajuste: AjusteDeConta = {}): ContaFaturas {
  const cfg = structuredClone(cfgCartoes);
  for (const f of ajuste.faturasPagas ?? []) {
    const pagas = (cfg.faturasPagas ?? {}) as Record<string, Record<string, unknown>>;
    pagas[f.cartao] = { ...pagas[f.cartao], [f.mes]: structuredClone(f.entrada) };
    cfg.faturasPagas = pagas as ConfigConta["faturasPagas"];
  }
  const parcelas = [...structuredClone(parcelasCartoes), ...structuredClone(ajuste.parcelas ?? [])];
  for (const m of ajuste.marcas ?? []) {
    const p = parcelas.find((x) => x.id === m.parcela);
    if (p) p.pagoPorMes[m.mes] = m.valor;
  }
  return {
    cfg,
    despesas: [...structuredClone(despesasCartoes), ...structuredClone(ajuste.despesas ?? [])],
    despesasFixas: structuredClone(fixasCartoes),
    receitas: structuredClone(receitasCartoes),
    transferencias: structuredClone(transferenciasCartoes),
    parcelas,
    veiculo: structuredClone(veiculoCartoes),
  };
}

const VISA_A = "Visa A";
const MASTER_B = "Mastercard B";
const AMEX_C = "Amex C";
const CONTA_D = "Conta D";
const CONTA_E = "Conta E";

// Visa A, julho de 2026 (ciclo de junho): 52500 = fixa 3000 + dA1 10000 + dA2 25000 + a prestação
// de junho do Telemóvel (pA, 300,00 em 3 x, em débito direto) 10000 + a carga cA1 4500. Nada pago.
// Mastercard B, julho: dB2 7500 + dB3 2500 = 10000, acertado à mão para 11000; pago 4000 (pgB1).

/** Um pagamento e o lançamento dele, como o serviço os grava. */
const lancamentoPagamento = (
  id: string,
  cartao: string,
  mes: string,
  valor: number,
  data: string,
): DespesaCorrente => ({
  id,
  descricao: `Cartão de Crédito ${cartao}`,
  valor,
  data,
  categoria: "Cartão de Crédito",
  contaCartao: CONTA_D,
  origem: "fat",
  nota: `Ref. ${mes}`,
  fatCartao: cartao,
  fatMes: mes,
});

// ---- Visa A julho depois de UM pagamento parcial de 200,00 ---------------------------------
// O pagamento pg1 (20000) arrastou o lançamento proporcional da prestação de junho do Telemóvel:
//   10000 × 20000 ÷ 52500 = 3809,52 -> 3810 (esp1, ligado a pg1 por `fatPagId`). Nada marcado.
const PG1 = { id: "pg1", data: "2026-07-14", valor: 20000, de: CONTA_D };
const DEPOIS_DO_PARCIAL: AjusteDeConta = {
  faturasPagas: [{ cartao: VISA_A, mes: "2026-07", entrada: { pagamentos: [PG1] } }],
  despesas: [
    lancamentoPagamento("pg1", VISA_A, "2026-07", 20000, "2026-07-14"),
    {
      id: "esp1",
      descricao: "Telemóvel",
      valor: 3810,
      data: "2026-07-14",
      categoria: "Compras",
      origem: "parc",
      nota: "1ª de 3 — pagamento parcial da fatura",
      parcelaId: "pA",
      parcelaMes: "2026-06",
      fatPagId: "pg1",
    },
  ],
};

// ---- Visa A julho depois de o segundo pagamento QUITAR -------------------------------------
// pg2 pagou os 32500 que faltavam (52500 - 20000). A prestação: total 10000 - o que esp1 já contou
// 3810 = 6190 (esp2, sem `fatPagId`), e a parcela fica marcada «fatura».
const PG2 = { id: "pg2", data: "2026-07-15", valor: 32500, de: CONTA_D };
const DEPOIS_DE_QUITAR: AjusteDeConta = {
  faturasPagas: [{ cartao: VISA_A, mes: "2026-07", entrada: { pagamentos: [PG1, PG2] } }],
  marcas: [{ parcela: "pA", mes: "2026-06", valor: "fatura" }],
  despesas: [
    ...(DEPOIS_DO_PARCIAL.despesas ?? []),
    lancamentoPagamento("pg2", VISA_A, "2026-07", 32500, "2026-07-15"),
    {
      id: "esp2",
      descricao: "Telemóvel",
      valor: 6190,
      data: "2026-07-15",
      categoria: "Compras",
      origem: "parc",
      nota: "1ª de 3 — via fatura",
      parcelaId: "pA",
      parcelaMes: "2026-06",
    },
  ],
};

// ---- Mastercard B junho (devido 12000) com 50,00 já pagos, nos três formatos --------------
// Formato antigo `payments` (euros): 50 -> 5000 cêntimos; o id vem do `dcId` (77 -> "77").
const B_JUNHO_PAYMENTS = { payments: [{ val: 50, date: "2026-06-09", from: CONTA_D, dcId: 77 }] };
// Formato antigo de pagamento único `paid`.
const B_JUNHO_PAID = { paid: true, val: 50, date: "2026-06-09", from: CONTA_D, dcId: 77 };
// Sem `from`: o pagamento antigo fica sem `de`.
const B_JUNHO_SEM_FROM = { payments: [{ val: 50, date: "2026-06-09", dcId: 77 }] };

// ---- Amex C julho com três pagamentos: 5000 + 3000 + 2500 = 10500 para 8000 devidos --------
const C_PGS = [
  { id: "pgC1", data: "2026-07-05", valor: 5000, de: CONTA_D },
  { id: "pgC2", data: "2026-07-12", valor: 3000, de: CONTA_D },
  { id: "pgC3x", data: "2026-07-13", valor: 2500, de: CONTA_D },
];

// ---- Uma viagem em débito direto que atravessa o ano ---------------------------------------
// 300,00 em 3 x no Visa A, dezembro de 2026 a fevereiro de 2027: 100,00 por mês.
const VIAGEM: Parcela = {
  id: "pV",
  descricao: "Viagem",
  total: 30000,
  numParcelas: 3,
  primeiroMes: "2026-12",
  categoria: "Lazer",
  cartao: VISA_A,
  autoDebit: true,
  pagoPorMes: {},
};

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

export type OperacaoFatura =
  | {
      tipo: "pagar";
      /** O que fica escrito no campo do valor, em dígitos («20000» é 200,00); omitido deixa o que
       *  falta pagar. */
      digitos?: string;
      /** O nome da conta de débito; omitido deixa a que a folha sugere (a primeira, Conta D). */
      de?: string;
      /** «ontem» é 14/07/2026; omitido é hoje. */
      data?: "ontem";
    }
  | { tipo: "apagarPagamento"; id: string }
  | { tipo: "reabrir" }
  /** Vazio repõe o cálculo automático. */
  | { tipo: "valorManual"; digitos: string }
  | { tipo: "saldo"; digitos: string };

/** O que a conta tem de mostrar DEPOIS de aplicado o pacote (cêntimos à mão). */
export interface EstadoDepois {
  /** A fatura aberta no caso. */
  fatura?: { devido: number; pago: number; falta: number };
  /** Marcas de pago de parcelas (`null` = sem marca). */
  marcas?: { parcela: string; mes: string; valor: boolean | "fatura" | null }[];
  /** O saldo de hoje da conta aberta. */
  saldo?: number;
}

export type EsperadoFatura =
  | { pacote: Record<string, unknown> }
  /** Nada se grava e a pessoa vê esta frase. */
  | { recusado: string };

export interface CasoFatura {
  nome: string;
  /** O id da conta aberta (cartão ou conta de débito). */
  conta: string;
  /** O mês do cabeçalho (e da fatura). */
  mes: string;
  ajuste?: AjusteDeConta;
  operacao: OperacaoFatura;
  esperado: EsperadoFatura;
  depois?: EstadoDepois;
  /** Só a nativa corre o caso (a web não tem a prova). */
  soNativa?: string;
  /** O que acontece na conta ENTRETANTO (depois de a folha abrir, antes de gravar). Só a nativa. */
  entretanto?: AjusteDeConta;
}

/** O lançamento de um pagamento que a fatura grava: tudo o que o serviço pôs. */
const pagamentoGravado = (
  cartao: string,
  mes: string,
  valor: number,
  data: string,
  de = CONTA_D,
) => ({
  categoria: "Cartão de Crédito",
  contaCartao: de,
  data,
  descricao: `Cartão de Crédito ${cartao}`,
  fatCartao: cartao,
  fatMes: mes,
  nota: `Ref. ${mes}`,
  origem: "fat",
  valor,
});

export const CASOS_FATURAS: CasoFatura[] = [
  // -------------------------------------------------------------------------------------------
  // Pagar
  // -------------------------------------------------------------------------------------------
  {
    // Visa A julho: devido 52500, nada pago. Pagar tudo quita: o lançamento do pagamento (ID_1), a
    // lista de pagamentos e, como a prestação de junho do Telemóvel está em débito direto neste
    // ciclo, a marca «fatura» e o lançamento dela (ID_2) com o total do mês, 10000.
    nome: "pagar o total, com uma parcela em débito direto no ciclo",
    conta: VISA_A,
    mes: "2026-07",
    operacao: { tipo: "pagar" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(VISA_A, "2026-07", 52500, "2026-07-15"),
        "cfg/faturasPagas/Visa A/2026-07": {
          pagamentos: [{ data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 52500 }],
        },
        "parcelas/pA/pagoPorMes/2026-06": "fatura",
        "despesasCorrentes/ID_2": {
          categoria: "Compras",
          data: "2026-07-15",
          descricao: "Telemóvel",
          nota: "1ª de 3 — via fatura",
          origem: "parc",
          parcelaId: "pA",
          parcelaMes: "2026-06",
          valor: 10000,
        },
      },
    },
    // O devido não muda depois de paga (a prestação marcada «fatura» continua a contar).
    depois: {
      fatura: { devido: 52500, pago: 52500, falta: 0 },
      marcas: [{ parcela: "pA", mes: "2026-06", valor: "fatura" }],
    },
  },
  {
    // 200,00 de 525,00: não quita (52500 - 20000 = 32500 por pagar). A prestação de junho conta a
    // parte proporcional: 10000 × 20000 ÷ 52500 = 3809,52 -> 3810, ligada ao pagamento (fatPagId).
    // Nada é marcado.
    nome: "pagamento parcial (parte proporcional da prestação, com fatPagId)",
    conta: VISA_A,
    mes: "2026-07",
    operacao: { tipo: "pagar", digitos: "20000" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(VISA_A, "2026-07", 20000, "2026-07-15"),
        "cfg/faturasPagas/Visa A/2026-07": {
          pagamentos: [{ data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 20000 }],
        },
        "despesasCorrentes/ID_2": {
          categoria: "Compras",
          data: "2026-07-15",
          descricao: "Telemóvel",
          fatPagId: "ID_1",
          nota: "1ª de 3 — pagamento parcial da fatura",
          origem: "parc",
          parcelaId: "pA",
          parcelaMes: "2026-06",
          valor: 3810,
        },
      },
    },
    depois: {
      fatura: { devido: 52500, pago: 20000, falta: 32500 },
      marcas: [{ parcela: "pA", mes: "2026-06", valor: null }],
    },
  },
  {
    // Depois do parcial de 200,00 (pg1, com o lançamento esp1 de 38,10) paga-se o resto, 325,00:
    // 20000 + 32500 = 52500 quita. O que falta contar da prestação: 10000 - 3810 = 6190 (não os
    // 10000 outra vez). A lista leva o pagamento antigo e o novo, pela ordem.
    nome: "segundo parcial que quita (desconta o que o primeiro já contou)",
    conta: VISA_A,
    mes: "2026-07",
    ajuste: DEPOIS_DO_PARCIAL,
    operacao: { tipo: "pagar" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(VISA_A, "2026-07", 32500, "2026-07-15"),
        "cfg/faturasPagas/Visa A/2026-07": {
          pagamentos: [
            { data: "2026-07-14", de: CONTA_D, id: "pg1", valor: 20000 },
            { data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 32500 },
          ],
        },
        "parcelas/pA/pagoPorMes/2026-06": "fatura",
        "despesasCorrentes/ID_2": {
          categoria: "Compras",
          data: "2026-07-15",
          descricao: "Telemóvel",
          nota: "1ª de 3 — via fatura",
          origem: "parc",
          parcelaId: "pA",
          parcelaMes: "2026-06",
          valor: 6190,
        },
      },
    },
    depois: {
      fatura: { devido: 52500, pago: 52500, falta: 0 },
      marcas: [{ parcela: "pA", mes: "2026-06", valor: "fatura" }],
    },
  },
  {
    // Mastercard B julho (devido 11000, pago 4000, falta 7000, sem prestações): paga-se o resto com
    // a data de ontem, 14/07/2026. A lista leva o pagamento de 10/07 e o novo.
    nome: "pagar com data passada",
    conta: MASTER_B,
    mes: "2026-07",
    operacao: { tipo: "pagar", data: "ontem" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(MASTER_B, "2026-07", 7000, "2026-07-14"),
        "cfg/faturasPagas/Mastercard B/2026-07": {
          pagamentos: [
            { data: "2026-07-10", de: CONTA_D, id: "pgB1", valor: 4000 },
            { data: "2026-07-14", de: CONTA_D, id: "ID_1", valor: 7000 },
          ],
        },
      },
    },
    depois: { fatura: { devido: 11000, pago: 11000, falta: 0 } },
  },
  {
    // 90,00 para 70,00 em falta: quita (11000 - (4000 + 9000) = -2000). Pago 130,00 e falta 0,00.
    nome: "pagar a mais do que falta",
    conta: MASTER_B,
    mes: "2026-07",
    operacao: { tipo: "pagar", digitos: "9000" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(MASTER_B, "2026-07", 9000, "2026-07-15"),
        "cfg/faturasPagas/Mastercard B/2026-07": {
          pagamentos: [
            { data: "2026-07-10", de: CONTA_D, id: "pgB1", valor: 4000 },
            { data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 9000 },
          ],
        },
      },
    },
    depois: { fatura: { devido: 11000, pago: 13000, falta: 0 } },
  },
  {
    // Mastercard B junho (devido 12000) com 50,00 já pagos no formato antigo `payments`: 5000
    // cêntimos, id "77". Pagar os 70,00 que faltam regrava a entrada no formato novo, `pagamentos`
    // (sem a chave `payments`), a partir da lista lida.
    nome: "pagar sobre uma fatura no formato antigo payments (regravada como pagamentos)",
    conta: MASTER_B,
    mes: "2026-06",
    ajuste: { faturasPagas: [{ cartao: MASTER_B, mes: "2026-06", entrada: B_JUNHO_PAYMENTS }] },
    operacao: { tipo: "pagar" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(MASTER_B, "2026-06", 7000, "2026-07-15"),
        "cfg/faturasPagas/Mastercard B/2026-06": {
          pagamentos: [
            { data: "2026-06-09", de: CONTA_D, id: "77", valor: 5000 },
            { data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 7000 },
          ],
        },
      },
    },
    depois: { fatura: { devido: 12000, pago: 12000, falta: 0 } },
  },
  {
    nome: "pagar sobre uma fatura no formato antigo paid (pagamento único)",
    conta: MASTER_B,
    mes: "2026-06",
    ajuste: { faturasPagas: [{ cartao: MASTER_B, mes: "2026-06", entrada: B_JUNHO_PAID }] },
    operacao: { tipo: "pagar" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(MASTER_B, "2026-06", 7000, "2026-07-15"),
        "cfg/faturasPagas/Mastercard B/2026-06": {
          pagamentos: [
            { data: "2026-06-09", de: CONTA_D, id: "77", valor: 5000 },
            { data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 7000 },
          ],
        },
      },
    },
    depois: { fatura: { devido: 12000, pago: 12000, falta: 0 } },
  },
  {
    // O pagamento antigo não tem `from`: a leitura dá `de` vazio e a lista que se grava NÃO leva a
    // chave `de` nele (o Firebase recusa `undefined` e perdia-se o pacote inteiro).
    nome: "pagar sobre um pagamento antigo sem from (sem undefined na lista)",
    conta: MASTER_B,
    mes: "2026-06",
    ajuste: { faturasPagas: [{ cartao: MASTER_B, mes: "2026-06", entrada: B_JUNHO_SEM_FROM }] },
    operacao: { tipo: "pagar" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(MASTER_B, "2026-06", 7000, "2026-07-15"),
        "cfg/faturasPagas/Mastercard B/2026-06": {
          pagamentos: [
            { data: "2026-06-09", id: "77", valor: 5000 },
            { data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 7000 },
          ],
        },
      },
    },
    depois: { fatura: { devido: 12000, pago: 12000, falta: 0 } },
  },
  {
    // O dinheiro sai de outra conta: Conta E em vez da sugerida.
    nome: "pagar de outra conta de débito",
    conta: AMEX_C,
    mes: "2026-08",
    ajuste: { faturasPagas: [{ cartao: AMEX_C, mes: "2026-08", entrada: { pagamentos: [] } }] },
    operacao: { tipo: "pagar", de: CONTA_E },
    // Amex C agosto: devido 5000 (dC2), nada pago depois do ajuste. Quita com 50,00.
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(AMEX_C, "2026-08", 5000, "2026-07-15", CONTA_E),
        "cfg/faturasPagas/Amex C/2026-08": {
          pagamentos: [{ data: "2026-07-15", de: CONTA_E, id: "ID_1", valor: 5000 }],
        },
      },
    },
    depois: { fatura: { devido: 5000, pago: 5000, falta: 0 } },
  },
  {
    // Visa A janeiro de 2027: fecha a 10 e vence a 25 (depois do fecho), por isso, desde dez/2026,
    // a fatura de janeiro cobre o ciclo de JANEIRO: fixa 3000 + dA8 12000 + a prestação de janeiro
    // da Viagem 10000 = 25000. Quita: o lançamento do pagamento tem fatMes 2027-01 e a prestação
    // de janeiro (2027-01, a 2.ª) fica marcada «fatura», com o seu lançamento de 100,00.
    nome: "virada de ano: pagar a fatura de janeiro de 2027",
    conta: VISA_A,
    mes: "2027-01",
    ajuste: { parcelas: [VIAGEM] },
    operacao: { tipo: "pagar" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": pagamentoGravado(VISA_A, "2027-01", 25000, "2026-07-15"),
        "cfg/faturasPagas/Visa A/2027-01": {
          pagamentos: [{ data: "2026-07-15", de: CONTA_D, id: "ID_1", valor: 25000 }],
        },
        "parcelas/pV/pagoPorMes/2027-01": "fatura",
        "despesasCorrentes/ID_2": {
          categoria: "Lazer",
          data: "2026-07-15",
          descricao: "Viagem",
          nota: "2ª de 3 — via fatura",
          origem: "parc",
          parcelaId: "pV",
          parcelaMes: "2027-01",
          valor: 10000,
        },
      },
    },
    depois: {
      fatura: { devido: 25000, pago: 25000, falta: 0 },
      marcas: [{ parcela: "pV", mes: "2027-01", valor: "fatura" }],
    },
  },
  {
    nome: "valor zero: recusa e nada se grava",
    conta: VISA_A,
    mes: "2026-07",
    operacao: { tipo: "pagar", digitos: "0" },
    esperado: { recusado: "Valor inválido." },
  },

  // -------------------------------------------------------------------------------------------
  // Apagar um pagamento
  // -------------------------------------------------------------------------------------------
  {
    // Amex C julho com 5000 + 3000 + 2500 pagos (devido 8000). Apagar o de 25,00: ficam 8000, que
    // ainda quitam. Sai o lançamento dele e a lista fica com os outros dois, sem mexer em parcelas.
    nome: "remover um de três pagamentos: a fatura continua paga",
    conta: AMEX_C,
    mes: "2026-07",
    ajuste: { faturasPagas: [{ cartao: AMEX_C, mes: "2026-07", entrada: { pagamentos: C_PGS } }] },
    operacao: { tipo: "apagarPagamento", id: "pgC3x" },
    esperado: {
      pacote: {
        "despesasCorrentes/pgC3x": null,
        "cfg/faturasPagas/Amex C/2026-07": {
          pagamentos: [
            { data: "2026-07-05", de: CONTA_D, id: "pgC1", valor: 5000 },
            { data: "2026-07-12", de: CONTA_D, id: "pgC2", valor: 3000 },
          ],
        },
      },
    },
    depois: { fatura: { devido: 8000, pago: 8000, falta: 0 } },
  },
  {
    // Mastercard B junho (devido 12000) com dois pagamentos no formato antigo `payments`, sem
    // `from`: 50,00 (id "77") e 20,00 (id "78"). Apagar o segundo deixa na lista o antigo, cujo
    // `de` lê-se vazio: a lista que se grava NÃO leva a chave `de` (o Firebase recusa `undefined`
    // e perdia-se o pacote inteiro). Falha se tirarem `semIndefinidos` de `removerPagamentoFatura`.
    nome: "remover um pagamento deixando um antigo sem from (sem undefined na lista)",
    conta: MASTER_B,
    mes: "2026-06",
    ajuste: {
      faturasPagas: [
        {
          cartao: MASTER_B,
          mes: "2026-06",
          entrada: {
            payments: [
              { val: 50, date: "2026-06-09", dcId: 77 },
              { val: 20, date: "2026-06-10", dcId: 78 },
            ],
          },
        },
      ],
    },
    operacao: { tipo: "apagarPagamento", id: "78" },
    esperado: {
      pacote: {
        "despesasCorrentes/78": null,
        "cfg/faturasPagas/Mastercard B/2026-06": {
          pagamentos: [{ data: "2026-06-09", id: "77", valor: 5000 }],
        },
      },
    },
    depois: { fatura: { devido: 12000, pago: 5000, falta: 7000 } },
  },
  {
    // Visa A julho quitada em dois pagamentos (pg1 20000 + pg2 32500). Apagar o segundo (o que
    // quitou): ficam 20000 < 52500, a fatura deixa de estar quitada. Desfaz-se a quitação: sai a
    // marca «fatura» da prestação e o lançamento dela (esp2). O espelho do parcial (esp1) fica.
    nome: "remover o pagamento que quitou: desfaz a quitação das parcelas",
    conta: VISA_A,
    mes: "2026-07",
    ajuste: DEPOIS_DE_QUITAR,
    operacao: { tipo: "apagarPagamento", id: "pg2" },
    esperado: {
      pacote: {
        "despesasCorrentes/pg2": null,
        "cfg/faturasPagas/Visa A/2026-07": {
          pagamentos: [{ data: "2026-07-14", de: CONTA_D, id: "pg1", valor: 20000 }],
        },
        "parcelas/pA/pagoPorMes/2026-06": null,
        "despesasCorrentes/esp2": null,
      },
    },
    depois: {
      fatura: { devido: 52500, pago: 20000, falta: 32500 },
      marcas: [{ parcela: "pA", mes: "2026-06", valor: null }],
    },
  },
  {
    // Amex C agosto com um só pagamento (pgC3, 50,00): apagar o último deixa a entrada a `null`
    // (não uma lista vazia, que deixava a fatura «com registo» para sempre).
    nome: "remover o último pagamento: o nó fica null",
    conta: AMEX_C,
    mes: "2026-08",
    operacao: { tipo: "apagarPagamento", id: "pgC3" },
    esperado: {
      pacote: {
        "despesasCorrentes/pgC3": null,
        "cfg/faturasPagas/Amex C/2026-08": null,
      },
    },
    depois: { fatura: { devido: 5000, pago: 0, falta: 5000 } },
  },
  {
    // Visa A julho com o parcial pg1 (esp1 ligado por fatPagId). Apagar pg1 leva o lançamento do
    // pagamento, o espelho esp1 e a entrada (que fica a null).
    nome: "remover um parcial que tem espelho: o espelho vai com ele",
    conta: VISA_A,
    mes: "2026-07",
    ajuste: DEPOIS_DO_PARCIAL,
    operacao: { tipo: "apagarPagamento", id: "pg1" },
    esperado: {
      pacote: {
        "despesasCorrentes/pg1": null,
        "cfg/faturasPagas/Visa A/2026-07": null,
        "despesasCorrentes/esp1": null,
      },
    },
    depois: { fatura: { devido: 52500, pago: 0, falta: 52500 } },
  },

  // -------------------------------------------------------------------------------------------
  // Reabrir
  // -------------------------------------------------------------------------------------------
  {
    // Visa A julho quitada em dois pagamentos: reabrir apaga a entrada, os lançamentos dos dois
    // pagamentos (pg1, pg2), o espelho do parcial (esp1), a marca «fatura» da prestação e o
    // lançamento da quitação (esp2).
    nome: "reabrir uma fatura com dois pagamentos e uma quitação",
    conta: VISA_A,
    mes: "2026-07",
    ajuste: DEPOIS_DE_QUITAR,
    operacao: { tipo: "reabrir" },
    esperado: {
      pacote: {
        "cfg/faturasPagas/Visa A/2026-07": null,
        "despesasCorrentes/pg1": null,
        "despesasCorrentes/pg2": null,
        "despesasCorrentes/esp1": null,
        "parcelas/pA/pagoPorMes/2026-06": null,
        "despesasCorrentes/esp2": null,
      },
    },
    depois: {
      fatura: { devido: 52500, pago: 0, falta: 52500 },
      marcas: [{ parcela: "pA", mes: "2026-06", valor: null }],
    },
  },
  {
    // Mastercard B julho: reabrir apaga o pagamento pgB1 e a entrada. O devido (valor manual
    // 11000) não muda.
    nome: "reabrir uma fatura com um pagamento",
    conta: MASTER_B,
    mes: "2026-07",
    operacao: { tipo: "reabrir" },
    esperado: {
      pacote: {
        "cfg/faturasPagas/Mastercard B/2026-07": null,
        "despesasCorrentes/pgB1": null,
      },
    },
    depois: { fatura: { devido: 11000, pago: 0, falta: 11000 } },
  },

  // -------------------------------------------------------------------------------------------
  // Valor manual
  // -------------------------------------------------------------------------------------------
  {
    nome: "valor manual: definir (500,00)",
    conta: VISA_A,
    mes: "2026-07",
    operacao: { tipo: "valorManual", digitos: "50000" },
    esperado: { pacote: { "cfg/faturaManual/Visa A/2026-07": 50000 } },
    depois: { fatura: { devido: 50000, pago: 0, falta: 50000 } },
  },
  {
    // B julho: o cálculo dá 10000 e estava acertado para 11000. Vazio repõe o automático: a chave
    // sai (`null`). Pago 4000, falta 6000.
    nome: "valor manual: repor o cálculo automático (campo vazio)",
    conta: MASTER_B,
    mes: "2026-07",
    operacao: { tipo: "valorManual", digitos: "" },
    esperado: { pacote: { "cfg/faturaManual/Mastercard B/2026-07": null } },
    depois: { fatura: { devido: 10000, pago: 4000, falta: 6000 } },
  },

  // -------------------------------------------------------------------------------------------
  // Saldo de uma conta de débito
  // -------------------------------------------------------------------------------------------
  {
    // Conta D: saldo de hoje 462999 = inicial 100000 + movimentos 362999. Para a conta ter 5000,00
    // o ponto de partida tem de ser 500000 - 362999 = 137001.
    nome: "saldo: ajustar para 5000,00",
    conta: CONTA_D,
    mes: "2026-07",
    operacao: { tipo: "saldo", digitos: "500000" },
    esperado: { pacote: { "cfg/saldosIniciais/Conta D": 137001 } },
    depois: { saldo: 500000 },
  },
  {
    // O saldo que a pessoa diz é igual aos movimentos (362999): o ponto de partida é 0 e a chave
    // apaga-se (0 é o que se assume sem nada guardado).
    nome: "saldo: o resultado 0 apaga a chave",
    conta: CONTA_D,
    mes: "2026-07",
    operacao: { tipo: "saldo", digitos: "362999" },
    esperado: { pacote: { "cfg/saldosIniciais/Conta D": null } },
    depois: { saldo: 362999 },
  },
  {
    // Conta E nunca teve movimentos nem saldo inicial: dizer 250,00 guarda 25000 de partida.
    nome: "saldo: conta sem movimentos",
    conta: CONTA_E,
    mes: "2026-07",
    operacao: { tipo: "saldo", digitos: "25000" },
    esperado: { pacote: { "cfg/saldosIniciais/Conta E": 25000 } },
    depois: { saldo: 25000 },
  },

  // -------------------------------------------------------------------------------------------
  // Recusas só da nativa
  // -------------------------------------------------------------------------------------------
  {
    // Outro aparelho pagou 50,00 desta fatura enquanto a folha estava aberta: a lista que a pessoa
    // viu já não é a da conta. A web grava a lista que tem no ecrã (e pisaria o pagamento do outro
    // aparelho); a nativa confere e recusa, sem gravar nada.
    nome: "a lista de pagamentos mudou entretanto: recusa sem gravar",
    conta: VISA_A,
    mes: "2026-07",
    operacao: { tipo: "pagar" },
    soNativa: "a web grava a lista que tem no ecrã, sem conferir",
    entretanto: {
      faturasPagas: [
        {
          cartao: VISA_A,
          mes: "2026-07",
          entrada: { pagamentos: [{ id: "outro", data: "2026-07-15", valor: 5000, de: CONTA_D }] },
        },
      ],
    },
    esperado: { recusado: "A fatura mudou entretanto. Veja os valores e tente de novo." },
  },
  {
    // O devido mudou (compra nova noutro aparelho): 52500 + 3000 = 55500. Mesmo sem pagamentos
    // novos, o valor que a pessoa viu já não é o da fatura.
    nome: "o valor devido mudou entretanto: recusa sem gravar",
    conta: VISA_A,
    mes: "2026-07",
    operacao: { tipo: "pagar" },
    soNativa: "a web paga o valor que tem no ecrã, sem conferir",
    entretanto: {
      despesas: [
        {
          id: "dNovo",
          descricao: "Compra",
          valor: 3000,
          data: "2026-06-02",
          categoria: "Compras",
          contaCartao: VISA_A,
        },
      ],
    },
    esperado: { recusado: "A fatura mudou entretanto. Veja os valores e tente de novo." },
  },
];
