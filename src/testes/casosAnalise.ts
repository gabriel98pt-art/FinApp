// Prova de paridade da Análise (fase P7a, só leitura): a MESMA conta fictícia e os mesmos valores
// esperados correm sobre a função pura (`utils/analise/casosAnalise.test.ts`), na página da web
// (`pages/AnaliseParidade.test.tsx`, vitest) e no ecrã da app nativa
// (`movel/ecras/EcraAnalise.test.tsx`, jest). Os três têm de dar exatamente os mesmos números e os
// mesmos textos.
//
// Os valores esperados são cêntimos escritos À MÃO, com a conta ao lado. NUNCA se obtêm chamando
// `analisarMes` ou outra função sob teste. «Hoje» é 15/07/2026 (uma quarta-feira).
//
// Como se lê a conta (regras de `utils/analise/analise.ts`):
//  - receitas e despesas de cada mês são em FLUXO DE CAIXA: pela data real de cada lançamento;
//  - ficam fora das despesas: o pagamento de uma fatura (origem fat), o ajuste de saldo (recon) e
//    a recarga paga pela frota; as transferências nunca são gasto;
//  - uma despesa fixa marcada como paga entra no dia do vencimento, a não ser que tenha o
//    lançamento-espelho (aí entra por esse); uma fixa em débito automático conta sozinha nos meses
//    já passados e, no mês de hoje, só a partir do dia do vencimento (a Netflix vence a 20: em
//    julho ainda não conta); meses depois de hoje não contam fixas;
//  - o primeiro mês de dados é março; só os meses a partir dele entram nas janelas e nas médias;
//  - taxa = saldo ÷ receitas, arredondada; a média das taxas é a média arredondada das taxas;
//  - «vs a média» usa os meses ANTES do escolhido; com a média abaixo de € 50 (ou na sobra) a
//    variação vem em euros.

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
import type { PeriodoAnalise } from "../utils/analise/analise";

export const HOJE_ANALISE = "2026-07-15";

const VISA = "Visa";

export const cfgAnalise: ConfigConta = {
  ...CONFIG_PADRAO,
  contasCartoes: ["Conta", VISA],
  tipoCartao: { Conta: "debit", [VISA]: "credit" },
  diaInicioSemana: 1,
};

// ---------------------------------------------------------------------------------------------
// A conta completa (março a julho)
// ---------------------------------------------------------------------------------------------

//  Receitas por mês: mar 2000,00 | abr 2300,00 | mai 2000,00 | jun 2450,00 | jul 2250,00.
export const receitasAnalise: Receita[] = [
  { id: "rA1", descricao: "Salário", valor: 200000, data: "2026-03-01", fonte: "Salário" },
  { id: "rA2", descricao: "Salário", valor: 200000, data: "2026-04-01", fonte: "Salário" },
  { id: "rA3", descricao: "Projeto", valor: 30000, data: "2026-04-20", fonte: "Freelance" },
  { id: "rA4", descricao: "Salário", valor: 200000, data: "2026-05-02", fonte: "Salário" },
  { id: "rA5", descricao: "Salário", valor: 200000, data: "2026-06-01", fonte: "Salário" },
  { id: "rA6", descricao: "Projeto", valor: 45000, data: "2026-06-18", fonte: "Freelance" },
  { id: "rA7", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Salário" },
  { id: "rA8", descricao: "Projeto", valor: 25000, data: "2026-07-10", fonte: "Freelance" },
  // Ajuste de saldo: fora dos totais.
  {
    id: "rA9",
    descricao: "Ajuste",
    valor: 999,
    data: "2026-07-03",
    fonte: "Salário",
    origem: "recon",
  },
];

export const despesasAnalise: DespesaCorrente[] = [
  // ---- março ----
  { id: "dA01", descricao: "Mercado", valor: 40000, data: "2026-03-05", categoria: "Alimentação" },
  { id: "dA02", descricao: "Cinema", valor: 10000, data: "2026-03-20", categoria: "Lazer" },
  {
    id: "dA03",
    descricao: "Telemóvel 1/3",
    valor: 30000,
    data: "2026-03-15",
    categoria: "Compras",
    origem: "parc",
    parcelaId: "pA1",
    parcelaMes: "2026-03",
  },
  // ---- abril ----
  { id: "dA04", descricao: "Mercado", valor: 35000, data: "2026-04-03", categoria: "Alimentação" },
  {
    id: "dA05",
    descricao: "Restaurante",
    valor: 12000,
    data: "2026-04-18",
    categoria: "Alimentação",
  },
  {
    id: "dA06",
    descricao: "Telemóvel 2/3",
    valor: 30000,
    data: "2026-04-15",
    categoria: "Compras",
    origem: "parc",
    parcelaId: "pA1",
    parcelaMes: "2026-04",
  },
  // ---- maio ----
  { id: "dA07", descricao: "Mercado", valor: 38000, data: "2026-05-04", categoria: "Alimentação" },
  { id: "dA08", descricao: "Presente", valor: 15000, data: "2026-05-28", categoria: "Lazer" },
  {
    id: "dA09",
    descricao: "Telemóvel 3/3",
    valor: 30000,
    data: "2026-05-15",
    categoria: "Compras",
    origem: "parc",
    parcelaId: "pA1",
    parcelaMes: "2026-05",
  },
  {
    id: "dA10",
    descricao: "Eletrodoméstico",
    valor: 60000,
    data: "2026-05-20",
    categoria: "Compras",
  },
  // Pagamento de fatura: fora das despesas.
  {
    id: "dA11",
    descricao: "Pagamento da fatura",
    valor: 50000,
    data: "2026-05-25",
    categoria: "Cartão de Crédito",
    origem: "fat",
    fatCartao: VISA,
    fatMes: "2026-05",
  },
  // ---- junho ----
  { id: "dA12", descricao: "Mercado", valor: 42000, data: "2026-06-02", categoria: "Alimentação" },
  { id: "dA13", descricao: "Mercado", valor: 18000, data: "2026-06-16", categoria: "Alimentação" },
  // O espelho da fixa Internet, paga em junho: conta por ele, não pelo vencimento.
  {
    id: "dA14",
    descricao: "Internet",
    valor: 4000,
    data: "2026-06-09",
    categoria: "Casa",
    origem: "fixa",
    fixaId: "fA3",
    fixaMes: "2026-06",
  },
  { id: "dA15", descricao: "Cinema", valor: 9000, data: "2026-06-27", categoria: "Lazer" },
  { id: "dA16", descricao: "Farmácia", valor: 3000, data: "2026-06-22", categoria: "Saúde" },
  // ---- julho ----
  { id: "dA17", descricao: "Café", valor: 800, data: "2026-07-02", categoria: "Alimentação" },
  { id: "dA18", descricao: "Mercado", valor: 36000, data: "2026-07-03", categoria: "Alimentação" },
  {
    id: "dA19",
    descricao: "Restaurante",
    valor: 9000,
    data: "2026-07-11",
    categoria: "Alimentação",
  },
  { id: "dA20", descricao: "Dentista", valor: 9500, data: "2026-07-09", categoria: "Saúde" },
  { id: "dA21", descricao: "Cinema", valor: 4000, data: "2026-07-14", categoria: "Lazer" },
  { id: "dA22", descricao: "Taxa", valor: 2000, data: "2026-07-13", categoria: "Outros" },
];

export const fixasAnalise: DespesaFixa[] = [
  // Renda: paga em todos os meses, sem lançamento-espelho (conta no dia 5).
  {
    id: "fA1",
    descricao: "Renda",
    valor: 60000,
    categoria: "Casa",
    diaVencimento: 5,
    inicio: "2026-03",
    pagoPorMes: {
      "2026-03": true,
      "2026-04": true,
      "2026-05": true,
      "2026-06": true,
      "2026-07": true,
    },
  },
  // Netflix: débito automático no cartão, vence a 20. Conta de março a junho; em julho (hoje é 15)
  // ainda não.
  {
    id: "fA2",
    descricao: "Netflix",
    valor: 1500,
    categoria: "Assinaturas",
    diaVencimento: 20,
    inicio: "2026-03",
    contaCartao: VISA,
    autoDebit: true,
    pagoPorMes: {},
  },
  // Internet: paga só em junho, com espelho (dA14).
  {
    id: "fA3",
    descricao: "Internet",
    valor: 4000,
    categoria: "Casa",
    diaVencimento: 9,
    inicio: "2026-03",
    pagoPorMes: { "2026-06": true },
  },
];

export const parcelasAnalise: Parcela[] = [
  {
    id: "pA1",
    descricao: "Telemóvel",
    total: 90000,
    numParcelas: 3,
    primeiroMes: "2026-03",
    categoria: "Compras",
    pagoPorMes: { "2026-03": true, "2026-04": true, "2026-05": true },
  },
];

export const transferenciasAnalise: Transferencia[] = [
  { id: "tA1", data: "2026-05-10", de: "Conta", para: VISA, valor: 50000 },
];

//  Veículo: mai 250,00 (oficina) | jun 70,00 (carga) + 50,00 (seguro) | jul 65,00 + 50,00.
//  A recarga da frota não conta.
export const veiculoAnalise: DadosVeiculo = {
  cargas: [
    { id: "cA1", data: "2026-06-14", custo: 7000, local: "Posto A" },
    { id: "cA2", data: "2026-07-08", custo: 6500, local: "Posto B" },
    { id: "cA3", data: "2026-07-09", custo: 8000, local: "Frota", frota: true },
  ],
  despesas: [
    {
      id: "vA1",
      data: "2026-05-22",
      valor: 25000,
      categoria: "Manutenção",
      descricao: "Oficina",
    },
  ],
  despesasFixas: [
    {
      id: "vF1",
      descricao: "Seguro auto",
      valor: 5000,
      categoria: "Seguro",
      diaVencimento: 12,
      pagoPorMes: { "2026-06": true, "2026-07": true },
    },
  ],
  quilometragem: [],
};

const SEM_VEICULO: DadosVeiculo = {
  cargas: [],
  despesas: [],
  despesasFixas: [],
  quilometragem: [],
};

// ---------------------------------------------------------------------------------------------
// As contas
// ---------------------------------------------------------------------------------------------

export interface ContaAnalise {
  receitas: Receita[];
  despesas: DespesaCorrente[];
  fixas: DespesaFixa[];
  parcelas: Parcela[];
  transferencias: Transferencia[];
  veiculo: DadosVeiculo;
}

const completa: ContaAnalise = {
  receitas: receitasAnalise,
  despesas: despesasAnalise,
  fixas: fixasAnalise,
  parcelas: parcelasAnalise,
  transferencias: transferenciasAnalise,
  veiculo: veiculoAnalise,
};

export const CONTAS_ANALISE: Record<"completa" | "vazia" | "umMes" | "semReceitas", ContaAnalise> =
  {
    completa,
    vazia: {
      receitas: [],
      despesas: [],
      fixas: [],
      parcelas: [],
      transferencias: [],
      veiculo: SEM_VEICULO,
    },
    // Só julho: uma receita e duas despesas.
    umMes: {
      receitas: [receitasAnalise[6]],
      despesas: [despesasAnalise[17], despesasAnalise[18]],
      fixas: [],
      parcelas: [],
      transferencias: [],
      veiculo: SEM_VEICULO,
    },
    // A conta completa, sem nenhuma receita.
    semReceitas: { ...completa, receitas: [] },
  };

// ---------------------------------------------------------------------------------------------
// Os casos
// ---------------------------------------------------------------------------------------------

interface VariacaoEsperada {
  pct: number | null;
  euros: number | null;
  sentido: -1 | 0 | 1 | null;
  pior: boolean | null;
}

/** Uma linha de «vs a média»: o que se vê e o que o leitor de ecrã diz do chip. */
interface LinhaVsEsperada extends VariacaoEsperada {
  nome: string;
  atual: number;
  media: number | null;
  sub: string;
  valor: string;
  chip: string | null;
  leitura: string | null;
}

interface CategoriaEsperada extends VariacaoEsperada {
  categoria: string;
  atual: number;
  serie: number[];
  sub: string;
  chip: string | null;
  leitura: string | null;
}

interface BarraEsperada {
  rotulo: string;
  intervalo: string;
  valor: number;
  estado: "passada" | "atual" | "futura";
}

interface MaiorGastoEsperado {
  chave: string;
  titulo: string;
  data: string;
  categoria: string;
  valor: number;
  sub: string;
  valorTexto: string;
}

export interface CasoAnalise {
  nome: string;
  conta: keyof typeof CONTAS_ANALISE;
  mes: string;
  periodo: PeriodoAnalise;
  diaInicioSemana: 0 | 1;
  vazio: boolean;
  /** Receitas e despesas de cada mês da janela, do mais antigo ao escolhido. */
  meses: { mes: string; receitas: number; despesas: number; saldo: number; taxa: number | null }[];
  taxa: {
    atual: number | null;
    media: number | null;
    guardou: number;
    gastouAMais: number;
    receitas: number;
  };
  mesesNaMedia: number;
  /** `null`: nenhum mês antes, por isso o cartão não aparece; sem a chave não se confere. */
  vsMedia?: { despesas: LinhaVsEsperada; receitas: LinhaVsEsperada; sobra: LinhaVsEsperada } | null;
  semanas: { barras: BarraEsperada[]; media: number | null };
  /** Sem a chave, o caso não as confere (estão no caso de julho). */
  categorias?: CategoriaEsperada[];
  maioresGastos?: MaiorGastoEsperado[];
  /** Os textos que têm de estar no ecrã, tal e qual (cada um pelo menos uma vez). */
  textos: string[];
  /** Os textos que NÃO podem estar no ecrã. */
  ausentes: string[];
  /** Os nomes acessíveis que têm de existir (o anel, os gráficos e os chips). */
  leituras: string[];
  /** Os rótulos de mês do eixo do gráfico de linhas. */
  eixo?: string[];
  /** Os pontos (x, y) do gráfico de linhas, no quadro 326 × 110, para um gráfico pequeno. */
  pontos?: { receitas: { x: number; y: number }[]; despesas: { x: number; y: number }[] };
  /** As alturas das barras das semanas (% da coluna) e das mini-barras (pontos). */
  alturasSemanas?: number[];
  alturasMini?: Record<string, number[]>;
}

const SEM_VARIACAO: VariacaoEsperada = { pct: null, euros: null, sentido: null, pior: null };

export const CASOS_ANALISE: CasoAnalise[] = [
  // =========================================================================================
  // 1. Julho (o mês de hoje, a meio), 6 meses, semanas a começar na segunda
  // =========================================================================================
  //  Receitas (rA9 fora): jul 200000 + 25000 = 225000.
  //  Despesas de julho: correntes 800 + 36000 + 9000 + 9500 + 4000 + 2000 = 61300; Renda 60000
  //  (paga, dia 5); Netflix não (vence a 20); carga 6500 (a da frota não conta); seguro 5000
  //  (paga, dia 12) → 61300 + 60000 + 6500 + 5000 = 132800.
  //  Meses: mar 141500 | abr 138500 | mai 229500 | jun 149500 | jul 132800 (contas abaixo).
  //  Mar: 40000 + 10000 + 30000 (parc) + 60000 (Renda) + 1500 (Netflix) = 141500.
  //  Abr: 35000 + 12000 + 30000 + 60000 + 1500 = 138500.
  //  Mai: 38000 + 15000 + 30000 + 60000 (eletro) + 60000 (Renda) + 1500 + 25000 (oficina) = 229500.
  //  Jun: 42000 + 18000 + 4000 + 9000 + 3000 = 76000; + 60000 + 1500 + 7000 + 5000 = 149500.
  //  Saldos: 58500 | 91500 | −29500 | 95500 | 92200.
  //  Taxas: 58500/200000 = 29,25 → 29 | 91500/230000 = 39,78 → 40 | −29500/200000 = −14,75 → −15
  //         | 95500/245000 = 38,98 → 39 | 92200/225000 = 40,98 → 41.
  //  Média das taxas: (29 + 40 − 15 + 39 + 41) / 5 = 134 / 5 = 26,8 → 27.
  //  Média dos 4 meses antes de julho (mar a jun):
  //    despesas 659000 / 4 = 164750 | receitas 875000 / 4 = 218750 | sobra 216000 / 4 = 54000.
  //  Despesas: 132800 contra 164750 → −31950 / 164750 = −19,39% → −19 (menos, melhor).
  //  Receitas: 225000 contra 218750 → +6250 / 218750 = 2,86% → 3 (mais, melhor).
  //  Sobra (sempre euros): 92200 − 54000 = 38200 → € 382.
  {
    nome: "julho: o mês de hoje a meio, 6 meses, semana a começar na segunda",
    conta: "completa",
    mes: "2026-07",
    periodo: 6,
    diaInicioSemana: 1,
    vazio: false,
    meses: [
      { mes: "2026-03", receitas: 200000, despesas: 141500, saldo: 58500, taxa: 29 },
      { mes: "2026-04", receitas: 230000, despesas: 138500, saldo: 91500, taxa: 40 },
      { mes: "2026-05", receitas: 200000, despesas: 229500, saldo: -29500, taxa: -15 },
      { mes: "2026-06", receitas: 245000, despesas: 149500, saldo: 95500, taxa: 39 },
      { mes: "2026-07", receitas: 225000, despesas: 132800, saldo: 92200, taxa: 41 },
    ],
    taxa: { atual: 41, media: 27, guardou: 92200, gastouAMais: 0, receitas: 225000 },
    mesesNaMedia: 4,
    vsMedia: {
      despesas: {
        nome: "Despesas",
        atual: 132800,
        media: 164750,
        pct: -19,
        euros: null,
        sentido: -1,
        pior: false,
        sub: "média € 1.648",
        valor: "€ 1.328",
        chip: "▼ 19%",
        leitura: "19% abaixo da média, melhor",
      },
      receitas: {
        nome: "Receitas",
        atual: 225000,
        media: 218750,
        pct: 3,
        euros: null,
        sentido: 1,
        pior: false,
        sub: "média € 2.188",
        valor: "€ 2.250",
        chip: "▲ 3%",
        leitura: "3% acima da média, melhor",
      },
      sobra: {
        nome: "Sobra",
        atual: 92200,
        media: 54000,
        pct: null,
        euros: 38200,
        sentido: 1,
        pior: false,
        sub: "média € 540",
        valor: "€ 922",
        chip: "▲ € 382",
        leitura: "€ 382 acima da média, melhor",
      },
    },
    //  Semanas (segunda a domingo; julho começa a uma quarta): 29/06–05/07, 06/07–12/07,
    //  13/07–19/07, 20/07–26/07, 27/07–02/08.
    //  S1: 800 (2/7) + 36000 (3/7) + 60000 (Renda, 5/7) = 96800.
    //  S2: 6500 (8/7) + 9500 (9/7) + 9000 (11/7) + 5000 (seguro, 12/7) = 30000.
    //  S3: 2000 (13/7) + 4000 (14/7) = 6000. Hoje (15/7) está na S3. S4 e S5: 0, ainda não começaram.
    //  Média das que já começaram: (96800 + 30000 + 6000) / 3 = 44266,67 → 44267.
    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "29/06 – 05/07", valor: 96800, estado: "passada" },
        { rotulo: "S2", intervalo: "06/07 – 12/07", valor: 30000, estado: "passada" },
        { rotulo: "S3", intervalo: "13/07 – 19/07", valor: 6000, estado: "atual" },
        { rotulo: "S4", intervalo: "20/07 – 26/07", valor: 0, estado: "futura" },
        { rotulo: "S5", intervalo: "27/07 – 02/08", valor: 0, estado: "futura" },
      ],
      media: 44267,
    },
    //  Categorias de julho: Casa 60000 | Alimentação 800 + 36000 + 9000 = 45800 | Veículo
    //  6500 + 5000 = 11500 | Saúde 9500 | Lazer 4000 | Outros 2000 → as 4 maiores.
    //  Séries (mar a jul): Casa 60000, 60000, 60000, 64000 (Renda + Internet), 60000.
    //  Alimentação 40000, 47000, 38000, 60000, 45800. Veículo 0, 0, 25000, 12000, 11500.
    //  Saúde 0, 0, 0, 3000, 9500.
    //  Casa: média antes 244000/4 = 61000; −1000/61000 = −1,64% → −2.
    //  Alimentação: 185000/4 = 46250; −450/46250 = −0,97% → −1.
    //  Veículo: 37000/4 = 9250; +2250/9250 = 24,3% → 24 (mais, pior).
    //  Saúde: 3000/4 = 750, abaixo de € 50 → euros: 9500 − 750 = 8750 → € 88 (mais, pior).
    categorias: [
      {
        categoria: "Casa",
        atual: 60000,
        serie: [60000, 60000, 60000, 64000, 60000],
        pct: -2,
        euros: null,
        sentido: -1,
        pior: false,
        sub: "€ 600,00",
        chip: "▼ 2%",
        leitura: "2% abaixo da média, melhor",
      },
      {
        categoria: "Alimentação",
        atual: 45800,
        serie: [40000, 47000, 38000, 60000, 45800],
        pct: -1,
        euros: null,
        sentido: -1,
        pior: false,
        sub: "€ 458,00",
        chip: "▼ 1%",
        leitura: "1% abaixo da média, melhor",
      },
      {
        categoria: "Veículo",
        atual: 11500,
        serie: [0, 0, 25000, 12000, 11500],
        pct: 24,
        euros: null,
        sentido: 1,
        pior: true,
        sub: "€ 115,00",
        chip: "▲ 24%",
        leitura: "24% acima da média, pior",
      },
      {
        categoria: "Saúde",
        atual: 9500,
        serie: [0, 0, 0, 3000, 9500],
        pct: null,
        euros: 8750,
        sentido: 1,
        pior: true,
        sub: "€ 95,00",
        chip: "▲ € 88",
        leitura: "€ 88 acima da média, pior",
      },
    ],
    //  Maiores gastos de julho: Renda 60000 (5/7), Mercado 36000 (3/7), Dentista 9500 (9/7).
    maioresGastos: [
      {
        chave: "fixa-fA1-2026-07",
        titulo: "Renda",
        data: "2026-07-05",
        categoria: "Casa",
        valor: 60000,
        sub: "5 jul · Casa",
        valorTexto: "€ 600,00",
      },
      {
        chave: "despesa-dA18",
        titulo: "Mercado",
        data: "2026-07-03",
        categoria: "Alimentação",
        valor: 36000,
        sub: "3 jul · Alimentação",
        valorTexto: "€ 360,00",
      },
      {
        chave: "despesa-dA20",
        titulo: "Dentista",
        data: "2026-07-09",
        categoria: "Saúde",
        valor: 9500,
        sub: "9 jul · Saúde",
        valorTexto: "€ 95,00",
      },
    ],
    textos: [
      "Taxa de poupança",
      "41%",
      "Guardou € 922 de € 2.250",
      "Média dos 5 meses: 27%",
      "Receitas vs despesas",
      "5 meses",
      "Julho vs a sua média",
      "Despesas",
      "média € 1.648",
      "€ 1.328",
      "▼ 19%",
      "Receitas",
      "média € 2.188",
      "€ 2.250",
      "▲ 3%",
      "Sobra",
      "média € 540",
      "€ 922",
      "▲ € 382",
      "Gasto por semana",
      "média € 443",
      "S1",
      "S2",
      "S3",
      "S4",
      "S5",
      "Categorias mês a mês",
      "últimos 5",
      "Casa",
      "Alimentação",
      "Veículo",
      "Saúde",
      "€ 600,00",
      "€ 458,00",
      "€ 115,00",
      "€ 95,00",
      "▼ 2%",
      "▼ 1%",
      "▲ 24%",
      "▲ € 88",
      "Maiores gastos do mês",
      "Renda",
      "5 jul · Casa",
      "Mercado",
      "3 jul · Alimentação",
      "Dentista",
      "9 jul · Saúde",
      "€ 360,00",
    ],
    // Lazer e Outros ficam de fora das 4 maiores; é um mês com histórico, sem a nota.
    ausentes: ["Lazer", "Outros", "Sem receitas neste mês", "Ainda não há dados para analisar"],
    leituras: [
      "Taxa de poupança: 41%",
      "Receitas e despesas de mar a jul. No último mês, receitas € 2.250 e despesas € 1.328. As receitas foram de € 2.000 a € 2.450, as despesas de € 1.328 a € 2.295.",
      "Gasto por semana. S1 (29/06 – 05/07): € 968; S2 (06/07 – 12/07): € 300; S3 (13/07 – 19/07): € 60, semana atual; S4 (20/07 – 26/07): € 0, ainda não começou; S5 (27/07 – 02/08): € 0, ainda não começou.",
      "19% abaixo da média, melhor",
      "3% acima da média, melhor",
      "€ 382 acima da média, melhor",
      "2% abaixo da média, melhor",
      "1% abaixo da média, melhor",
      "24% acima da média, pior",
      "€ 88 acima da média, pior",
    ],
    eixo: ["mar", "abr", "mai", "jun", "jul"],
    //  Barras: a maior (S1, 96800) a 88%; S2 = 30000/96800 × 88 = 27,27; S3 = 6000/96800 × 88 = 5,45.
    alturasSemanas: [88, 27.27, 5.45, 0, 0],
    //  Mini-barras (3 a 22): Veículo, máximo 25000 → 12000/25000 × 22 = 10,56; 11500/25000 × 22 =
    //  10,12. Saúde, máximo 9500 → 3000/9500 × 22 = 6,95.
    alturasMini: {
      Veículo: [3, 3, 22, 10.56, 10.12],
      Saúde: [3, 3, 3, 6.95, 22],
    },
  },

  // =========================================================================================
  // 2. O mesmo mês com a semana a começar no domingo
  // =========================================================================================
  //  Só as semanas mudam (28/06–04/07, 05/07–11/07, 12/07–18/07, 19/07–25/07, 26/07–01/08):
  //  S1: 800 + 36000 = 36800 | S2: 60000 (5/7) + 6500 + 9500 + 9000 (11/7) = 85000
  //  S3: 5000 (12/7) + 2000 + 4000 = 11000 (hoje, 15/7) | S4 e S5: 0.
  //  Média: (36800 + 85000 + 11000) / 3 = 44266,67 → 44267.
  {
    nome: "julho com a semana a começar no domingo",
    conta: "completa",
    mes: "2026-07",
    periodo: 6,
    diaInicioSemana: 0,
    vazio: false,
    meses: [
      { mes: "2026-03", receitas: 200000, despesas: 141500, saldo: 58500, taxa: 29 },
      { mes: "2026-04", receitas: 230000, despesas: 138500, saldo: 91500, taxa: 40 },
      { mes: "2026-05", receitas: 200000, despesas: 229500, saldo: -29500, taxa: -15 },
      { mes: "2026-06", receitas: 245000, despesas: 149500, saldo: 95500, taxa: 39 },
      { mes: "2026-07", receitas: 225000, despesas: 132800, saldo: 92200, taxa: 41 },
    ],
    taxa: { atual: 41, media: 27, guardou: 92200, gastouAMais: 0, receitas: 225000 },
    mesesNaMedia: 4,

    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "28/06 – 04/07", valor: 36800, estado: "passada" },
        { rotulo: "S2", intervalo: "05/07 – 11/07", valor: 85000, estado: "passada" },
        { rotulo: "S3", intervalo: "12/07 – 18/07", valor: 11000, estado: "atual" },
        { rotulo: "S4", intervalo: "19/07 – 25/07", valor: 0, estado: "futura" },
        { rotulo: "S5", intervalo: "26/07 – 01/08", valor: 0, estado: "futura" },
      ],
      media: 44267,
    },
    textos: [
      "Taxa de poupança",
      "41%",
      "Guardou € 922 de € 2.250",
      "Média dos 5 meses: 27%",
      "Receitas vs despesas",
      "5 meses",
      "Julho vs a sua média",
      "Despesas",
      "média € 1.648",
      "€ 1.328",
      "▼ 19%",
      "Receitas",
      "média € 2.188",
      "€ 2.250",
      "▲ 3%",
      "Sobra",
      "média € 540",
      "€ 922",
      "▲ € 382",
      "Gasto por semana",
      "média € 443",
      "S1",
      "S2",
      "S3",
      "S4",
      "S5",
      "Categorias mês a mês",
      "últimos 5",
      "Casa",
      "Alimentação",
      "Veículo",
      "Saúde",
      "€ 600,00",
      "€ 458,00",
      "€ 115,00",
      "€ 95,00",
      "▼ 2%",
      "▼ 1%",
      "▲ 24%",
      "▲ € 88",
      "Maiores gastos do mês",
      "Renda",
      "5 jul · Casa",
      "Mercado",
      "3 jul · Alimentação",
      "Dentista",
      "9 jul · Saúde",
      "€ 360,00",
    ],
    ausentes: [],
    leituras: [
      "Taxa de poupança: 41%",
      "Receitas e despesas de mar a jul. No último mês, receitas € 2.250 e despesas € 1.328. As receitas foram de € 2.000 a € 2.450, as despesas de € 1.328 a € 2.295.",
      "Gasto por semana. S1 (28/06 – 04/07): € 368; S2 (05/07 – 11/07): € 850; S3 (12/07 – 18/07): € 110, semana atual; S4 (19/07 – 25/07): € 0, ainda não começou; S5 (26/07 – 01/08): € 0, ainda não começou.",
      "19% abaixo da média, melhor",
      "3% acima da média, melhor",
      "€ 382 acima da média, melhor",
      "2% abaixo da média, melhor",
      "1% abaixo da média, melhor",
      "24% acima da média, pior",
      "€ 88 acima da média, pior",
    ],
  },

  // =========================================================================================
  // 3. Junho (mês passado), 3 meses: abril a junho
  // =========================================================================================
  //  Meses: abr 138500 | mai 229500 | jun 149500 (as contas do caso 1). Receitas 230000, 200000,
  //  245000. Taxas 40, −15, 39 → média (40 − 15 + 39) / 3 = 64 / 3 = 21,33 → 21.
  //  Antes de junho (3 meses: mar, abr, mai): despesas 509500 / 3 = 169833,33 → 169833 |
  //  receitas 630000 / 3 = 210000 | sobra (58500 + 91500 − 29500) = 120500 / 3 = 40166,67 → 40167.
  //  Despesas: 149500 contra 169833 → −20333 / 169833 = −11,97% → −12 (melhor).
  //  Receitas: 245000 contra 210000 → +35000 / 210000 = 16,67% → 17 (melhor).
  //  Sobra: 95500 − 40167 = 55333 → € 553.
  //  Gráfico pequeno (3 meses, quadro 326 × 110): teto = 245000 × 1,08 = 264600; x = 0, 163, 326;
  //  y = 110 − valor / 264600 × 110.
  //   receitas 230000 → 14,38 | 200000 → 26,86 | 245000 → 8,15
  //   despesas 138500 → 52,42 | 229500 → 14,59 | 149500 → 47,85
  {
    nome: "junho (mês passado), 3 meses",
    conta: "completa",
    mes: "2026-06",
    periodo: 3,
    diaInicioSemana: 1,
    vazio: false,
    meses: [
      { mes: "2026-04", receitas: 230000, despesas: 138500, saldo: 91500, taxa: 40 },
      { mes: "2026-05", receitas: 200000, despesas: 229500, saldo: -29500, taxa: -15 },
      { mes: "2026-06", receitas: 245000, despesas: 149500, saldo: 95500, taxa: 39 },
    ],
    taxa: { atual: 39, media: 21, guardou: 95500, gastouAMais: 0, receitas: 245000 },
    mesesNaMedia: 3,
    vsMedia: {
      despesas: {
        nome: "Despesas",
        atual: 149500,
        media: 169833,
        pct: -12,
        euros: null,
        sentido: -1,
        pior: false,
        sub: "média € 1.698",
        valor: "€ 1.495",
        chip: "▼ 12%",
        leitura: "12% abaixo da média, melhor",
      },
      receitas: {
        nome: "Receitas",
        atual: 245000,
        media: 210000,
        pct: 17,
        euros: null,
        sentido: 1,
        pior: false,
        sub: "média € 2.100",
        valor: "€ 2.450",
        chip: "▲ 17%",
        leitura: "17% acima da média, melhor",
      },
      sobra: {
        nome: "Sobra",
        atual: 95500,
        media: 40167,
        pct: null,
        euros: 55333,
        sentido: 1,
        pior: false,
        sub: "média € 402",
        valor: "€ 955",
        chip: "▲ € 553",
        leitura: "€ 553 acima da média, melhor",
      },
    },
    //  Junho de 2026 começa a uma segunda: 01/06–07/06, 08/06–14/06, 15/06–21/06, 22/06–28/06,
    //  29/06–05/07. «Hoje» (15/7) é depois do mês: a semana atual é a última, nenhuma é futura.
    //  S1: 42000 (2/6) + 60000 (Renda, 5/6) = 102000.
    //  S2: 4000 (Internet, 9/6) + 5000 (seguro, 12/6) + 7000 (carga, 14/6) = 16000.
    //  S3: 18000 (16/6) + 1500 (Netflix, 20/6) = 19500. S4: 3000 (22/6) + 9000 (27/6) = 12000. S5: 0.
    //  Média das 5: 149500 / 5 = 29900.
    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "01/06 – 07/06", valor: 102000, estado: "passada" },
        { rotulo: "S2", intervalo: "08/06 – 14/06", valor: 16000, estado: "passada" },
        { rotulo: "S3", intervalo: "15/06 – 21/06", valor: 19500, estado: "passada" },
        { rotulo: "S4", intervalo: "22/06 – 28/06", valor: 12000, estado: "passada" },
        { rotulo: "S5", intervalo: "29/06 – 05/07", valor: 0, estado: "atual" },
      ],
      media: 29900,
    },
    textos: [
      "3 meses",
      "últimos 3",
      "Taxa de poupança",
      "39%",
      "Guardou € 955 de € 2.450",
      "Média dos 3 meses: 21%",
      "Junho vs a sua média",
      "média € 1.698",
      "▼ 12%",
      "média € 2.100",
      "▲ 17%",
      "média € 402",
      "▲ € 553",
      "média € 299",
    ],
    ausentes: [],
    leituras: [
      "Taxa de poupança: 39%",
      "Receitas e despesas de abr a jun. No último mês, receitas € 2.450 e despesas € 1.495. As receitas foram de € 2.000 a € 2.450, as despesas de € 1.385 a € 2.295.",
      "Gasto por semana. S1 (01/06 – 07/06): € 1.020; S2 (08/06 – 14/06): € 160; S3 (15/06 – 21/06): € 195; S4 (22/06 – 28/06): € 120; S5 (29/06 – 05/07): € 0, semana atual.",
      "12% abaixo da média, melhor",
      "17% acima da média, melhor",
      "€ 553 acima da média, melhor",
    ],
    eixo: ["abr", "mai", "jun"],
    pontos: {
      receitas: [
        { x: 0, y: 14.38 },
        { x: 163, y: 26.86 },
        { x: 326, y: 8.15 },
      ],
      despesas: [
        { x: 0, y: 52.42 },
        { x: 163, y: 14.59 },
        { x: 326, y: 47.85 },
      ],
    },
  },

  // =========================================================================================
  // 4. Maio (gastou a mais), 3 meses: março a maio
  // =========================================================================================
  //  Maio: receitas 200000, despesas 229500, saldo −29500 → taxa −14,75 → −15, o anel fica vazio;
  //  gastou € 295 a mais. Taxas 29, 40, −15 → média 54 / 3 = 18.
  //  Antes de maio (mar e abr, fev não tem história): despesas 280000 / 2 = 140000 | receitas
  //  430000 / 2 = 215000 | sobra 150000 / 2 = 75000.
  //  Despesas: 229500 contra 140000 → +89500 / 140000 = 63,93% → 64 (mais, pior).
  //  Receitas: 200000 contra 215000 → −15000 / 215000 = −6,98% → −7 (menos, pior).
  //  Sobra: −29500 − 75000 = −104500 → € 1.045 (menos, pior).
  {
    nome: "maio: gastou a mais do que recebeu (anel vazio)",
    conta: "completa",
    mes: "2026-05",
    periodo: 3,
    diaInicioSemana: 1,
    vazio: false,
    meses: [
      { mes: "2026-03", receitas: 200000, despesas: 141500, saldo: 58500, taxa: 29 },
      { mes: "2026-04", receitas: 230000, despesas: 138500, saldo: 91500, taxa: 40 },
      { mes: "2026-05", receitas: 200000, despesas: 229500, saldo: -29500, taxa: -15 },
    ],
    taxa: { atual: -15, media: 18, guardou: 0, gastouAMais: 29500, receitas: 200000 },
    mesesNaMedia: 2,
    vsMedia: {
      despesas: {
        nome: "Despesas",
        atual: 229500,
        media: 140000,
        pct: 64,
        euros: null,
        sentido: 1,
        pior: true,
        sub: "média € 1.400",
        valor: "€ 2.295",
        chip: "▲ 64%",
        leitura: "64% acima da média, pior",
      },
      receitas: {
        nome: "Receitas",
        atual: 200000,
        media: 215000,
        pct: -7,
        euros: null,
        sentido: -1,
        pior: true,
        sub: "média € 2.150",
        valor: "€ 2.000",
        chip: "▼ 7%",
        leitura: "7% abaixo da média, pior",
      },
      sobra: {
        nome: "Sobra",
        atual: -29500,
        media: 75000,
        pct: null,
        euros: 104500,
        sentido: -1,
        pior: true,
        sub: "média € 750",
        valor: "−€ 295",
        chip: "▼ € 1.045",
        leitura: "€ 1.045 abaixo da média, pior",
      },
    },
    //  Maio de 2026 começa a uma sexta: 27/04–03/05, 04/05–10/05, 11/05–17/05, 18/05–24/05,
    //  25/05–31/05. Hoje é depois do mês: a última é a atual.
    //  S1: 60000 (Renda, 5/5)... a Renda de maio vence a 5/5, que cai na S2 (04/05–10/05).
    //  S1 (27/04–03/05): só os dias de maio contam (1 a 3): 0.
    //  S2: 38000 (4/5) + 60000 (Renda, 5/5) = 98000.
    //  S3: 30000 (parcela, 15/5) + 1500 (Netflix, 20/5, que cai na S4) → S3 = 30000.
    //  S4 (18/05–24/05): 1500 (Netflix, 20/5) + 60000 (eletro, 20/5) + 25000 (oficina, 22/5)
    //     = 86500.
    //  S5 (25/05–31/05): 15000 (presente, 28/5) = 15000. (A fatura de 25/5 não conta.)
    //  Total: 98000 + 30000 + 86500 + 15000 = 229500. ✓. Média das 5: 229500 / 5 = 45900.
    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "27/04 – 03/05", valor: 0, estado: "passada" },
        { rotulo: "S2", intervalo: "04/05 – 10/05", valor: 98000, estado: "passada" },
        { rotulo: "S3", intervalo: "11/05 – 17/05", valor: 30000, estado: "passada" },
        { rotulo: "S4", intervalo: "18/05 – 24/05", valor: 86500, estado: "passada" },
        { rotulo: "S5", intervalo: "25/05 – 31/05", valor: 15000, estado: "atual" },
      ],
      media: 45900,
    },
    textos: [
      "3 meses",
      "últimos 3",
      "Gastou € 295 a mais do que recebeu",
      "−15%",
      "Média dos 3 meses: 18%",
      "Maio vs a sua média",
      "▲ 64%",
      "▼ 7%",
      "▼ € 1.045",
      "−€ 295",
      "média € 459",
    ],
    ausentes: ["Sem receitas neste mês"],
    leituras: [
      "Receitas e despesas de mar a mai. No último mês, receitas € 2.000 e despesas € 2.295. As receitas foram de € 2.000 a € 2.300, as despesas de € 1.385 a € 2.295.",
      "Gasto por semana. S1 (27/04 – 03/05): € 0; S2 (04/05 – 10/05): € 980; S3 (11/05 – 17/05): € 300; S4 (18/05 – 24/05): € 865; S5 (25/05 – 31/05): € 150, semana atual.",
      "Taxa de poupança: −15%",
      "64% acima da média, pior",
      "7% abaixo da média, pior",
      "€ 1.045 abaixo da média, pior",
    ],
  },

  // =========================================================================================
  // 5. Dezembro (mês futuro), 12 meses: os rótulos do eixo vão de 2 em 2
  // =========================================================================================
  //  A janela de 12 meses acaba em dezembro e começa em janeiro; só contam os meses a partir de
  //  março (10 meses). De agosto a dezembro não há nada (as fixas só contam até hoje).
  //  Dezembro: sem receitas → taxa nula, «Sem receitas neste mês». Taxas dos meses com receita:
  //  29, 40, −15, 39, 41 → média 134 / 5 = 26,8 → 27, «Média dos 10 meses: 27%».
  //  Antes de dezembro (mar a nov, 9 meses): despesas (659000 + 132800) / 9 = 87977,78 → 87978 |
  //  receitas (875000 + 225000) / 9 = 122222,22 → 122222 | sobra (216000 + 92200) / 9 = 34244,44
  //  → 34244. Dezembro tem 0 de tudo:
  //  despesas −100% (melhor), receitas −100% (pior), sobra −34244 → € 342 abaixo (pior).
  //  Rótulos de 2 em 2 acabando no último: índices 9, 7, 5, 3, 1 → abr, jun, ago, out, dez.
  //  Dezembro de 2026 começa a uma terça; semana a começar na segunda: 30/11–06/12, 07/12–13/12,
  //  14/12–20/12, 21/12–27/12, 28/12–03/01. O dia de referência de um mês futuro é o dia 1: a S1
  //  é a atual (0), as outras ainda não começaram (0). Média das que começaram: 0.
  {
    nome: "dezembro (mês futuro), 12 meses: rótulos de 2 em 2",
    conta: "completa",
    mes: "2026-12",
    periodo: 12,
    diaInicioSemana: 1,
    vazio: false,
    meses: [
      { mes: "2026-03", receitas: 200000, despesas: 141500, saldo: 58500, taxa: 29 },
      { mes: "2026-04", receitas: 230000, despesas: 138500, saldo: 91500, taxa: 40 },
      { mes: "2026-05", receitas: 200000, despesas: 229500, saldo: -29500, taxa: -15 },
      { mes: "2026-06", receitas: 245000, despesas: 149500, saldo: 95500, taxa: 39 },
      { mes: "2026-07", receitas: 225000, despesas: 132800, saldo: 92200, taxa: 41 },
      { mes: "2026-08", receitas: 0, despesas: 0, saldo: 0, taxa: null },
      { mes: "2026-09", receitas: 0, despesas: 0, saldo: 0, taxa: null },
      { mes: "2026-10", receitas: 0, despesas: 0, saldo: 0, taxa: null },
      { mes: "2026-11", receitas: 0, despesas: 0, saldo: 0, taxa: null },
      { mes: "2026-12", receitas: 0, despesas: 0, saldo: 0, taxa: null },
    ],
    taxa: { atual: null, media: 27, guardou: 0, gastouAMais: 0, receitas: 0 },
    mesesNaMedia: 9,
    vsMedia: {
      despesas: {
        nome: "Despesas",
        atual: 0,
        media: 87978,
        pct: -100,
        euros: null,
        sentido: -1,
        pior: false,
        sub: "média € 880",
        valor: "€ 0",
        chip: "▼ 100%",
        leitura: "100% abaixo da média, melhor",
      },
      receitas: {
        nome: "Receitas",
        atual: 0,
        media: 122222,
        pct: -100,
        euros: null,
        sentido: -1,
        pior: true,
        sub: "média € 1.222",
        valor: "€ 0",
        chip: "▼ 100%",
        leitura: "100% abaixo da média, pior",
      },
      sobra: {
        nome: "Sobra",
        atual: 0,
        media: 34244,
        pct: null,
        euros: 34244,
        sentido: -1,
        pior: true,
        sub: "média € 342",
        valor: "€ 0",
        chip: "▼ € 342",
        leitura: "€ 342 abaixo da média, pior",
      },
    },
    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "30/11 – 06/12", valor: 0, estado: "atual" },
        { rotulo: "S2", intervalo: "07/12 – 13/12", valor: 0, estado: "futura" },
        { rotulo: "S3", intervalo: "14/12 – 20/12", valor: 0, estado: "futura" },
        { rotulo: "S4", intervalo: "21/12 – 27/12", valor: 0, estado: "futura" },
        { rotulo: "S5", intervalo: "28/12 – 03/01", valor: 0, estado: "futura" },
      ],
      media: 0,
    },
    categorias: [],
    maioresGastos: [],
    textos: [
      "Sem receitas neste mês",
      "—",
      "Média dos 10 meses: 27%",
      "10 meses",
      "Dezembro vs a sua média",
      "média € 880",
      "média € 1.222",
      "média € 342",
      "▼ 100%",
      "▼ € 342",
      "média € 0",
    ],
    // Sem gastos em dezembro: não há categorias nem maiores gastos.
    ausentes: ["Categorias mês a mês", "Maiores gastos do mês"],
    leituras: [
      "Gasto por semana. S1 (30/11 – 06/12): € 0, semana atual; S2 (07/12 – 13/12): € 0, ainda não começou; S3 (14/12 – 20/12): € 0, ainda não começou; S4 (21/12 – 27/12): € 0, ainda não começou; S5 (28/12 – 03/01): € 0, ainda não começou.",
      "Taxa de poupança: sem receitas",
      "Receitas e despesas de mar a dez. No último mês, receitas € 0 e despesas € 0. As receitas foram de € 0 a € 2.450, as despesas de € 0 a € 2.295.",
      "100% abaixo da média, melhor",
      "100% abaixo da média, pior",
      "€ 342 abaixo da média, pior",
    ],
    eixo: ["abr", "jun", "ago", "out", "dez"],
  },

  // =========================================================================================
  // 6. Sem receitas: a conta completa, sem nenhuma receita; julho, 3 meses
  // =========================================================================================
  //  Taxa nula (nenhuma receita) e sem média da taxa. Despesas de mai, jun, jul: 229500, 149500,
  //  132800; saldos = −despesas.
  //  Antes de julho (abr, mai, jun): despesas 517500 / 3 = 172500 | receitas 0 | sobra −172500.
  //  Despesas: 132800 contra 172500 → −39700 / 172500 = −23,01% → −23 (melhor).
  //  Receitas: 0 contra 0 → igual, em euros (a média é nula): sentido 0, neutro, «€ 0».
  //  Sobra: −132800 contra −172500 → +39700 → € 397 acima (melhor).
  {
    nome: "sem receitas: a taxa é um travessão",
    conta: "semReceitas",
    mes: "2026-07",
    periodo: 3,
    diaInicioSemana: 1,
    vazio: false,
    meses: [
      { mes: "2026-05", receitas: 0, despesas: 229500, saldo: -229500, taxa: null },
      { mes: "2026-06", receitas: 0, despesas: 149500, saldo: -149500, taxa: null },
      { mes: "2026-07", receitas: 0, despesas: 132800, saldo: -132800, taxa: null },
    ],
    taxa: { atual: null, media: null, guardou: 0, gastouAMais: 132800, receitas: 0 },
    mesesNaMedia: 3,
    vsMedia: {
      despesas: {
        nome: "Despesas",
        atual: 132800,
        media: 172500,
        pct: -23,
        euros: null,
        sentido: -1,
        pior: false,
        sub: "média € 1.725",
        valor: "€ 1.328",
        chip: "▼ 23%",
        leitura: "23% abaixo da média, melhor",
      },
      receitas: {
        nome: "Receitas",
        atual: 0,
        media: 0,
        pct: null,
        euros: 0,
        sentido: 0,
        pior: null,
        sub: "média € 0",
        valor: "€ 0",
        chip: "€ 0",
        leitura: "igual à média",
      },
      sobra: {
        nome: "Sobra",
        atual: -132800,
        media: -172500,
        pct: null,
        euros: 39700,
        sentido: 1,
        pior: false,
        sub: "média −€ 1.725",
        valor: "−€ 1.328",
        chip: "▲ € 397",
        leitura: "€ 397 acima da média, melhor",
      },
    },
    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "29/06 – 05/07", valor: 96800, estado: "passada" },
        { rotulo: "S2", intervalo: "06/07 – 12/07", valor: 30000, estado: "passada" },
        { rotulo: "S3", intervalo: "13/07 – 19/07", valor: 6000, estado: "atual" },
        { rotulo: "S4", intervalo: "20/07 – 26/07", valor: 0, estado: "futura" },
        { rotulo: "S5", intervalo: "27/07 – 02/08", valor: 0, estado: "futura" },
      ],
      media: 44267,
    },
    textos: [
      "3 meses",
      "últimos 3",
      "média € 443",
      "Sem receitas neste mês",
      "—",
      "Julho vs a sua média",
      "▼ 23%",
      "média € 1.725",
      "€ 0",
      "média −€ 1.725",
      "−€ 1.328",
      "▲ € 397",
    ],
    ausentes: ["Guardou € 0 de € 0"],
    leituras: [
      "Receitas e despesas de mai a jul. No último mês, receitas € 0 e despesas € 1.328. As receitas foram de € 0 a € 0, as despesas de € 1.328 a € 2.295.",
      "Gasto por semana. S1 (29/06 – 05/07): € 968; S2 (06/07 – 12/07): € 300; S3 (13/07 – 19/07): € 60, semana atual; S4 (20/07 – 26/07): € 0, ainda não começou; S5 (27/07 – 02/08): € 0, ainda não começou.",
      "Taxa de poupança: sem receitas",
      "23% abaixo da média, melhor",
      "igual à média",
      "€ 397 acima da média, melhor",
    ],
  },

  // =========================================================================================
  // 7. Só um mês de dados: julho com uma receita e duas despesas
  // =========================================================================================
  //  Receitas 200000; despesas 36000 (3/7) + 9000 (11/7) = 45000; saldo 155000; taxa 77,5 → 78.
  //  Uma taxa só: média 78. Nenhum mês antes (o primeiro é julho): sem gráfico, sem «vs a média»;
  //  a nota de pouco histórico aparece.
  //  Semanas (segunda): S1 29/06–05/07: 36000 | S2 06/07–12/07: 9000 | S3 (13/07–19/07, atual): 0
  //  | S4, S5 futuras. Média: 45000 / 3 = 15000.
  //  Categorias: Alimentação 45000, série [45000], sem variação (nada antes).
  {
    nome: "só um mês de dados",
    conta: "umMes",
    mes: "2026-07",
    periodo: 6,
    diaInicioSemana: 1,
    vazio: false,
    meses: [{ mes: "2026-07", receitas: 200000, despesas: 45000, saldo: 155000, taxa: 78 }],
    taxa: { atual: 78, media: 78, guardou: 155000, gastouAMais: 0, receitas: 200000 },
    mesesNaMedia: 0,
    vsMedia: null,
    semanas: {
      barras: [
        { rotulo: "S1", intervalo: "29/06 – 05/07", valor: 36000, estado: "passada" },
        { rotulo: "S2", intervalo: "06/07 – 12/07", valor: 9000, estado: "passada" },
        { rotulo: "S3", intervalo: "13/07 – 19/07", valor: 0, estado: "atual" },
        { rotulo: "S4", intervalo: "20/07 – 26/07", valor: 0, estado: "futura" },
        { rotulo: "S5", intervalo: "27/07 – 02/08", valor: 0, estado: "futura" },
      ],
      media: 15000,
    },
    categorias: [
      {
        categoria: "Alimentação",
        atual: 45000,
        serie: [45000],
        ...SEM_VARIACAO,
        sub: "€ 450,00",
        chip: null,
        leitura: null,
      },
    ],
    maioresGastos: [
      {
        chave: "despesa-dA18",
        titulo: "Mercado",
        data: "2026-07-03",
        categoria: "Alimentação",
        valor: 36000,
        sub: "3 jul · Alimentação",
        valorTexto: "€ 360,00",
      },
      {
        chave: "despesa-dA19",
        titulo: "Restaurante",
        data: "2026-07-11",
        categoria: "Alimentação",
        valor: 9000,
        sub: "11 jul · Alimentação",
        valorTexto: "€ 90,00",
      },
    ],
    textos: [
      "Guardou € 1.550 de € 2.000",
      "78%",
      "Média dos 1 mês: 78%",
      "Gasto por semana",
      "média € 150",
      "Categorias mês a mês",
      "este mês",
      "Alimentação",
      "€ 450,00",
      "Maiores gastos do mês",
      "Mercado",
      "Restaurante",
      "11 jul · Alimentação",
      "Com mais um mês de histórico aparecem aqui o gráfico e as comparações com a sua média.",
    ],
    ausentes: ["Receitas vs despesas", "Julho vs a sua média"],
    leituras: [
      "Gasto por semana. S1 (29/06 – 05/07): € 360; S2 (06/07 – 12/07): € 90; S3 (13/07 – 19/07): € 0, semana atual; S4 (20/07 – 26/07): € 0, ainda não começou; S5 (27/07 – 02/08): € 0, ainda não começou.",
      "Taxa de poupança: 78%",
    ],
  },

  // =========================================================================================
  // 8. Conta vazia
  // =========================================================================================
  {
    nome: "conta vazia: o estado vazio",
    conta: "vazia",
    mes: "2026-07",
    periodo: 6,
    diaInicioSemana: 1,
    vazio: true,
    meses: [],
    taxa: { atual: null, media: null, guardou: 0, gastouAMais: 0, receitas: 0 },
    mesesNaMedia: 0,
    vsMedia: null,
    semanas: { barras: [], media: null },
    categorias: [],
    maioresGastos: [],
    textos: [
      "Ainda não há dados para analisar",
      "Registe receitas e despesas e a Análise compara cada mês com os anteriores.",
    ],
    ausentes: ["Taxa de poupança", "Gasto por semana"],
    leituras: [],
  },
];
