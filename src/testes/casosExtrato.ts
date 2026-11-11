// Prova de paridade do extrato de Transações (fase P5b, só leitura): a MESMA conta e os mesmos
// números esperados correm na página da web (`pages/TransacoesParidade.test.tsx`, vitest), no ecrã
// da app nativa (`movel/ecras/SecaoTransacoes.test.tsx`, jest) e sobre a função pura
// (`utils/lancamentos/quadroExtrato.test.ts`). Os três têm de dar exatamente os mesmos números.
//
// A conta é a de `casosCartoes.ts` («hoje» é 15/07/2026) com as compras parceladas de
// `casosParcelas.ts` e mais três movimentos em agosto. Os valores esperados são cêntimos escritos À
// MÃO, com a soma ao lado. NUNCA se obtêm chamando as funções sob teste.
//
// Como se lê o extrato (regras de `utils/lancamentos/transacoes.ts`):
//  - mais recente primeiro; no mesmo dia, pela ordem do `id` do lançamento que está por trás
//    (a fixa e a parcela sem lançamento usam o id delas);
//  - ficam de fora: o ajuste de reconciliação, o espelho de uma fixa paga, o espelho de uma parcela
//    paga (a parcela entra pela sua própria linha) e a recarga da frota;
//  - fixas e parcelas só entram nos meses já resolvidos: num mês passado, todas as ativas; no mês
//    de hoje e depois, só as pagas à mão ou (débito direto) já cobradas até hoje;
//  - a data de uma parcela paga é a do lançamento que o pagamento criou;
//  - o total de um dia (só com 2 ou mais movimentos) é o que entrou menos o que saiu, no dia todo;
//  - um reembolso é uma despesa de valor negativo: conta como dinheiro que voltou.

import type { DespesaCorrente, Receita } from "../types";
import type { DadosTransacoes } from "../utils/lancamentos/transacoes";
import {
  despesasCartoes,
  fixasCartoes,
  receitasCartoes,
  transferenciasCartoes,
  veiculoCartoes,
} from "./casosCartoes";
import { despesasParcelas, parcelasConta } from "./casosParcelas";

export const HOJE_EXTRATO = "2026-07-15";
export const MES_ATUAL_EXTRATO = "2026-07";

/** Cinco movimentos em agosto (um mês que ainda não chegou) para o extrato não ficar vazio. O dia
 *  7 tem uma despesa e um reembolso: prova que o total do dia conta o reembolso como dinheiro que
 *  voltou (sem ele, a conta era -110,00 e não -50,00). */
const despesasAgosto: DespesaCorrente[] = [
  {
    id: "dE1",
    descricao: "Renda",
    valor: 60000,
    data: "2026-08-03",
    categoria: "Casa",
    contaCartao: "Conta D",
    nota: "Contrato 2026",
  },
  {
    id: "dE2",
    descricao: "Mercado",
    valor: 4250,
    data: "2026-08-03",
    categoria: "Alimentação",
    contaCartao: "Conta D",
  },
  {
    id: "dE3",
    descricao: "Hotel",
    valor: 8000,
    data: "2026-08-07",
    categoria: "Lazer",
    contaCartao: "Conta D",
  },
  {
    id: "dE4",
    descricao: "Reembolso",
    valor: -3000,
    data: "2026-08-07",
    categoria: "Lazer",
    contaCartao: "Conta D",
    origem: "reemb",
  },
];
const receitasAgosto: Receita[] = [
  {
    id: "rE1",
    descricao: "Prémio",
    valor: 30000,
    data: "2026-08-05",
    fonte: "Freelance",
    conta: "Conta D",
  },
];

export const despesasExtrato = [...despesasCartoes, ...despesasParcelas, ...despesasAgosto];
export const receitasExtrato = [...receitasCartoes, ...receitasAgosto];
export const parcelasExtrato = parcelasConta;
export const fixasExtrato = fixasCartoes;
export const transferenciasExtrato = transferenciasCartoes;
export const veiculoExtrato = veiculoCartoes;

export const dadosExtrato: DadosTransacoes = {
  receitas: receitasExtrato,
  despesasCorrentes: despesasExtrato,
  despesasFixas: fixasExtrato,
  parcelas: parcelasExtrato,
  transferencias: transferenciasExtrato,
  veiculo: veiculoExtrato,
};

// ---------------------------------------------------------------------------------------------
// O que o ecrã tem de mostrar (cêntimos à mão)
// ---------------------------------------------------------------------------------------------

export interface LinhaEsperada {
  titulo: string;
  /** A segunda linha: «categoria · nota · conta». */
  detalhe: string;
  /** O dinheiro entrou (verde, com «+»). */
  entrada: boolean;
  /** Sempre positivo. */
  valor: number;
}

export interface DiaEsperado {
  /** «Sexta, 24 out». */
  rotulo: string;
  /** O líquido do dia (positivo entrou mais); null com um movimento só (não se mostra). */
  total: number | null;
  linhas: LinhaEsperada[];
}

export interface CasoMesExtrato {
  mes: string;
  rotulo: string;
  /** O número da «N transações». */
  contagem: number;
  dias: DiaEsperado[];
}

const s = (titulo: string, detalhe: string, valor: number): LinhaEsperada => ({
  titulo,
  detalhe,
  entrada: false,
  valor,
});
const en = (titulo: string, detalhe: string, valor: number): LinhaEsperada => ({
  titulo,
  detalhe,
  entrada: true,
  valor,
});
const FATURA = "Pagamento de fatura · Conta D";

export const CASOS_EXTRATO: CasoMesExtrato[] = [
  {
    // Junho: um mês passado. As duas fixas ativas e todas as parcelas do plano que cobrem junho
    // entram, pagas ou não (Telemóvel, Sofá e Máquina de lavar).
    mes: "2026-06",
    rotulo: "junho 2026",
    contagem: 13,
    dias: [
      {
        rotulo: "Domingo, 28 jun",
        total: null,
        linhas: [s("Compra", "Compras · Mastercard B", 2500)],
      },
      {
        // Mercado 150,00 + Ginásio 20,00 (a fixa em débito direto, que vence a 20) = -170,00.
        rotulo: "Sábado, 20 jun",
        total: -17000,
        linhas: [
          s("Mercado", "Alimentação · Conta D", 15000),
          s("Ginásio", "Saúde · Conta D", 2000),
        ],
      },
      {
        rotulo: "Segunda, 15 jun",
        total: null,
        linhas: [s("Compra", "Compras · Amex Platinum", 8000)],
      },
      { rotulo: "Sexta, 12 jun", total: null, linhas: [s("Compra", "Compras · Visa A", 8000)] },
      // A data do Sofá é a do lançamento do pagamento (11/06), não o dia 10 do vencimento.
      { rotulo: "Quinta, 11 jun", total: null, linhas: [s("Sofá (2/6)", "Casa", 10000)] },
      {
        rotulo: "Quarta, 10 jun",
        total: null,
        linhas: [s("Compra", "Compras · Mastercard B", 7500)],
      },
      {
        rotulo: "Segunda, 8 jun",
        total: null,
        linhas: [s("Máquina de lavar (1/4)", "Casa", 12500)],
      },
      { rotulo: "Sexta, 5 jun", total: null, linhas: [s("Compra", "Compras · Visa A", 25000)] },
      { rotulo: "Terça, 2 jun", total: null, linhas: [s("Casa", "Carga Elétrica · Visa A", 4500)] },
      {
        // Saem o Seguro 30,00 (a fixa, sem dia, cai no dia 1) e o Telemóvel 100,00 (sem pagamento
        // registado, também no dia 1); entra o Salário 2000,00: +1870,00. No mesmo dia, pelo id (fA,
        // pA, rD1).
        rotulo: "Segunda, 1 jun",
        total: 187000,
        linhas: [
          s("Seguro", "Casa · Visa A", 3000),
          s("Telemóvel (1/3)", "Compras · Visa A", 10000),
          en("Salário", "Salário · Conta D", 200000),
        ],
      },
    ],
  },
  {
    // Julho: o mês de hoje (15/07). Só entram as parcelas pagas à mão (o Sofá); o Telemóvel, em
    // débito direto, só sai a 31/07; as fixas de julho também não saíram.
    mes: "2026-07",
    rotulo: "julho 2026",
    contagem: 15,
    dias: [
      { rotulo: "Sábado, 18 jul", total: null, linhas: [s("Compra", "Compras · Visa A", 4000)] },
      {
        // Jantar 80,00 + pagamento da fatura 50,00 = -130,00.
        rotulo: "Terça, 14 jul",
        total: -13000,
        linhas: [
          s("Jantar", "Alimentação · Conta D", 8000),
          s("Pagamento da fatura", FATURA, 5000),
        ],
      },
      {
        // Pagamento 30,00 + Sofá 100,00 - Cashback 15,00 = -115,00. Pelo id: dD5, mB7, rA1.
        rotulo: "Domingo, 12 jul",
        total: -11500,
        linhas: [
          s("Pagamento da fatura", FATURA, 3000),
          s("Sofá (3/6)", "Casa", 10000),
          en("Cashback", "Cashback · Visa A", 1500),
        ],
      },
      {
        // Projeto 450,00 - transferência 150,00 = +300,00. A transferência diz de onde para onde.
        rotulo: "Sexta, 10 jul",
        total: 30000,
        linhas: [
          en("Projeto", "Freelance · Conta D", 45000),
          s("Conta D → Mastercard B", "Transferência · Conta D", 15000),
        ],
      },
      {
        rotulo: "Quinta, 9 jul",
        total: null,
        linhas: [s("Compra", "Compras · Mastercard B", 9000)],
      },
      // O reembolso é dinheiro que voltou: verde, com «+», e o valor sem o sinal do número.
      { rotulo: "Quarta, 8 jul", total: null, linhas: [en("Reembolso", "Compras · Visa A", 2000)] },
      { rotulo: "Domingo, 5 jul", total: null, linhas: [s("Pagamento da fatura", FATURA, 5000)] },
      {
        rotulo: "Sábado, 4 jul",
        total: null,
        linhas: [s("Mercado", "Alimentação · Conta D", 28000)],
      },
      { rotulo: "Sexta, 3 jul", total: null, linhas: [s("Compra", "Compras · Visa A", 6000)] },
      {
        rotulo: "Quinta, 2 jul",
        total: null,
        linhas: [s("Compra", "Compras · Amex Platinum", 5000)],
      },
      {
        rotulo: "Quarta, 1 jul",
        total: null,
        linhas: [en("Salário", "Salário · Conta D", 200000)],
      },
    ],
  },
  {
    // Agosto: ainda não chegou. Só os cinco movimentos já registados; nenhuma parcela nem fixa.
    mes: "2026-08",
    rotulo: "agosto 2026",
    contagem: 5,
    dias: [
      {
        // Hotel 80,00 saiu e o Reembolso de 30,00 voltou: -80,00 + 30,00 = -50,00. Pelo id: dE3, dE4.
        rotulo: "Sexta, 7 ago",
        total: -5000,
        linhas: [s("Hotel", "Lazer · Conta D", 8000), en("Reembolso", "Lazer · Conta D", 3000)],
      },
      {
        rotulo: "Quarta, 5 ago",
        total: null,
        linhas: [en("Prémio", "Freelance · Conta D", 30000)],
      },
      {
        // Renda 600,00 + Mercado 42,50 = -642,50. A nota entra no meio.
        rotulo: "Segunda, 3 ago",
        total: -64250,
        linhas: [
          s("Renda", "Casa · Contrato 2026 · Conta D", 60000),
          s("Mercado", "Alimentação · Conta D", 4250),
        ],
      },
    ],
  },
  {
    // Janeiro de 2027 (virada de ano): só a compra do cartão B; o Portátil ainda não está resolvido.
    mes: "2027-01",
    rotulo: "janeiro 2027",
    contagem: 1,
    dias: [
      {
        rotulo: "Domingo, 3 jan",
        total: null,
        linhas: [s("Compra", "Compras · Mastercard B", 3000)],
      },
    ],
  },
];

// ---------------------------------------------------------------------------------------------
// Filtros, em julho de 2026 (cada um dá os títulos pela ordem do extrato)
// ---------------------------------------------------------------------------------------------

export interface CasoFiltroExtrato {
  nome: string;
  mes: string;
  categoria?: string;
  conta?: string;
  busca?: string;
  de?: string;
  ate?: string;
  /** Os títulos que sobram, pela ordem do extrato. */
  titulos: string[];
}

export const CASOS_FILTRO_EXTRATO: CasoFiltroExtrato[] = [
  {
    // As três receitas de julho: Cashback (12), Projeto (10) e Salário (1).
    nome: "categoria Receita",
    mes: "2026-07",
    categoria: "Receita",
    titulos: ["Cashback", "Projeto", "Salário"],
  },
  {
    // 15 movimentos - 3 receitas - 1 transferência = 11 (inclui o reembolso e a parcela).
    nome: "categoria Despesa",
    mes: "2026-07",
    categoria: "Despesa",
    titulos: [
      "Compra",
      "Jantar",
      "Pagamento da fatura",
      "Pagamento da fatura",
      "Sofá (3/6)",
      "Compra",
      "Reembolso",
      "Pagamento da fatura",
      "Mercado",
      "Compra",
      "Compra",
    ],
  },
  {
    nome: "categoria Transferência interna",
    mes: "2026-07",
    categoria: "Transferência interna",
    titulos: ["Conta D → Mastercard B"],
  },
  {
    // Os pagamentos de fatura são da categoria «Cartão de Crédito»: ficam de fora.
    nome: "categoria Alimentação",
    mes: "2026-07",
    categoria: "Alimentação",
    titulos: ["Jantar", "Mercado"],
  },
  {
    // A conta Visa A: duas compras, o reembolso e o cashback (uma receita com a conta).
    nome: "conta Visa A",
    mes: "2026-07",
    conta: "Visa A",
    titulos: ["Compra", "Cashback", "Reembolso", "Compra"],
  },
  {
    // O cashback é receita: a categoria Compras (só despesas) deixa-o de fora.
    nome: "conta Visa A e categoria Compras",
    mes: "2026-07",
    conta: "Visa A",
    categoria: "Compras",
    titulos: ["Compra", "Reembolso", "Compra"],
  },
  {
    nome: "busca por maiúsculas e minúsculas",
    mes: "2026-07",
    busca: "MERCADO",
    titulos: ["Mercado"],
  },
  {
    nome: "busca bate com o título de três pagamentos",
    mes: "2026-07",
    busca: "fatura",
    titulos: ["Pagamento da fatura", "Pagamento da fatura", "Pagamento da fatura"],
  },
  {
    // De 10 a 12 de julho, os dois dias inclusive.
    nome: "período de 10 a 12",
    mes: "2026-07",
    de: "2026-07-10",
    ate: "2026-07-12",
    titulos: ["Pagamento da fatura", "Sofá (3/6)", "Cashback", "Projeto", "Conta D → Mastercard B"],
  },
  {
    // Ignora os acentos: «premio» encontra «Prémio».
    nome: "busca sem acentos",
    mes: "2026-08",
    busca: "premio",
    titulos: ["Prémio"],
  },
  { nome: "busca sem resultados", mes: "2026-07", busca: "xyz", titulos: [] },
];
