// Prova de paridade do Planeamento (fase P7b, abas Orçamento e Metas, só leitura): a MESMA conta
// fictícia e os mesmos valores esperados correm sobre as funções puras
// (`utils/planeamento/casosPlaneamento.test.ts`), na página da web
// (`pages/PlanejamentoParidade.test.tsx`, vitest) e no ecrã da app nativa
// (`movel/ecras/EcraPlaneamento.test.tsx`, jest). Os três têm de dar os mesmos números e os mesmos
// textos.
//
// Os valores esperados são cêntimos e textos escritos À MÃO, com a conta ao lado. NUNCA se obtêm
// chamando `statusOrcamentoMes`, `calcularMetaMensal` ou outra função sob teste. «Hoje» é
// 15/07/2026 (uma quarta-feira); o mês de hoje tem 31 dias, ainda vai a meio.
//
// A conta (só lançamentos simples, para a conta se fazer de cabeça):
//  - receitas: 2000,00 no dia 1 de cada mês de fevereiro a julho; em julho mais 250,00 (dia 10);
//  - despesas por mês (correntes, sem fixas nem veículo):
//      fev 200,00 Alimentação + 50,00 Lazer          = 250,00
//      mar 2300,00 Compras                           = 2300,00
//      abr 2000,00 Casa                              = 2000,00
//      mai 500,00 Alimentação                        = 500,00
//      jun 440,00 Alimentação + 40,00 Lazer          = 480,00
//      jul 300,00 + 100,00 Alimentação, 80,00 Lazer, 30,00 Saúde = 510,00
//  - uma parcela (Curso, Lazer, 300,00 em 3 vezes de 100,00, de maio a julho, a de julho marcada
//    paga): conta no ORÇAMENTO de cada categoria (pelo plano) mas não no resultado do mês, que só
//    olha o que saiu da conta (e aqui a parcela não tem lançamento-espelho);
//  - saldo de cada mês (receitas − despesas): fev 1750,00 | mar −300,00 | abr 0 | mai 1500,00 |
//    jun 1520,00 | jul 1740,00; todos os outros meses estão vazios.
// Os tetos por categoria: Alimentação 500,00, Lazer 50,00, Transporte 200,00 (soma 750,00).

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type {
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  Fundo,
  Parcela,
  Receita,
} from "../types";

export const HOJE_PLANEAMENTO = "2026-07-15";

export const TETOS_PLANEAMENTO: Record<string, number> = {
  Alimentação: 50000,
  Lazer: 5000,
  Transporte: 20000,
};

export const cfgPlaneamento: ConfigConta = {
  ...CONFIG_PADRAO,
  contasCartoes: ["Conta"],
  tipoCartao: { Conta: "debit" },
};

const rec = (id: string, valor: number, data: string, fonte = "Salário"): Receita => ({
  id,
  descricao: fonte,
  valor,
  data,
  fonte,
});
const desp = (
  id: string,
  descricao: string,
  valor: number,
  data: string,
  categoria: string,
): DespesaCorrente => ({ id, descricao, valor, data, categoria });

export const receitasPlaneamento: Receita[] = [
  rec("r1", 200000, "2026-02-01"),
  rec("r2", 200000, "2026-03-01"),
  rec("r3", 200000, "2026-04-01"),
  rec("r4", 200000, "2026-05-02"),
  rec("r5", 200000, "2026-06-01"),
  rec("r6", 200000, "2026-07-01"),
  rec("r7", 25000, "2026-07-10", "Freelance"),
];

export const despesasPlaneamento: DespesaCorrente[] = [
  desp("d1", "Mercado", 20000, "2026-02-05", "Alimentação"),
  desp("d2", "Cinema", 5000, "2026-02-20", "Lazer"),
  desp("d3", "Computador", 230000, "2026-03-10", "Compras"),
  desp("d4", "Obras", 200000, "2026-04-12", "Casa"),
  desp("d5", "Mercado", 50000, "2026-05-04", "Alimentação"),
  desp("d6", "Mercado", 44000, "2026-06-03", "Alimentação"),
  desp("d7", "Cinema", 4000, "2026-06-20", "Lazer"),
  desp("d8", "Mercado", 30000, "2026-07-03", "Alimentação"),
  desp("d9", "Mercado", 10000, "2026-07-12", "Alimentação"),
  desp("d10", "Concerto", 8000, "2026-07-05", "Lazer"),
  desp("d11", "Farmácia", 3000, "2026-07-08", "Saúde"),
];

export const parcelasPlaneamento: Parcela[] = [
  {
    id: "p1",
    descricao: "Curso",
    total: 30000,
    numParcelas: 3,
    primeiroMes: "2026-05",
    categoria: "Lazer",
    pagoPorMes: { "2026-07": true },
  },
];

export interface ContaPlaneamento {
  receitas: Receita[];
  despesas: DespesaCorrente[];
  fixas: DespesaFixa[];
  parcelas: Parcela[];
  veiculo: DadosVeiculo;
}

export const SEM_VEICULO_PLANEAMENTO: DadosVeiculo = {
  cargas: [],
  despesas: [],
  despesasFixas: [],
  quilometragem: [],
};

export const CONTA_PLANEAMENTO: ContaPlaneamento = {
  receitas: receitasPlaneamento,
  despesas: despesasPlaneamento,
  fixas: [],
  parcelas: parcelasPlaneamento,
  veiculo: SEM_VEICULO_PLANEAMENTO,
};

// ---------------------------------------------------------------------------------------------
// Os fundos (hoje = 15/07/2026)
// ---------------------------------------------------------------------------------------------

//  Viagem: falta 2000,00 − 500,01 = 1499,99; de 15/07 a 31/12 são 16 + 31 + 30 + 31 + 30 + 31 = 169
//    dias → 169 / 30 = 5,63 → 6 meses → 149999 / 6 = 24999,83 → 25000 por mês (para cima).
//    % = 50001 / 200000 = 25,0005 → 25.
//  Carro: prazo 30/06 já passou: sem projeção. 100000 / 300000 = 33,3 → 33; falta 2000,00.
//  Reserva: 100000 de 100000 → 100%, atingida (o prazo já não se mostra).
//  Excedente: 120000 de 100000 → 120% → o teto é 100; atingida.
//  Zero: alvo 0 → 0% (nada de dividir por zero) e «Meta atingida!» (não falta nada).
//  Dentista: faltam 10 dias → 10 / 30 = 0,33 → 1 mês → a falta toda (600,00) por mês; 30000 / 90000
//    = 33,3 → 33.
//  Totais: atual 50001 + 100000 + 100000 + 120000 + 0 + 30000 = 400001; alvo 200000 + 300000 +
//    100000 + 100000 + 0 + 90000 = 790000.
export const fundosPlaneamento: Fundo[] = [
  { id: "f1", nome: "Viagem", alvo: 200000, atual: 50001, prazo: "2026-12-31" },
  { id: "f2", nome: "Carro", alvo: 300000, atual: 100000, prazo: "2026-06-30" },
  { id: "f3", nome: "Reserva", alvo: 100000, atual: 100000, prazo: "2026-09-01" },
  { id: "f4", nome: "Excedente", alvo: 100000, atual: 120000 },
  { id: "f5", nome: "Zero", alvo: 0, atual: 0 },
  { id: "f6", nome: "Dentista", alvo: 90000, atual: 30000, prazo: "2026-07-25" },
];

// ---------------------------------------------------------------------------------------------
// O resumo dos meses (os meses depois de hoje só se veem com `ate` no futuro)
// ---------------------------------------------------------------------------------------------

export interface CasoResumo {
  nome: string;
  /** Quantos meses; `ate` vazio = o mês de hoje (o que a aba Metas usa). */
  meses: number;
  ate?: string;
  /** Rótulo e texto de cada célula, do mais antigo ao mais recente. */
  celulas: [string, string][];
  /** Os totais em cêntimos (só dos meses que já aconteceram). */
  totais: { receitas: number; despesas: number; saldo: number };
  /** O texto de cada parte do rodapé. */
  rodape: [string, string, string];
  /** O saldo do rodapé é negativo (vermelho). */
  saldoNegativo: boolean;
}

//  Janela de 12 meses até julho de 2026: ago 2025 a jul 2026. Antes de fevereiro está tudo vazio
//  (Sem dados). Saldos: fev 1750,00 | mar −300,00 | abr 0 (receitas 2000,00 = despesas 2000,00: Sem dados
//  também) | mai 1500,00 | jun 1520,00 | jul 1740,00.
//  Receitas: 5 × 2000,00 + 2250,00 = 12250,00. Despesas: 250 + 2300 + 2000 + 500 + 480 + 510 =
//  6040,00. Saldo: 12250,00 − 6040,00 = 6210,00 (a soma dos saldos das células).
export const RESUMO_12_MESES: CasoResumo = {
  nome: "12 meses até julho, com um mês negativo e um a zero",
  meses: 12,
  celulas: [
    ["Ago", "Sem dados"],
    ["Set", "Sem dados"],
    ["Out", "Sem dados"],
    ["Nov", "Sem dados"],
    ["Dez", "Sem dados"],
    ["Jan", "Sem dados"],
    ["Fev", "+1.750,00"],
    ["Mar", "−300,00"],
    ["Abr", "Sem dados"],
    ["Mai", "+1.500,00"],
    ["Jun", "+1.520,00"],
    ["Jul", "+1.740,00"],
  ],
  totais: { receitas: 1225000, despesas: 604000, saldo: 621000 },
  rodape: ["Receitas € 12.250,00", "Despesas € 6.040,00", "Saldo € 6.210,00"],
  saldoNegativo: false,
};

//  Seis meses até setembro: abr a set. Abr 2000,00 − 2000,00 = 0 (Sem dados); ago e set ainda não
//  aconteceram (ponto, e fora dos totais). Receitas: 3 × 2000,00 + 2250,00 = 8250,00. Despesas:
//  2000 + 500 + 480 + 510 = 3490,00. Saldo: 4760,00.
export const RESUMO_COM_FUTURO: CasoResumo = {
  nome: "6 meses até setembro: os dois últimos ainda não aconteceram",
  meses: 6,
  ate: "2026-09",
  celulas: [
    ["Abr", "Sem dados"],
    ["Mai", "+1.500,00"],
    ["Jun", "+1.520,00"],
    ["Jul", "+1.740,00"],
    ["Ago", "·"],
    ["Set", "·"],
  ],
  totais: { receitas: 825000, despesas: 349000, saldo: 476000 },
  rodape: ["Receitas € 8.250,00", "Despesas € 3.490,00", "Saldo € 4.760,00"],
  saldoNegativo: false,
};

//  Só março: receitas 2000,00, despesas 2300,00 → saldo −300,00 (negativo, também no rodapé).
export const RESUMO_NEGATIVO: CasoResumo = {
  nome: "um mês só, negativo",
  meses: 1,
  ate: "2026-03",
  celulas: [["Mar", "−300,00"]],
  totais: { receitas: 200000, despesas: 230000, saldo: -30000 },
  rodape: ["Receitas € 2.000,00", "Despesas € 2.300,00", "Saldo −€ 300,00"],
  saldoNegativo: true,
};

export const CASOS_RESUMO: CasoResumo[] = [RESUMO_12_MESES, RESUMO_COM_FUTURO, RESUMO_NEGATIVO];

// ---------------------------------------------------------------------------------------------
// Orçamento
// ---------------------------------------------------------------------------------------------

interface LinhaEsperada {
  categoria: string;
  /** «€ 180,00 / € 50,00». */
  valores: string;
  pct: string;
  /** O que o leitor de ecrã diz da linha (só a app nativa a desenha como um bloco). */
  leitura: string;
  selo: "Estourou" | "Perto do limite" | null;
  /** A largura do preenchimento da barra, 0 a 100. */
  larguraBarra: number;
  estourou: boolean;
}

export interface CasoOrcamento {
  nome: string;
  aba: "orcamento";
  mes: string;
  cfg: Partial<ConfigConta>;
  /** Cêntimos e contas dos quatro cartões. `valorPorDia` é `null` sem total. */
  numeros: {
    gastoTotal: number;
    somaTetos: number;
    definido: boolean;
    restam: number;
    pctUsado: number;
    valorPorDia: number | null;
    diasNoMes: number;
  };
  /** Os quatro KPIs pela ordem da web (o primeiro vem em destaque). */
  kpis: { rotulo: string; valor: string; sub?: string }[];
  aviso: string | null;
  /** As linhas por categoria, já na ordem do ecrã (do mais gasto para o menos). */
  linhas: LinhaEsperada[];
  /** O texto do estado vazio (sem nenhum teto), ou `null`. */
  vazio: string | null;
}

//  Julho (31 dias), gasto das categorias COM teto:
//   Lazer: concerto 80,00 + parcela do Curso 100,00 (paga em julho) = 180,00 de 50,00 → 360%.
//   Alimentação: 300,00 + 100,00 = 400,00 de 500,00 → 80% (no limiar de «perto»).
//   Transporte: 0 de 200,00 → 0%. A Saúde (30,00) não tem teto e não entra.
//  Gasto total 180,00 + 400,00 + 0 = 580,00 = 58000; soma dos tetos 50,00 + 500,00 + 200,00 =
//  750,00 = 75000. Ordem: 360, 80, 0.
const LINHAS_JULHO: LinhaEsperada[] = [
  {
    categoria: "Lazer",
    valores: "€ 180,00 / € 50,00",
    pct: "360%",
    leitura: "Lazer, € 180,00 / € 50,00, 360%, Estourou",
    selo: "Estourou",
    larguraBarra: 100,
    estourou: true,
  },
  {
    categoria: "Alimentação",
    valores: "€ 400,00 / € 500,00",
    pct: "80%",
    leitura: "Alimentação, € 400,00 / € 500,00, 80%, Perto do limite",
    selo: "Perto do limite",
    larguraBarra: 80,
    estourou: false,
  },
  {
    categoria: "Transporte",
    valores: "€ 0,00 / € 200,00",
    pct: "0%",
    leitura: "Transporte, € 0,00 / € 200,00, 0%",
    selo: null,
    larguraBarra: 0,
    estourou: false,
  },
];

//  Total 400,00 (40000) em julho: restam 40000 − 58000 = −18000 → «−€ 180,00»; usado 58000 / 40000 =
//  1,45 → 145%; por dia 40000 / 31 = 1290,3 → 1290 → «€ 12,90»; os tetos somam 75000, mais 35000 do
//  que o total → «Passou do total em € 350,00».
const NUMEROS_JULHO_TOTAL_40000 = {
  gastoTotal: 58000,
  somaTetos: 75000,
  definido: true,
  restam: -18000,
  pctUsado: 145,
  valorPorDia: 1290,
  diasNoMes: 31,
};

export const CASOS_ORCAMENTO: CasoOrcamento[] = [
  {
    nome: "sem total definido: um teto estourado e outro a 80%",
    aba: "orcamento",
    mes: "2026-07",
    cfg: { orcamentos: TETOS_PLANEAMENTO },
    numeros: {
      gastoTotal: 58000,
      somaTetos: 75000,
      definido: false,
      restam: 0,
      pctUsado: 0,
      valorPorDia: null,
      diasNoMes: 31,
    },
    kpis: [
      { rotulo: "Total dos tetos", valor: "Definir", sub: "quanto pretende gastar por mês" },
      { rotulo: "Restam", valor: "Sem teto" },
      { rotulo: "% usado", valor: "Sem teto" },
      { rotulo: "Valor/dia", valor: "Sem teto" },
    ],
    aviso: null,
    linhas: LINHAS_JULHO,
    vazio: null,
  },
  {
    nome: "total abaixo do gasto: restam negativo e mais de 100% usado",
    aba: "orcamento",
    mes: "2026-07",
    cfg: { orcamentos: TETOS_PLANEAMENTO, orcamentoTotalMensal: 40000 },
    numeros: NUMEROS_JULHO_TOTAL_40000,
    kpis: [
      { rotulo: "Total dos tetos", valor: "€ 400,00", sub: "planeado por mês" },
      { rotulo: "Restam", valor: "−€ 180,00", sub: "passou do plano" },
      { rotulo: "% usado", valor: "145%" },
      { rotulo: "Valor/dia", valor: "€ 12,90", sub: "31 dias no mês" },
    ],
    aviso: "Passou do total em € 350,00",
    linhas: LINHAS_JULHO,
    vazio: null,
  },
  //  Fevereiro tem 28 dias: 100000 / 28 = 3571,43 → 3571 (arredonda para baixo) → «€ 35,71».
  //  Gasto: Alimentação 200,00 de 500,00 → 40%; Lazer 50,00 de 50,00 → 100% (gastou exatamente o
  //  teto: não estourou, mas está no limiar, por isso «Perto do limite»); Transporte 0.
  //  Total gasto 25000; restam 75000 → «€ 750,00»; usado 25000 / 100000 = 25%. Os tetos (75000)
  //  cabem no total: sem aviso. A parcela do Curso só começa em maio.
  {
    nome: "fevereiro: 28 dias, valor por dia arredondado e um teto cheio sem estourar",
    aba: "orcamento",
    mes: "2026-02",
    cfg: { orcamentos: TETOS_PLANEAMENTO, orcamentoTotalMensal: 100000 },
    numeros: {
      gastoTotal: 25000,
      somaTetos: 75000,
      definido: true,
      restam: 75000,
      pctUsado: 25,
      valorPorDia: 3571,
      diasNoMes: 28,
    },
    kpis: [
      { rotulo: "Total dos tetos", valor: "€ 1.000,00", sub: "planeado por mês" },
      { rotulo: "Restam", valor: "€ 750,00" },
      { rotulo: "% usado", valor: "25%" },
      { rotulo: "Valor/dia", valor: "€ 35,71", sub: "28 dias no mês" },
    ],
    aviso: null,
    linhas: [
      {
        categoria: "Lazer",
        valores: "€ 50,00 / € 50,00",
        pct: "100%",
        leitura: "Lazer, € 50,00 / € 50,00, 100%, Perto do limite",
        selo: "Perto do limite",
        larguraBarra: 100,
        estourou: false,
      },
      {
        categoria: "Alimentação",
        valores: "€ 200,00 / € 500,00",
        pct: "40%",
        leitura: "Alimentação, € 200,00 / € 500,00, 40%",
        selo: null,
        larguraBarra: 40,
        estourou: false,
      },
      {
        categoria: "Transporte",
        valores: "€ 0,00 / € 200,00",
        pct: "0%",
        leitura: "Transporte, € 0,00 / € 200,00, 0%",
        selo: null,
        larguraBarra: 0,
        estourou: false,
      },
    ],
    vazio: null,
  },
  //  Sem tetos: nada gasto contra o plano; 100000 / 31 = 3225,8 → 3226 (para cima) → «€ 32,26».
  {
    nome: "sem tetos, com total: nada gasto e o valor por dia a arredondar para cima",
    aba: "orcamento",
    mes: "2026-07",
    cfg: { orcamentos: {}, orcamentoTotalMensal: 100000 },
    numeros: {
      gastoTotal: 0,
      somaTetos: 0,
      definido: true,
      restam: 100000,
      pctUsado: 0,
      valorPorDia: 3226,
      diasNoMes: 31,
    },
    kpis: [
      { rotulo: "Total dos tetos", valor: "€ 1.000,00", sub: "planeado por mês" },
      { rotulo: "Restam", valor: "€ 1.000,00" },
      { rotulo: "% usado", valor: "0%" },
      { rotulo: "Valor/dia", valor: "€ 32,26", sub: "31 dias no mês" },
    ],
    aviso: null,
    linhas: [],
    vazio: "Defina um teto mensal por categoria para acompanhar o gasto aqui.",
  },
];

// ---------------------------------------------------------------------------------------------
// Metas
// ---------------------------------------------------------------------------------------------

export interface FundoEsperado {
  nome: string;
  atual: string;
  /** «/ € 2.000,00». */
  alvo: string;
  pct: string;
  /** «Em falta: € 1.499,99 · 31/12», ou `null` quando está atingido. */
  emFalta: string | null;
  atingido: boolean;
  projecao: string | null;
  /** Cêntimos. */
  falta: number;
  pctNumero: number;
  projecaoCentimos: number | null;
}

export interface CasoMetas {
  nome: string;
  aba: "metas";
  mes: string;
  cfg: Partial<ConfigConta>;
  fundos: Fundo[];
  /** As contas do mês, em cêntimos. `taxa`: `null` sem receitas. */
  numeros: {
    receitas: number;
    despesas: number;
    saldo: number;
    meta: number;
    pct: number;
    atingiu: boolean;
    fechado: boolean;
    taxa: number | null;
    fundosAtual: number;
    fundosAlvo: number;
    poupado12m: number;
  };
  kpis: { rotulo: string; valor: string }[];
  cartao: {
    titulo: string;
    selo: "Atingido" | "Não atingido" | "Ainda não começou" | "Na meta" | "Fora da meta";
    icone: "atingido" | "nao-atingido" | null;
    saldo: string;
    sub: string;
    receitas: string;
    despesas: string;
    /** O saldo e o selo estão a verde (a meta foi atingida) ou a vermelho. */
    ok: boolean;
  };
  fundosTitulo: string;
  fundosLinhas: FundoEsperado[];
  /** «Ainda não há fundos». */
  fundosVazio: boolean;
  resumo: CasoResumo;
}

//  O que não muda nos casos de Metas (a janela do resumo e o «Poupado (12m)» vêm da conta toda):
//  Poupado (12m) = soma dos saldos POSITIVOS de ago 2025 a jul 2026 = 1750,00 (fev) + 0 (mar, com
//  −300,00) + 0 (abr) + 1500,00 + 1520,00 + 1740,00 = 6510,00 = 651000. (Com o mês negativo a
//  contar seria 6210,00.)
const POUPADO_12M = 651000;

const SEM_FUNDOS = {
  fundos: [] as Fundo[],
  fundosTitulo: "Fundos",
  fundosLinhas: [] as FundoEsperado[],
  fundosVazio: true,
  fundosAtual: 0,
  fundosAlvo: 0,
};

const KPIS_SEM_FUNDOS = (meta: string, taxa: string) => [
  { rotulo: "Meta mensal", valor: meta },
  { rotulo: "Taxa de poupança", valor: taxa },
  { rotulo: "Total em fundos", valor: "€ 0,00" },
  { rotulo: "Poupado (12m)", valor: "€ 6.510,00" },
];

const FUNDOS_ESPERADOS: FundoEsperado[] = [
  {
    nome: "Viagem",
    atual: "€ 500,01",
    alvo: "/ € 2.000,00",
    pct: "25%",
    emFalta: "Em falta: € 1.499,99 · 31/12",
    atingido: false,
    projecao: "≈ € 250,00/mês necessários",
    falta: 149999,
    pctNumero: 25,
    projecaoCentimos: 25000,
  },
  {
    nome: "Carro",
    atual: "€ 1.000,00",
    alvo: "/ € 3.000,00",
    pct: "33%",
    emFalta: "Em falta: € 2.000,00 · 30/06",
    atingido: false,
    projecao: null,
    falta: 200000,
    pctNumero: 33,
    projecaoCentimos: null,
  },
  {
    nome: "Reserva",
    atual: "€ 1.000,00",
    alvo: "/ € 1.000,00",
    pct: "100%",
    emFalta: null,
    atingido: true,
    projecao: null,
    falta: 0,
    pctNumero: 100,
    projecaoCentimos: null,
  },
  {
    nome: "Excedente",
    atual: "€ 1.200,00",
    alvo: "/ € 1.000,00",
    pct: "100%",
    emFalta: null,
    atingido: true,
    projecao: null,
    falta: 0,
    pctNumero: 100,
    projecaoCentimos: null,
  },
  {
    nome: "Zero",
    atual: "€ 0,00",
    alvo: "/ € 0,00",
    pct: "0%",
    emFalta: null,
    atingido: true,
    projecao: null,
    falta: 0,
    pctNumero: 0,
    projecaoCentimos: null,
  },
  {
    nome: "Dentista",
    atual: "€ 300,00",
    alvo: "/ € 900,00",
    pct: "33%",
    emFalta: "Em falta: € 600,00 · 25/07",
    atingido: false,
    projecao: "≈ € 600,00/mês necessários",
    falta: 60000,
    pctNumero: 33,
    projecaoCentimos: 60000,
  },
];

export const CASOS_METAS: CasoMetas[] = [
  //  Junho (mês passado, fechado): receitas 2000,00, despesas 480,00, saldo 1520,00; meta 1000,00:
  //  atingiu (1520 ≥ 1000), 152% → o teto é 100. Taxa = 152000 / 200000 = 76%.
  {
    nome: "meta atingida num mês passado",
    aba: "metas",
    mes: "2026-06",
    cfg: { metaPoupanca: 100000 },
    ...SEM_FUNDOS,
    numeros: {
      receitas: 200000,
      despesas: 48000,
      saldo: 152000,
      meta: 100000,
      pct: 100,
      atingiu: true,
      fechado: true,
      taxa: 76,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 1.000,00", "76%"),
    cartao: {
      titulo: "Meta de junho 2026",
      selo: "Atingido",
      icone: "atingido",
      saldo: "€ 1.520,00",
      sub: "de € 1.000,00 · 100%",
      receitas: "€ 2.000,00",
      despesas: "€ 480,00",
      ok: true,
    },
    resumo: RESUMO_12_MESES,
  },
  //  Março (passado): receitas 2000,00, despesas 2300,00, saldo −300,00 → 0% (nunca negativo na
  //  barra); não atingiu. Taxa: o saldo negativo conta como 0 → 0%.
  {
    nome: "meta não atingida num mês passado, com saldo negativo",
    aba: "metas",
    mes: "2026-03",
    cfg: { metaPoupanca: 100000 },
    ...SEM_FUNDOS,
    numeros: {
      receitas: 200000,
      despesas: 230000,
      saldo: -30000,
      meta: 100000,
      pct: 0,
      atingiu: false,
      fechado: true,
      taxa: 0,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 1.000,00", "0%"),
    cartao: {
      titulo: "Meta de março 2026",
      selo: "Não atingido",
      icone: "nao-atingido",
      saldo: "−€ 300,00",
      sub: "de € 1.000,00 · 0%",
      receitas: "€ 2.000,00",
      despesas: "€ 2.300,00",
      ok: false,
    },
    resumo: RESUMO_12_MESES,
  },
  //  Julho (o mês de hoje, a meio): receitas 2250,00, despesas 510,00, saldo 1740,00; meta 1000,00:
  //  atingiu mas o mês não acabou → «Na meta», sem ícone. 174% → 100. Taxa = 174000 / 225000 =
  //  77,3 → 77%.
  {
    nome: "mês corrente na meta",
    aba: "metas",
    mes: "2026-07",
    cfg: { metaPoupanca: 100000 },
    ...SEM_FUNDOS,
    numeros: {
      receitas: 225000,
      despesas: 51000,
      saldo: 174000,
      meta: 100000,
      pct: 100,
      atingiu: true,
      fechado: false,
      taxa: 77,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 1.000,00", "77%"),
    cartao: {
      titulo: "Meta de julho 2026",
      selo: "Na meta",
      icone: null,
      saldo: "€ 1.740,00",
      sub: "de € 1.000,00 · 100%",
      receitas: "€ 2.250,00",
      despesas: "€ 510,00",
      ok: true,
    },
    resumo: RESUMO_12_MESES,
  },
  //  Julho com a meta a 2000,00: saldo 1740,00 não chega → «Fora da meta»; 174000 / 200000 = 87%.
  {
    nome: "mês corrente fora da meta",
    aba: "metas",
    mes: "2026-07",
    cfg: { metaPoupanca: 200000 },
    ...SEM_FUNDOS,
    numeros: {
      receitas: 225000,
      despesas: 51000,
      saldo: 174000,
      meta: 200000,
      pct: 87,
      atingiu: false,
      fechado: false,
      taxa: 77,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 2.000,00", "77%"),
    cartao: {
      titulo: "Meta de julho 2026",
      selo: "Fora da meta",
      icone: null,
      saldo: "€ 1.740,00",
      sub: "de € 2.000,00 · 87%",
      receitas: "€ 2.250,00",
      despesas: "€ 510,00",
      ok: false,
    },
    resumo: RESUMO_12_MESES,
  },
  //  Agosto (futuro, sem nada): saldo 0, 0%; sem receitas não há taxa → «—». O veredicto fica
  //  por dar: «Ainda não começou».
  {
    nome: "mês futuro: ainda não começou, taxa sem receitas",
    aba: "metas",
    mes: "2026-08",
    cfg: { metaPoupanca: 100000 },
    ...SEM_FUNDOS,
    numeros: {
      receitas: 0,
      despesas: 0,
      saldo: 0,
      meta: 100000,
      pct: 0,
      atingiu: false,
      fechado: false,
      taxa: null,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 1.000,00", "Sem dados"),
    cartao: {
      titulo: "Meta de agosto 2026",
      selo: "Ainda não começou",
      icone: null,
      saldo: "€ 0,00",
      sub: "de € 1.000,00 · 0%",
      receitas: "€ 0,00",
      despesas: "€ 0,00",
      ok: false,
    },
    resumo: RESUMO_12_MESES,
  },
  //  Dezembro de 2025 (passado, vazio) e a meta por configurar: vale a meta padrão de 500,00
  //  (50000). Sem receitas, a taxa é «—»; saldo 0 não chega a 500,00 → «Não atingido».
  {
    nome: "taxa sem receitas num mês passado, com a meta padrão",
    aba: "metas",
    mes: "2025-12",
    cfg: { metaPoupanca: 0 },
    ...SEM_FUNDOS,
    numeros: {
      receitas: 0,
      despesas: 0,
      saldo: 0,
      meta: 50000,
      pct: 0,
      atingiu: false,
      fechado: true,
      taxa: null,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 500,00", "Sem dados"),
    cartao: {
      titulo: "Meta de dezembro 2025",
      selo: "Não atingido",
      icone: "nao-atingido",
      saldo: "€ 0,00",
      sub: "de € 500,00 · 0%",
      receitas: "€ 0,00",
      despesas: "€ 0,00",
      ok: false,
    },
    resumo: RESUMO_12_MESES,
  },
  {
    nome: "fundos: com prazo e projeção, prazo passado, atingidos, alvo zero",
    aba: "metas",
    mes: "2026-07",
    cfg: { metaPoupanca: 100000 },
    fundos: fundosPlaneamento,
    fundosTitulo: "Fundos · € 4.000,01 / € 7.900,00",
    fundosLinhas: FUNDOS_ESPERADOS,
    fundosVazio: false,
    numeros: {
      receitas: 225000,
      despesas: 51000,
      saldo: 174000,
      meta: 100000,
      pct: 100,
      atingiu: true,
      fechado: false,
      taxa: 77,
      fundosAtual: 400001,
      fundosAlvo: 790000,
      poupado12m: POUPADO_12M,
    },
    kpis: [
      { rotulo: "Meta mensal", valor: "€ 1.000,00" },
      { rotulo: "Taxa de poupança", valor: "77%" },
      { rotulo: "Total em fundos", valor: "€ 4.000,01" },
      { rotulo: "Poupado (12m)", valor: "€ 6.510,00" },
    ],
    cartao: {
      titulo: "Meta de julho 2026",
      selo: "Na meta",
      icone: null,
      saldo: "€ 1.740,00",
      sub: "de € 1.000,00 · 100%",
      receitas: "€ 2.250,00",
      despesas: "€ 510,00",
      ok: true,
    },
    resumo: RESUMO_12_MESES,
  },
  //  Só o fundo de alvo zero: os alvos somam 0, por isso o título leva só o que há (sem «/ alvo»).
  {
    nome: "fundos: só um de alvo zero, o título sem «/ alvo»",
    aba: "metas",
    mes: "2026-07",
    cfg: { metaPoupanca: 100000 },
    fundos: [fundosPlaneamento[4]],
    fundosTitulo: "Fundos · € 0,00",
    fundosLinhas: [FUNDOS_ESPERADOS[4]],
    fundosVazio: false,
    numeros: {
      receitas: 225000,
      despesas: 51000,
      saldo: 174000,
      meta: 100000,
      pct: 100,
      atingiu: true,
      fechado: false,
      taxa: 77,
      fundosAtual: 0,
      fundosAlvo: 0,
      poupado12m: POUPADO_12M,
    },
    kpis: KPIS_SEM_FUNDOS("€ 1.000,00", "77%"),
    cartao: {
      titulo: "Meta de julho 2026",
      selo: "Na meta",
      icone: null,
      saldo: "€ 1.740,00",
      sub: "de € 1.000,00 · 100%",
      receitas: "€ 2.250,00",
      despesas: "€ 510,00",
      ok: true,
    },
    resumo: RESUMO_12_MESES,
  },
];

// ---------------------------------------------------------------------------------------------
// Modo discreto
// ---------------------------------------------------------------------------------------------

export interface CasoDiscretoPlaneamento {
  nome: string;
  /** O caso (de `CASOS_ORCAMENTO` ou `CASOS_METAS`) que se mostra com o modo discreto ligado. */
  base: string;
  /** NATIVA: textos que continuam à vista (percentagens, selos, nomes, datas). */
  visiveis: string[];
  /** NATIVA: textos de euros que NÃO podem estar à vista. */
  ausentes: string[];
  /** NATIVA: os textos que aparecem no lugar dos euros. */
  ocultos: string[];
  /** NATIVA: nomes acessíveis (o leitor de ecrã diz «valor oculto»). */
  leituras: string[];
  /** WEB: o texto de cada elemento que a web desfoca (a web só desfoca estes). */
  desfocadosNaWeb: string[];
}

export const CASOS_DISCRETO: CasoDiscretoPlaneamento[] = [
  {
    nome: "orçamento: euros ocultos, percentagens e selos à vista",
    base: "total abaixo do gasto: restam negativo e mais de 100% usado",
    visiveis: [
      "145%",
      "360%",
      "80%",
      "0%",
      "Estourou",
      "Perto do limite",
      "Lazer",
      "Alimentação",
      "Transporte",
    ],
    ausentes: [
      "€ 400,00",
      "−€ 180,00",
      "€ 12,90",
      "€ 180,00 / € 50,00",
      "€ 400,00 / € 500,00",
      "Passou do total em € 350,00",
    ],
    ocultos: ["•••• / ••••", "Passou do total em ••••"],
    leituras: [
      "Restam: valor oculto",
      "% usado: 145%",
      "Lazer, valor oculto / valor oculto, 360%, Estourou",
      "Alimentação, valor oculto / valor oculto, 80%, Perto do limite",
      "Passou do total em valor oculto",
    ],
    desfocadosNaWeb: ["€ 180,00 / € 50,00", "€ 400,00 / € 500,00", "€ 0,00 / € 200,00"],
  },
  {
    nome: "metas: euros ocultos, taxa, percentagens, selo e prazos à vista",
    base: "fundos: com prazo e projeção, prazo passado, atingidos, alvo zero",
    visiveis: [
      "77%",
      "Na meta",
      "Meta de julho 2026",
      "25%",
      "33%",
      "100%",
      "Meta atingida!",
      "Viagem",
      "Últimos 12 meses",
      "Fev",
    ],
    ausentes: [
      "€ 1.000,00",
      "€ 1.740,00",
      "€ 6.510,00",
      "Em falta: € 1.499,99 · 31/12",
      "≈ € 250,00/mês necessários",
      "Fundos · € 4.000,01 / € 7.900,00",
      "+1.750,00",
      "−300,00",
      "Receitas € 12.250,00",
    ],
    ocultos: [
      "de •••• · 100%",
      "Em falta: •••• · 31/12",
      "≈ ••••/mês necessários",
      "Fundos · •••• / ••••",
      "Receitas ••••",
    ],
    leituras: [
      "Total em fundos: valor oculto",
      "Taxa de poupança: 77%",
      "Poupado (12m): valor oculto",
      "Fev: valor oculto",
      "Mar: valor oculto",
      "Ago: sem saldo",
    ],
    // As 12 células do resumo (o «—» também vai desfocado) e o rodapé.
    desfocadosNaWeb: [
      "—",
      "—",
      "—",
      "—",
      "—",
      "—",
      "+1.750,00",
      "−300,00",
      "—",
      "+1.500,00",
      "+1.520,00",
      "+1.740,00",
      "Receitas € 12.250,00Despesas € 6.040,00Saldo € 6.210,00",
    ],
  },
];
