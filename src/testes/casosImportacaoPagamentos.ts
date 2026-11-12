// Prova de paridade dos PAGAMENTOS DE FATURA na importação (fase P6d): linhas do extrato marcadas
// como pagamento de fatura e o que fica gravado. Os mesmos casos correm em três níveis:
//  - LÓGICA (`utils/importacao/confirmacaoPagamentos.test.ts`): `montarPacoteImportacao` com o
//    contexto das faturas dá o pacote escrito aqui À MÃO, byte a byte (`JSON.stringify`);
//  - WEB (`services/importacaoPagamentos.test.ts`): `confirmarImportacao` a sério, com `pagarFatura`
//    a sério e só o ponto de escrita simulado; o ESTADO FINAL da conta (todas as escritas juntas, por
//    ordem, em `aplicarEscritas`) tem de ser o escrito aqui. Os casos com `defeitoNaWeb` são
//    `it.fails`: a web parte os dois pagamentos da mesma fatura da lista que o ecrã vê, por isso o
//    segundo grava a lista só com ele e decide se quita sem o que o primeiro pagou;
//  - NATIVA (`movel/ecras/EcraImportarPagamentos.test.tsx`): o ecrã verdadeiro; UM `update` na raiz
//    de `fin_v5` (nunca pela caixa de saída) com o pacote escrito aqui.
// Os pacotes e os efeitos estão escritos À MÃO, caminho a caminho, em CÊNTIMOS, com a conta nos
// comentários. O `push` do Firebase é simulado com ids `ID_1`, `ID_2`... pela ordem em que são
// pedidos: os lançamentos pela ordem das linhas, as cargas, as transferências e, só depois, os
// pagamentos (cada um pede primeiro o id do seu lançamento e depois um por cada parcela).
//
// A conta de partida (`contaDePagamentos`; «hoje» é 15/07/2026; extratos FICTÍCIOS), fatura de AGOSTO
// de 2026 (cobra o ciclo de julho; nenhum cartão fecha a meio do mês):
//  - Visa A: dV1 200,00 + dV2 100,00 + a prestação de julho do Telemóvel Exemplo (300,00 em 3 x,
//    em débito direto, 100,00 por mês, nada pago) = 400,00 devidos;
//  - Mastercard B: dM1 300,00 = 300,00 devidos;
//  - nenhuma fatura tem pagamentos.
// Como se pagam as parcelas em débito direto (regras de `faturaService.pagarFatura`): um pagamento
// que QUITA a fatura marca a parcela do ciclo «fatura» e cria o lançamento dela com o que falta
// contar; um parcial cria só a parte proporcional (total × valor pago ÷ devido, arredondada, no
// máximo o que falta), ligada ao pagamento por `fatPagId`.

import type { ContextoFaturas } from "../services/importacaoService";
import type { ConfigConta, DespesaCorrente, PagamentoFatura, Parcela } from "../types";
import type { ContaImportacao, FaturasPagasNovas } from "./aplicarPacoteImportacao";
import { CONTA_D, VISA, cfgImportacao, idN, linhaDe } from "./casosImportacaoEscrita";
import type { Efeito } from "./casosImportacaoEscrita";

export const MASTER = "Mastercard B";
export const MES_FATURA = "2026-08";
const D = "2026-08-02";
const D2 = "2026-08-05";

/** A configuração: dois cartões de crédito e uma conta de débito, sem dia de fecho. */
export const cfgPagamentos = (): ConfigConta =>
  cfgImportacao({
    contasCartoes: [VISA, MASTER, CONTA_D],
    tipoCartao: { [VISA]: "credit", [MASTER]: "credit", [CONTA_D]: "debit" },
    diaFechamentoFatura: {},
    diaVencimentoFatura: {},
  });

const DV1: DespesaCorrente = {
  id: "dV1",
  descricao: "Compra Exemplo 1",
  valor: 20000,
  data: "2026-07-03",
  categoria: "Compras",
  contaCartao: VISA,
};
const DV2: DespesaCorrente = {
  id: "dV2",
  descricao: "Compra Exemplo 2",
  valor: 10000,
  data: "2026-07-18",
  categoria: "Compras",
  contaCartao: VISA,
};
const DM1: DespesaCorrente = {
  id: "dM1",
  descricao: "Compra Exemplo 3",
  valor: 30000,
  data: "2026-07-09",
  categoria: "Compras",
  contaCartao: MASTER,
};
export const PARCELA: Parcela = {
  id: "pP",
  descricao: "Telemóvel Exemplo",
  total: 30000,
  numParcelas: 3,
  primeiroMes: "2026-07",
  categoria: "Compras",
  cartao: VISA,
  autoDebit: true,
  pagoPorMes: {},
};

/** A conta de partida de todos os casos (cópias: os testes escrevem nelas). */
export function contaDePagamentos(): ContaImportacao {
  return structuredClone({
    receitas: [],
    despesas: [DV1, DV2, DM1],
    fixas: [],
    transferencias: [],
    cargas: [],
    parcelas: [PARCELA],
    faturasPagas: {} as FaturasPagasNovas,
  });
}

/** O que o serviço precisa para pagar faturas, a partir da conta (como `useImportacao` o monta). */
export function contextoDePagamentos(conta = contaDePagamentos()): ContextoFaturas {
  return {
    faturasPagas: conta.faturasPagas as ConfigConta["faturasPagas"],
    diaFechamentoFatura: cfgPagamentos().diaFechamentoFatura,
    parcelas: conta.parcelas ?? [],
    dados: {
      despesasFixas: [],
      despesasFixasVeiculo: [],
      despesasCorrentes: conta.despesas,
      parcelas: conta.parcelas ?? [],
      transferencias: [],
    },
  };
}

/** Uma linha de pagamento de fatura: sai da Conta D para o cartão, no mês da fatura. */
export const linhaPagamento = (id: number, valor: number, cartao = VISA, data = D) =>
  linhaDe({
    id,
    descricao: "PAGAMENTO CARTAO EXEMPLO",
    valor: -valor,
    data,
    destino: "pagamento_fatura",
    contaOrigem: CONTA_D,
    fatCartaoEscolhido: cartao,
    fatMesEscolhido: MES_FATURA,
  });

/** O lançamento de um pagamento, como o serviço o grava. */
const lancamento = (cartao: string, valor: number, data: string) => ({
  descricao: `Cartão de Crédito ${cartao}`,
  valor,
  data,
  categoria: "Cartão de Crédito",
  contaCartao: CONTA_D,
  origem: "fat",
  nota: `Ref. ${MES_FATURA}`,
  fatCartao: cartao,
  fatMes: MES_FATURA,
});
/** O lançamento da prestação de julho do Telemóvel Exemplo. */
const prestacao = (valor: number, data: string, quitou: boolean, pagamentoId?: string) => ({
  descricao: "Telemóvel Exemplo",
  valor,
  data,
  categoria: "Compras",
  origem: "parc",
  nota: quitou ? "1ª de 3 — via fatura" : "1ª de 3 — pagamento parcial da fatura",
  parcelaId: "pP",
  parcelaMes: "2026-07",
  ...(pagamentoId ? { fatPagId: pagamentoId } : {}),
});
const pagamento = (n: number, valor: number, data: string): PagamentoFatura => ({
  id: idN(n),
  data,
  valor,
  de: CONTA_D,
});
const PARCELA_QUITADA: Parcela = { ...PARCELA, pagoPorMes: { "2026-07": "fatura" } };

/** O que muda na conta, escrito à mão. */
export interface EfeitoPagamentos extends Efeito {
  /** A lista final de pagamentos de cada cartão no mês da fatura. */
  listas: Record<string, PagamentoFatura[]>;
  /** A parcela no fim. */
  parcela: Parcela;
}

export interface CasoPagamentos {
  nome: string;
  linhas: ReturnType<typeof linhaDe>[];
  /** Quantos lançamentos entram («N lançamentos importados»). */
  total: number;
  /** O pacote único (caminhos relativos a `users/{uid}/fin_v5`), na ordem das chaves. */
  pacote: Record<string, unknown>;
  efeito: EfeitoPagamentos;
  /** Só o `it.fails` da web: o defeito da web que a nativa corrige. */
  defeitoNaWeb?: string;
}

const DEFEITO_DOIS_NA_MESMA_FATURA =
  "a web parte os dois pagamentos da mesma fatura da lista do ecrã: o segundo grava a lista só com ele e decide se quita sem o que o primeiro pagou";

export const CASOS_PAGAMENTOS: CasoPagamentos[] = [
  {
    // Visa A agosto: devido 40000, nada pago. 150,00 não quitam (40000 - 15000 = 25000 por pagar).
    // A prestação de julho conta a parte proporcional: 10000 × 15000 ÷ 40000 = 3750, ligada ao
    // pagamento por `fatPagId`. Nada é marcado.
    nome: "pagamento parcial",
    linhas: [linhaPagamento(0, 15000)],
    total: 1,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: lancamento(VISA, 15000, D),
      [`cfg/faturasPagas/${VISA}/${MES_FATURA}`]: { pagamentos: [pagamento(1, 15000, D)] },
      [`despesasCorrentes/${idN(2)}`]: prestacao(3750, D, false, idN(1)),
    },
    efeito: {
      novasDespesas: [
        { id: idN(1), ...lancamento(VISA, 15000, D) } as DespesaCorrente,
        { id: idN(2), ...prestacao(3750, D, false, idN(1)) } as DespesaCorrente,
      ],
      listas: { [VISA]: [pagamento(1, 15000, D)] },
      parcela: PARCELA,
    },
  },
  {
    // 400,00 de 400,00 quitam. A prestação de julho está em débito direto: fica marcada «fatura» e
    // ganha o lançamento com o total do mês, 10000 (nada tinha sido contado).
    nome: "pagamento que quita, com a parcela em débito automático",
    linhas: [linhaPagamento(0, 40000)],
    total: 1,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: lancamento(VISA, 40000, D),
      [`cfg/faturasPagas/${VISA}/${MES_FATURA}`]: { pagamentos: [pagamento(1, 40000, D)] },
      "parcelas/pP/pagoPorMes/2026-07": "fatura",
      [`despesasCorrentes/${idN(2)}`]: prestacao(10000, D, true),
    },
    efeito: {
      novasDespesas: [
        { id: idN(1), ...lancamento(VISA, 40000, D) } as DespesaCorrente,
        { id: idN(2), ...prestacao(10000, D, true) } as DespesaCorrente,
      ],
      listas: { [VISA]: [pagamento(1, 40000, D)] },
      parcela: PARCELA_QUITADA,
    },
  },
  {
    // Um prémio de 50,00 (ID_1), um café de 3,50 (ID_2) e 100,00 de Mastercard B (ID_3, parcial: 300,00
    // devidos, sem prestações). Os lançamentos pedem os ids pela ordem das linhas e o pagamento
    // depois deles.
    nome: "pagamento com outros lançamentos",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "Prémio Exemplo",
        valor: 5000,
        data: "2026-08-01",
        categoriaEscolhida: "Salário",
        contaEscolhida: CONTA_D,
      }),
      linhaDe({
        id: 1,
        descricao: "Café Exemplo",
        valor: -350,
        data: "2026-08-01",
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
      linhaPagamento(2, 10000, MASTER),
    ],
    total: 3,
    pacote: {
      [`receitas/${idN(1)}`]: {
        descricao: "Prémio Exemplo",
        valor: 5000,
        data: "2026-08-01",
        fonte: "Salário",
        conta: CONTA_D,
      },
      [`despesasCorrentes/${idN(2)}`]: {
        descricao: "Café Exemplo",
        valor: 350,
        data: "2026-08-01",
        categoria: "Alimentação",
        contaCartao: CONTA_D,
      },
      [`despesasCorrentes/${idN(3)}`]: lancamento(MASTER, 10000, D),
      [`cfg/faturasPagas/${MASTER}/${MES_FATURA}`]: { pagamentos: [pagamento(3, 10000, D)] },
    },
    efeito: {
      novasReceitas: [
        {
          id: idN(1),
          descricao: "Prémio Exemplo",
          valor: 5000,
          data: "2026-08-01",
          fonte: "Salário",
          conta: CONTA_D,
        },
      ],
      novasDespesas: [
        {
          id: idN(2),
          descricao: "Café Exemplo",
          valor: 350,
          data: "2026-08-01",
          categoria: "Alimentação",
          contaCartao: CONTA_D,
        },
        { id: idN(3), ...lancamento(MASTER, 10000, D) } as DespesaCorrente,
      ],
      listas: { [MASTER]: [pagamento(3, 10000, D)] },
      parcela: PARCELA,
    },
  },
  {
    // Visa A agosto, devido 40000: 100,00 (ID_1) e 50,00 (ID_3), os dois parciais.
    //  - 1.º: a prestação conta 10000 × 10000 ÷ 40000 = 2500 (ID_2, ligada a ID_1);
    //  - 2.º parte do estado do 1.º (o pagamento e os 2500 já contados): a prestação conta
    //    10000 × 5000 ÷ 40000 = 1250, que cabe no que falta, 10000 - 2500 = 7500 (ID_4, ligada a ID_3).
    // A lista fica com os dois, pela ordem das linhas.
    nome: "dois parciais da mesma fatura",
    linhas: [linhaPagamento(0, 10000), linhaPagamento(1, 5000, VISA, D2)],
    total: 2,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: lancamento(VISA, 10000, D),
      [`cfg/faturasPagas/${VISA}/${MES_FATURA}`]: {
        pagamentos: [pagamento(1, 10000, D), pagamento(3, 5000, D2)],
      },
      [`despesasCorrentes/${idN(2)}`]: prestacao(2500, D, false, idN(1)),
      [`despesasCorrentes/${idN(3)}`]: lancamento(VISA, 5000, D2),
      [`despesasCorrentes/${idN(4)}`]: prestacao(1250, D2, false, idN(3)),
    },
    efeito: {
      novasDespesas: [
        { id: idN(1), ...lancamento(VISA, 10000, D) } as DespesaCorrente,
        { id: idN(2), ...prestacao(2500, D, false, idN(1)) } as DespesaCorrente,
        { id: idN(3), ...lancamento(VISA, 5000, D2) } as DespesaCorrente,
        { id: idN(4), ...prestacao(1250, D2, false, idN(3)) } as DespesaCorrente,
      ],
      listas: { [VISA]: [pagamento(1, 10000, D), pagamento(3, 5000, D2)] },
      parcela: PARCELA,
    },
    defeitoNaWeb: DEFEITO_DOIS_NA_MESMA_FATURA,
  },
  {
    // Visa A agosto, devido 40000: 100,00 (ID_1) e depois 300,00 (ID_3), que juntos quitam.
    //  - 1.º: parcial, a prestação conta 2500 (ID_2, ligada a ID_1);
    //  - 2.º: 10000 + 30000 = 40000 quita. A parcela fica marcada «fatura» e o que falta contar é
    //    10000 - 2500 = 7500 (ID_4, sem `fatPagId`), não os 10000 outra vez.
    nome: "parcial e depois quitação na mesma fatura",
    linhas: [linhaPagamento(0, 10000), linhaPagamento(1, 30000, VISA, D2)],
    total: 2,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: lancamento(VISA, 10000, D),
      [`cfg/faturasPagas/${VISA}/${MES_FATURA}`]: {
        pagamentos: [pagamento(1, 10000, D), pagamento(3, 30000, D2)],
      },
      [`despesasCorrentes/${idN(2)}`]: prestacao(2500, D, false, idN(1)),
      [`despesasCorrentes/${idN(3)}`]: lancamento(VISA, 30000, D2),
      "parcelas/pP/pagoPorMes/2026-07": "fatura",
      [`despesasCorrentes/${idN(4)}`]: prestacao(7500, D2, true),
    },
    efeito: {
      novasDespesas: [
        { id: idN(1), ...lancamento(VISA, 10000, D) } as DespesaCorrente,
        { id: idN(2), ...prestacao(2500, D, false, idN(1)) } as DespesaCorrente,
        { id: idN(3), ...lancamento(VISA, 30000, D2) } as DespesaCorrente,
        { id: idN(4), ...prestacao(7500, D2, true) } as DespesaCorrente,
      ],
      listas: { [VISA]: [pagamento(1, 10000, D), pagamento(3, 30000, D2)] },
      parcela: PARCELA_QUITADA,
    },
    defeitoNaWeb: DEFEITO_DOIS_NA_MESMA_FATURA,
  },
  {
    // Dois cartões: Visa A (400,00 quitam, com a prestação) e Mastercard B (300,00 quitam, sem
    // prestações). Cada fatura tem a sua lista.
    nome: "dois cartões",
    linhas: [linhaPagamento(0, 40000), linhaPagamento(1, 30000, MASTER)],
    total: 2,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: lancamento(VISA, 40000, D),
      [`cfg/faturasPagas/${VISA}/${MES_FATURA}`]: { pagamentos: [pagamento(1, 40000, D)] },
      "parcelas/pP/pagoPorMes/2026-07": "fatura",
      [`despesasCorrentes/${idN(2)}`]: prestacao(10000, D, true),
      [`despesasCorrentes/${idN(3)}`]: lancamento(MASTER, 30000, D),
      [`cfg/faturasPagas/${MASTER}/${MES_FATURA}`]: { pagamentos: [pagamento(3, 30000, D)] },
    },
    efeito: {
      novasDespesas: [
        { id: idN(1), ...lancamento(VISA, 40000, D) } as DespesaCorrente,
        { id: idN(2), ...prestacao(10000, D, true) } as DespesaCorrente,
        { id: idN(3), ...lancamento(MASTER, 30000, D) } as DespesaCorrente,
      ],
      listas: {
        [VISA]: [pagamento(1, 40000, D)],
        [MASTER]: [pagamento(3, 30000, D)],
      },
      parcela: PARCELA_QUITADA,
    },
  },
];

/** A conta de partida com o efeito aplicado, listas ordenadas por id. Só filtra e junta: o que muda
 *  está escrito em cada caso. */
export function estadoEsperadoPagamentos(efeito: EfeitoPagamentos): ContaImportacao {
  const base = contaDePagamentos();
  const porId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1));
  const faturasPagas: FaturasPagasNovas = {};
  for (const [cartao, pagamentos] of Object.entries(efeito.listas)) {
    faturasPagas[cartao] = { [MES_FATURA]: { pagamentos } };
  }
  return {
    ...base,
    receitas: porId(efeito.novasReceitas ?? []),
    despesas: porId([...base.despesas, ...(efeito.novasDespesas ?? [])]),
    parcelas: [efeito.parcela],
    faturasPagas,
  };
}
