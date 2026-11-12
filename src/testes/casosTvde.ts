// Prova de paridade do ecrã TVDE (fase P8b, só leitura). Os mesmos casos correm em três sítios e
// têm de dar os MESMOS textos:
//  - na lógica (`utils/tvde-e-veiculo/casosTvde.test.ts`): `destaqueDoTvde`, `kpisDoTvde`,
//    `linhasDasSemanas`, `linhasDosMeses`, `linhasDosPeriodos` e `extrasDoTvde` (de `textosTvde.ts`);
//  - na web de verdade (`pages/TvdeParidade.test.tsx`): monta a página `Tvde` e lê do DOM;
//  - na app nativa (`movel/ecras/EcraTvde.test.tsx`): os `Text` e os `accessibilityLabel`.
//
// Tudo está escrito À MÃO, com a conta em comentário, e nunca se obtém chamando as funções sob
// teste. Valores em cêntimos; as contas são fictícias; «hoje» é 15/07/2026 (quarta-feira) salvo
// onde o caso diz outra coisa. O fuso é o local, como em `casosVeiculo`. O TVDE é SEMPRE em euros:
// a conta fictícia está em reais (BRL) para provar que a moeda da conta não conta.
//
// A semana 1 começa em 02/03/2026 (segunda-feira), por isso a semana N começa em 02/03 + 7(N-1)
// dias. De 02/03 a 15/07 são 135 dias (29 até 31/03, 30 em abril, 31 em maio, 30 em junho e 15 em
// julho); 135 / 7 = 19,3, por isso hoje é a semana 19 + 1 = 20, de 13/07 (02/03 + 133 dias) a 19/07.
// O mês de pagamento de uma semana é o mês onde cai o início da semana seguinte (a semana 5, de
// 30/03 a 05/04, paga em abril; a 13, de 25/05 a 31/05, paga em junho). Os períodos são de 4
// semanas: P5 = semanas 17 a 20, de 22/06 a 19/07.
//
// A fórmula (da folha de cálculo): frota = faturação x pct; receita = faturação - frota - portagens
// - aluguer - recarga da frota; lucro = receita - recarga própria + extra (as gorjetas NUNCA
// entram); custos = frota + portagens + aluguer + recarga da frota + recarga própria. Os valores
// derivados podem ter fração de cêntimo e só arredondam ao mostrar: o total de várias semanas
// arredonda-se UMA vez, no fim (nunca é a soma dos valores já arredondados).
//
// A CONTA PRINCIPAL (P). cfg: pctFrota 6. Semanas (fat, port, alu, recF, extra, gorj, recP, horas,
// viag, pct) e o que dão:
//   3   500,00 20,00 260,00 0 0 0 0   20h 40v pct 6  frota 30,00; receita 190,00; lucro 190,00; custos 310,00. Paga março, P1.
//   5   300,00 0 260,00 0 10,00 5,00 20,00 10h 20v pct 5  frota 15,00; receita 25,00; lucro 25,00-20,00+10,00 = 15,00 (a gorjeta fica de fora); custos 295,00. Paga abril (30/03 a 05/04), P2.
//   10  600,00 30,00 260,00 50,00 0 20,00 10,00 30h 60v pct 6  frota 36,00; receita 224,00; lucro 214,00; custos 386,00. Paga maio, P3.
//   13  450,00 0 260,00 0 0 0 0   25h 50v SEM pct (vale o da configuração, 6)  frota 27,00; receita 163,00; lucro 163,00; custos 287,00. Paga junho (25/05 a 31/05), P4.
//   17  200,00 0 0 0 0 0 0        8h 16v pct 0 (a 0, não cai no da configuração)  receita 200,00; lucro 200,00; custos 0. Paga junho, P5.
//   18  100,00 0 0 0 0 0 0        5h 10v pct 6, SEMANA DE TESTE  frota 6,00; receita 94,00; lucro 94,00; custos 6,00. Paga julho, P5.
//   19  520,00 15,00 260,00 0 0 0 30,00 22h 44v pct 6  frota 31,20; receita 213,80; lucro 183,80; custos 336,20. Paga julho, P5.
//   20  480,00 0 260,00 0 0 15,00 0 21h 42v pct 6  frota 28,80; receita 191,20; lucro 191,20; custos 288,80. Paga julho, P5. É a semana de hoje.
// Seg. Social: abril 120,00; julho 150,00; setembro 80,00 (setembro não tem semanas).
// Despesas do TVDE: Lavagem 02/07 12,50; Pneus 18/06 89,90.
//
// Os quadros (as semanas de teste ficam fora): lucro = 190 + 15 + 214 + 163 + 200 + 183,80 + 191,20
// = 1.157,00 (7 semanas); média por semana = 1.157,00 / 7 = 165,2857 = 165,29; horas = 20 + 10 + 30
// + 25 + 8 + 22 + 21 = 136; média por hora = 1.157,00 / 136 = 8,5074 = 8,51. A Seg. Social só
// desconta de meses com semanas (teste incluída): abril 120,00 e julho 150,00 (setembro não);
// líquido = 1.157,00 - 270,00 = 887,00.
//
// Os meses (lucro das semanas do mês de pagamento, a de teste conta): março 190,00; abril 15,00
// (líquido 15,00 - 120,00 = -105,00); maio 214,00; junho 163,00 + 200,00 = 363,00; julho 94,00 +
// 183,80 + 191,20 = 469,00 (líquido 469,00 - 150,00 = 319,00).
// Os períodos (a de teste conta): P1 190,00; P2 faturação 300,00, receita 25,00, lucro 15,00; P3 600,00,
// 224,00, 214,00; P4 450,00, 163,00, 163,00; P5 faturação 200 + 100 + 520 + 480 = 1.300,00, receita
// 200 + 94 + 213,80 + 191,20 = 699,00, lucro 200 + 94 + 183,80 + 191,20 = 669,00.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type {
  ConfigConta,
  ConfigTvde,
  DadosTvde,
  DespesaTvde,
  IsoDate,
  SemanaTvde,
  YearMonth,
} from "../types";
import type { AbaTvde } from "../utils/tvde-e-veiculo/textosTvde";

export const HOJE_TVDE = "2026-07-15";

export const cfgTvde: ConfigTvde = {
  inicioSemana1: "2026-03-02",
  pctFrota: 6,
  aluguel: 26000,
  metaSem: 32000,
  metaMes: 130000,
};

/** Duas instituições, para o nome ATUAL de uma conta se ver diferente do seu id: «conta-azul» é a
 *  única da instituição e diz «Banco Azul»; «conta-verde» e «cartao-verde» partilham a instituição
 *  e dizem «Banco Verde · Débito» e «Banco Verde · Crédito». */
export const INSTITUICOES_TVDE: ConfigConta["instituicoes"] = [
  { id: "i1", nome: "Banco Azul", metodos: [{ id: "conta-azul", tipo: "debito" }] },
  {
    id: "i2",
    nome: "Banco Verde",
    metodos: [
      { id: "cartao-verde", tipo: "credito" },
      { id: "conta-verde", tipo: "debito" },
    ],
  },
];

/** A configuração da CONTA (não a do TVDE): moeda BRL (o TVDE ignora-a), sem contas, o modo
 *  discreto desligado. */
export const cfgContaTvde: ConfigConta = {
  ...CONFIG_PADRAO,
  currency: "BRL",
  showTvde: true,
  modoDiscreto: false,
  contasCartoes: [],
  instituicoes: [],
  fontesReceita: ["TVDE", "Vencimento"],
};

/** Uma semana com tudo a zero menos o que o caso diz. `pct` 6 por omissão. */
function sem(extra: Partial<SemanaTvde>): SemanaTvde {
  return {
    fat: 0,
    port: 0,
    alu: 0,
    recF: 0,
    extra: 0,
    gorj: 0,
    recP: 0,
    horas: 0,
    viag: 0,
    pct: 6,
    ...extra,
  };
}

function conta(semanas: Record<string, SemanaTvde>, extra: Partial<DadosTvde> = {}): DadosTvde {
  return { cfg: cfgTvde, semanas, segPorMes: {}, lancamentos: {}, despesas: [], ...extra };
}

const DESPESAS_TVDE: DespesaTvde[] = [
  { id: "d1", data: "2026-07-02", descricao: "Lavagem", valor: 1250 },
  { id: "d2", data: "2026-06-18", descricao: "Pneus", valor: 8990 },
];

export const CONTA_TVDE: DadosTvde = conta(
  {
    "3": sem({ fat: 50000, port: 2000, alu: 26000, horas: 20, viag: 40 }),
    "5": sem({
      fat: 30000,
      alu: 26000,
      extra: 1000,
      gorj: 500,
      recP: 2000,
      horas: 10,
      viag: 20,
      pct: 5,
    }),
    "10": sem({
      fat: 60000,
      port: 3000,
      alu: 26000,
      recF: 5000,
      gorj: 2000,
      recP: 1000,
      horas: 30,
      viag: 60,
    }),
    // Sem `pct` gravado: vale o da configuração (6).
    "13": {
      fat: 45000,
      port: 0,
      alu: 26000,
      recF: 0,
      extra: 0,
      gorj: 0,
      recP: 0,
      horas: 25,
      viag: 50,
    } as SemanaTvde,
    "17": sem({ fat: 20000, horas: 8, viag: 16, pct: 0 }),
    "18": sem({ fat: 10000, horas: 5, viag: 10, teste: true }),
    "19": sem({ fat: 52000, port: 1500, alu: 26000, recP: 3000, horas: 22, viag: 44 }),
    "20": sem({ fat: 48000, alu: 26000, gorj: 1500, horas: 21, viag: 42 }),
  },
  { segPorMes: { "2026-04": 12000, "2026-07": 15000, "2026-09": 8000 }, despesas: DESPESAS_TVDE },
);

export const CONTA_TVDE_VAZIA: DadosTvde = conta({});

// ---------------------------------------------------------------------------------------------
// O que se espera
// ---------------------------------------------------------------------------------------------

export interface DestaqueEsperado {
  rotulo: string;
  valor: string;
  /** Horas, €/h, viagens e €/viagem. */
  chips: [string, string, string, string];
}

export interface KpiEsperadoTvde {
  rotulo: string;
  valor: string;
}

export interface LinhaSemanaEsperada {
  nome: string;
  teste?: true;
  detalhe: string;
  valor: string;
}

/** Uma linha de Meses ou de Períodos: o nome e as três colunas (só os valores; os rótulos das
 *  colunas são `COLUNAS_MESES` e `COLUNAS_PERIODOS`). */
export interface LinhaTabelaEsperada {
  nome: string;
  /** O mês escolhido no cabeçalho. */
  destacada?: true;
  valores: [string, string, string];
}

export const COLUNAS_MESES = ["Lucro", "Seg. Social", "Líquido"] as const;
export const COLUNAS_PERIODOS = ["Faturação", "Receita", "Lucro"] as const;

export interface ExtrasEsperados {
  /** Sem contas configuradas: só a frase. Com contas: o nome atual da escolhida (ou «—»).
   *  `naWeb`: o que o seletor da web mostra, quando é diferente (ver o caso «conta apagada»). */
  conta: { aviso: string } | { valor: string; naWeb?: string };
  fonte: string;
  /** Mês e valor, do mais recente para o mais antigo. */
  segSocial: [string, string][];
  /** «Descrição · dd/mm» e valor, pela ordem guardada. */
  despesas: [string, string][];
}

export interface CasoTvde {
  nome: string;
  hoje?: IsoDate;
  /** O mês do cabeçalho (destaca uma linha dos Meses); omissão julho de 2026. */
  mes?: YearMonth;
  dados: DadosTvde;
  /** O que muda na configuração da conta (contas, instituições, fontes). */
  cfgConta?: Partial<Pick<ConfigConta, "contasCartoes" | "instituicoes" | "fontesReceita">>;
  /** O armazém do TVDE tem `erro`. */
  erro?: boolean;
  aba: AbaTvde;
  /** Sem nenhuma semana registada: nenhum destaque. */
  destaque: DestaqueEsperado | null;
  kpis: [KpiEsperadoTvde, KpiEsperadoTvde, KpiEsperadoTvde, KpiEsperadoTvde];
  /** Aba Semanas: as linhas (as 15 da primeira página da web; com mais de 15, ver `paginas`). */
  semanas?: LinhaSemanaEsperada[];
  /** Aba Semanas, sem nenhuma semana: a frase e o apoio. Com `erro` não há vazio (o aviso substitui-o). */
  semanasVazio?: { mensagem: string; sub: string };
  /** Aba Semanas com mais de 15: a lista completa das que a nativa mostra depois de um «Ver mais»
   *  (30), que a web reparte em duas páginas de 15. `semanas` são só as primeiras 15. */
  semanasDepoisDeVerMais?: LinhaSemanaEsperada[];
  /** Quantas semanas há, no total. */
  totalSemanas?: number;
  meses?: LinhaTabelaEsperada[];
  periodos?: LinhaTabelaEsperada[];
  extras?: ExtrasEsperados;
}

/** Os mesmos 4 chips quando não há nenhuma semana. */
const KPIS_ZERO: CasoTvde["kpis"] = [
  { rotulo: "Lucro (sem testes)", valor: "€ 0,00" },
  { rotulo: "Média/semana", valor: "€ 0,00" },
  { rotulo: "Média €/hora", valor: "—" },
  { rotulo: "Líquido", valor: "€ 0,00" },
];

const NBSP = " ";
/** A linha de baixo de uma semana: cada par «Fat. € 4,80» sem quebra de linha (espaço duro). */
const det = (fat: string, receita: string, custos: string) =>
  [`Fat. ${fat}`, `Receita ${receita}`, `Custos ${custos}`]
    .map((p) => p.replace(/ /g, NBSP))
    .join(" · ");

const KPIS_P: CasoTvde["kpis"] = [
  { rotulo: "Lucro (sem testes)", valor: "€ 1.157,00" },
  { rotulo: "Média/semana", valor: "€ 165,29" },
  { rotulo: "Média €/hora", valor: "€ 8,51" },
  { rotulo: "Líquido", valor: "€ 887,00" },
];
const DESTAQUE_P: DestaqueEsperado = {
  rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
  valor: "€ 191,20",
  // 19.120 / 21 h = 910,48 por hora; / 42 viagens = 455,24 por viagem.
  chips: ["21h", "€ 9,10/h", "42 viagens", "€ 4,55/viag."],
};

const SEMANAS_P: LinhaSemanaEsperada[] = [
  {
    nome: "Semana 20 · 13/07 – 19/07",
    detalhe: det("€ 480,00", "€ 191,20", "€ 288,80"),
    valor: "€ 191,20",
  },
  {
    nome: "Semana 19 · 06/07 – 12/07",
    detalhe: det("€ 520,00", "€ 213,80", "€ 336,20"),
    valor: "€ 183,80",
  },
  {
    nome: "Semana 18 · 29/06 – 05/07",
    teste: true,
    detalhe: det("€ 100,00", "€ 94,00", "€ 6,00"),
    valor: "€ 94,00",
  },
  {
    nome: "Semana 17 · 22/06 – 28/06",
    detalhe: det("€ 200,00", "€ 200,00", "€ 0,00"),
    valor: "€ 200,00",
  },
  {
    nome: "Semana 13 · 25/05 – 31/05",
    detalhe: det("€ 450,00", "€ 163,00", "€ 287,00"),
    valor: "€ 163,00",
  },
  {
    nome: "Semana 10 · 04/05 – 10/05",
    detalhe: det("€ 600,00", "€ 224,00", "€ 386,00"),
    valor: "€ 214,00",
  },
  {
    nome: "Semana 5 · 30/03 – 05/04",
    detalhe: det("€ 300,00", "€ 25,00", "€ 295,00"),
    valor: "€ 15,00",
  },
  {
    nome: "Semana 3 · 16/03 – 22/03",
    detalhe: det("€ 500,00", "€ 190,00", "€ 310,00"),
    valor: "€ 190,00",
  },
];

// Do mais antigo para o mais recente. julho é o mês do cabeçalho por omissão.
const MESES_P = (destacado: YearMonth): LinhaTabelaEsperada[] => {
  const linhas: [YearMonth, LinhaTabelaEsperada][] = [
    ["2026-03", { nome: "março 2026", valores: ["€ 190,00", "—", "€ 190,00"] }],
    ["2026-04", { nome: "abril 2026", valores: ["€ 15,00", "− € 120,00", "−€ 105,00"] }],
    ["2026-05", { nome: "maio 2026", valores: ["€ 214,00", "—", "€ 214,00"] }],
    ["2026-06", { nome: "junho 2026", valores: ["€ 363,00", "—", "€ 363,00"] }],
    ["2026-07", { nome: "julho 2026", valores: ["€ 469,00", "− € 150,00", "€ 319,00"] }],
  ];
  return linhas.map(([mes, l]) => (mes === destacado ? { ...l, destacada: true } : l));
};

const PERIODOS_P: LinhaTabelaEsperada[] = [
  { nome: "P1 · 02/03 – 29/03", valores: ["€ 500,00", "€ 190,00", "€ 190,00"] },
  { nome: "P2 · 30/03 – 26/04", valores: ["€ 300,00", "€ 25,00", "€ 15,00"] },
  { nome: "P3 · 27/04 – 24/05", valores: ["€ 600,00", "€ 224,00", "€ 214,00"] },
  { nome: "P4 · 25/05 – 21/06", valores: ["€ 450,00", "€ 163,00", "€ 163,00"] },
  { nome: "P5 · 22/06 – 19/07", valores: ["€ 1.300,00", "€ 699,00", "€ 669,00"] },
];

const AVISO_SEM_CONTAS =
  "Configure suas contas em Definições antes de escolher a conta destino da receita do TVDE.";
const SEG_P: [string, string][] = [
  ["setembro 2026", "€ 80,00"],
  ["julho 2026", "€ 150,00"],
  ["abril 2026", "€ 120,00"],
];
const DESPESAS_P: [string, string][] = [
  ["Lavagem · 02/07", "€ 12,50"],
  ["Pneus · 18/06", "€ 89,90"],
];

// ---------------------------------------------------------------------------------------------
// Contas pequenas
// ---------------------------------------------------------------------------------------------

// FRAÇÕES DE CÊNTIMO. Todas com a semana 20 (a de hoje), pct 5 gravado.
//  A. fat 1010: frota 50,5; receita 959,5 (= lucro); custos 50,5. Math.round leva os meios para
//     cima: 959,5 dá 960 (€ 9,60) e 50,5 dá 51 (€ 0,51). Com 1 hora e 1 viagem: por hora 959,5.
const CONTA_FRACAO_5 = conta({ "20": sem({ fat: 1010, horas: 1, viag: 1, pct: 5 }) });
//  B. duas semanas (19 e 20) com fat 1012: frota 50,6; receita 961,4 (= lucro); custos 50,6. Cada
//     lucro mostra € 9,61, mas o total é 1.922,8 = € 19,23 (e não 9,61 + 9,61 = 19,22). Sem horas
//     nem viagens: «0h», «0 viagens» e «—».
const CONTA_FRACAO_4 = conta({
  "19": sem({ fat: 1012, pct: 5 }),
  "20": sem({ fat: 1012, pct: 5 }),
});
//  C. fat 1010, recP 972: receita 959,5; lucro 959,5 - 972 = -12,5; custos 50,5 + 972 = 1.022,5.
//     Math.round(-12,5) = -12, por isso «−€ 0,12»; os custos 1.022,5 dão 1.023 (€ 10,23).
const CONTA_FRACAO_NEG = conta({ "20": sem({ fat: 1010, recP: 972, horas: 1, viag: 1, pct: 5 }) });
//  D. fat 1008, recP 958: frota 50,4; receita 957,6; lucro 957,6 - 958 = -0,4 (entre -0,5 e 0):
//     arredonda para -0 e o texto fica «−€ 0,00». Receita 957,6 dá 958 (€ 9,58); custos
//     50,4 + 958 = 1.008,4 dão 1.008 (€ 10,08).
const CONTA_FRACAO_ZERO = conta({ "20": sem({ fat: 1008, recP: 958, horas: 1, viag: 1, pct: 5 }) });

// SEMANA EM DESTAQUE.
//  Q1: semanas 17 (fat 200,00, pct 0, 8h 16v) e 18 (fat 100,00, pct 6, 5h 10v, não é de teste).
//      Hoje é a semana 20 e falta: vale a mais recente, a 18 (lucro 94,00). Quadros: lucro 200,00 +
//      94,00 = 294,00; média 147,00; horas 13, por hora 294,00 / 13 = 22,615 = 22,62.
const SEMANA_17 = sem({ fat: 20000, horas: 8, viag: 16, pct: 0 });
const SEMANA_18 = sem({ fat: 10000, horas: 5, viag: 10 });
const CONTA_FALTA_PASSADO = conta({ "17": SEMANA_17, "18": SEMANA_18 });
//  Q2: semanas 18 e 22 (27/07 a 02/08, no FUTURO: fat 300,00, pct 6, 10h 20v: frota 18,00, receita
//      e lucro 282,00). A 20 falta e a de número mais alto é a 22: é ela o destaque. Lucro 94,00 +
//      282,00 = 376,00; média 188,00; horas 15, por hora 376,00 / 15 = 25,0667 = 25,07.
const CONTA_FALTA_FUTURO = conta({
  "18": SEMANA_18,
  "22": sem({ fat: 30000, horas: 10, viag: 20 }),
});
//  Q3: semanas 34 (fat 100,00, 5h 10v) e 35 (fat 200,00, 10h 20v: frota 12,00, lucro 188,00). A
//      semana 34 vai de 19/10 a 25/10 e a 35 de 26/10 a 01/11 (02/03 + 231 e + 238 dias). A
//      segunda-feira 19/10 ainda é horário de verão (a mudança é no domingo 25/10): a diferença até
//      02/03 é 231 dias MENOS uma hora, e só o `Math.round` dos dias dá a semana 34. Lucro 94,00 +
//      188,00 = 282,00; média 141,00; horas 15, por hora 282,00 / 15 = 18,80.
const CONTA_MUDANCA_DE_HORA = conta({
  "34": sem({ fat: 10000, horas: 5, viag: 10 }),
  "35": sem({ fat: 20000, horas: 10, viag: 20 }),
});

// SEMANA DE TESTE que valida o mês da Seg. Social: só a semana 20, de teste (fat 100,00, pct 6,
// 5h 10v: lucro 94,00), e Seg. Social de julho 30,00. Fora dos quadros (lucro e médias a 0), mas o
// mês de pagamento (julho) tem uma semana com faturação: desconta os 30,00. Líquido -30,00. Nos
// Meses a semana de teste conta: julho 94,00, Seg. Social 30,00, líquido 64,00.
const CONTA_SO_TESTE = conta(
  { "20": sem({ fat: 10000, horas: 5, viag: 10, teste: true }) },
  { segPorMes: { "2026-07": 3000 } },
);

// 32 SEMANAS (Ver mais). Semana n: fat n x 100,00, pct 0, 10h 20v, tudo o resto a 0: receita e
// lucro = fat, custos 0. Lucro total = 100,00 x (1 + 2 + ... + 32) = 100,00 x 528 = 52.800,00; média
// 1.650,00; 320 horas, por hora 52.800,00 / 320 = 165,00. A semana 20 (hoje): lucro 2.000,00;
// 2.000,00 / 10h = 200,00/h; 2.000,00 / 20 viagens = 100,00/viag.
const CONTA_32_SEMANAS = conta(
  Object.fromEntries(
    Array.from({ length: 32 }, (_, i) => [
      String(i + 1),
      sem({ fat: (i + 1) * 10000, horas: 10, viag: 20, pct: 0 }),
    ]),
  ),
);
// As 30 primeiras, da 32 à 3 (a nativa mostra 15 e, com um «Ver mais», 30; a web, 15 por página).
const SEMANAS_32: LinhaSemanaEsperada[] = [
  {
    nome: "Semana 32 · 05/10 – 11/10",
    detalhe: det("€ 3.200,00", "€ 3.200,00", "€ 0,00"),
    valor: "€ 3.200,00",
  },
  {
    nome: "Semana 31 · 28/09 – 04/10",
    detalhe: det("€ 3.100,00", "€ 3.100,00", "€ 0,00"),
    valor: "€ 3.100,00",
  },
  {
    nome: "Semana 30 · 21/09 – 27/09",
    detalhe: det("€ 3.000,00", "€ 3.000,00", "€ 0,00"),
    valor: "€ 3.000,00",
  },
  {
    nome: "Semana 29 · 14/09 – 20/09",
    detalhe: det("€ 2.900,00", "€ 2.900,00", "€ 0,00"),
    valor: "€ 2.900,00",
  },
  {
    nome: "Semana 28 · 07/09 – 13/09",
    detalhe: det("€ 2.800,00", "€ 2.800,00", "€ 0,00"),
    valor: "€ 2.800,00",
  },
  {
    nome: "Semana 27 · 31/08 – 06/09",
    detalhe: det("€ 2.700,00", "€ 2.700,00", "€ 0,00"),
    valor: "€ 2.700,00",
  },
  {
    nome: "Semana 26 · 24/08 – 30/08",
    detalhe: det("€ 2.600,00", "€ 2.600,00", "€ 0,00"),
    valor: "€ 2.600,00",
  },
  {
    nome: "Semana 25 · 17/08 – 23/08",
    detalhe: det("€ 2.500,00", "€ 2.500,00", "€ 0,00"),
    valor: "€ 2.500,00",
  },
  {
    nome: "Semana 24 · 10/08 – 16/08",
    detalhe: det("€ 2.400,00", "€ 2.400,00", "€ 0,00"),
    valor: "€ 2.400,00",
  },
  {
    nome: "Semana 23 · 03/08 – 09/08",
    detalhe: det("€ 2.300,00", "€ 2.300,00", "€ 0,00"),
    valor: "€ 2.300,00",
  },
  {
    nome: "Semana 22 · 27/07 – 02/08",
    detalhe: det("€ 2.200,00", "€ 2.200,00", "€ 0,00"),
    valor: "€ 2.200,00",
  },
  {
    nome: "Semana 21 · 20/07 – 26/07",
    detalhe: det("€ 2.100,00", "€ 2.100,00", "€ 0,00"),
    valor: "€ 2.100,00",
  },
  {
    nome: "Semana 20 · 13/07 – 19/07",
    detalhe: det("€ 2.000,00", "€ 2.000,00", "€ 0,00"),
    valor: "€ 2.000,00",
  },
  {
    nome: "Semana 19 · 06/07 – 12/07",
    detalhe: det("€ 1.900,00", "€ 1.900,00", "€ 0,00"),
    valor: "€ 1.900,00",
  },
  {
    nome: "Semana 18 · 29/06 – 05/07",
    detalhe: det("€ 1.800,00", "€ 1.800,00", "€ 0,00"),
    valor: "€ 1.800,00",
  },
  {
    nome: "Semana 17 · 22/06 – 28/06",
    detalhe: det("€ 1.700,00", "€ 1.700,00", "€ 0,00"),
    valor: "€ 1.700,00",
  },
  {
    nome: "Semana 16 · 15/06 – 21/06",
    detalhe: det("€ 1.600,00", "€ 1.600,00", "€ 0,00"),
    valor: "€ 1.600,00",
  },
  {
    nome: "Semana 15 · 08/06 – 14/06",
    detalhe: det("€ 1.500,00", "€ 1.500,00", "€ 0,00"),
    valor: "€ 1.500,00",
  },
  {
    nome: "Semana 14 · 01/06 – 07/06",
    detalhe: det("€ 1.400,00", "€ 1.400,00", "€ 0,00"),
    valor: "€ 1.400,00",
  },
  {
    nome: "Semana 13 · 25/05 – 31/05",
    detalhe: det("€ 1.300,00", "€ 1.300,00", "€ 0,00"),
    valor: "€ 1.300,00",
  },
  {
    nome: "Semana 12 · 18/05 – 24/05",
    detalhe: det("€ 1.200,00", "€ 1.200,00", "€ 0,00"),
    valor: "€ 1.200,00",
  },
  {
    nome: "Semana 11 · 11/05 – 17/05",
    detalhe: det("€ 1.100,00", "€ 1.100,00", "€ 0,00"),
    valor: "€ 1.100,00",
  },
  {
    nome: "Semana 10 · 04/05 – 10/05",
    detalhe: det("€ 1.000,00", "€ 1.000,00", "€ 0,00"),
    valor: "€ 1.000,00",
  },
  {
    nome: "Semana 9 · 27/04 – 03/05",
    detalhe: det("€ 900,00", "€ 900,00", "€ 0,00"),
    valor: "€ 900,00",
  },
  {
    nome: "Semana 8 · 20/04 – 26/04",
    detalhe: det("€ 800,00", "€ 800,00", "€ 0,00"),
    valor: "€ 800,00",
  },
  {
    nome: "Semana 7 · 13/04 – 19/04",
    detalhe: det("€ 700,00", "€ 700,00", "€ 0,00"),
    valor: "€ 700,00",
  },
  {
    nome: "Semana 6 · 06/04 – 12/04",
    detalhe: det("€ 600,00", "€ 600,00", "€ 0,00"),
    valor: "€ 600,00",
  },
  {
    nome: "Semana 5 · 30/03 – 05/04",
    detalhe: det("€ 500,00", "€ 500,00", "€ 0,00"),
    valor: "€ 500,00",
  },
  {
    nome: "Semana 4 · 23/03 – 29/03",
    detalhe: det("€ 400,00", "€ 400,00", "€ 0,00"),
    valor: "€ 400,00",
  },
  {
    nome: "Semana 3 · 16/03 – 22/03",
    detalhe: det("€ 300,00", "€ 300,00", "€ 0,00"),
    valor: "€ 300,00",
  },
];

// Contas e fontes para os Extras: três contas com nomes atuais diferentes dos ids.
const CONTAS_TVDE = ["conta-azul", "cartao-verde", "conta-verde"];

/** As frases fixas do ecrã (as da web), escritas à mão. */
export const TEXTOS_TVDE = {
  notaEur: "Valores sempre em EUR — este módulo não segue a moeda da conta.",
  notaMeses: "Semanas de teste contam aqui (dinheiro real); só ficam fora das médias.",
  vazioMeses: "Sem meses ainda.",
  vazioPeriodos: "Sem períodos ainda.",
  titulosExtras: [
    "Conta destino da receita",
    "Fonte da receita",
    "Segurança Social (por mês de pagamento)",
    "Despesas do TVDE",
  ],
  notasExtras: [
    "Onde a receita registada da semana (aba Semanas) entra nas finanças.",
    "Qual fonte usar ao registar a receita da semana (TVDE) nas finanças — evita duplicar categoria com uma fonte que já usa.",
    "Registar no mês em que o valor saiu da conta — normalmente o trimestre anterior.",
    "Separadas das Despesas gerais — específicas do trabalho de motorista.",
  ],
} as const;

// ---------------------------------------------------------------------------------------------
// Os casos
// ---------------------------------------------------------------------------------------------

export const CASOS_TVDE: CasoTvde[] = [
  {
    nome: "frações: 5% de 10,10 dá meio cêntimo, que arredonda para cima",
    dados: CONTA_FRACAO_5,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
      valor: "€ 9,60",
      chips: ["1h", "€ 9,60/h", "1 viagens", "€ 9,60/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 9,60" },
      { rotulo: "Média/semana", valor: "€ 9,60" },
      { rotulo: "Média €/hora", valor: "€ 9,60" },
      { rotulo: "Líquido", valor: "€ 9,60" },
    ],
    semanas: [
      {
        nome: "Semana 20 · 13/07 – 19/07",
        detalhe: det("€ 10,10", "€ 9,60", "€ 0,51"),
        valor: "€ 9,60",
      },
    ],
  },
  {
    nome: "frações: duas semanas de ,4 cada (cada lucro € 9,61)",
    dados: CONTA_FRACAO_4,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
      valor: "€ 9,61",
      chips: ["0h", "—", "0 viagens", "—"],
    },
    kpis: [
      // 961,4 + 961,4 = 1.922,8 → € 19,23, não 9,61 + 9,61 = 19,22.
      { rotulo: "Lucro (sem testes)", valor: "€ 19,23" },
      { rotulo: "Média/semana", valor: "€ 9,61" },
      { rotulo: "Média €/hora", valor: "—" },
      { rotulo: "Líquido", valor: "€ 19,23" },
    ],
    semanas: [
      {
        nome: "Semana 20 · 13/07 – 19/07",
        detalhe: det("€ 10,12", "€ 9,61", "€ 0,51"),
        valor: "€ 9,61",
      },
      {
        nome: "Semana 19 · 06/07 – 12/07",
        detalhe: det("€ 10,12", "€ 9,61", "€ 0,51"),
        valor: "€ 9,61",
      },
    ],
  },
  {
    nome: "frações: as duas semanas de ,4 somam € 19,23 no mês (e não 19,22)",
    dados: CONTA_FRACAO_4,
    aba: "meses",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
      valor: "€ 9,61",
      chips: ["0h", "—", "0 viagens", "—"],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 19,23" },
      { rotulo: "Média/semana", valor: "€ 9,61" },
      { rotulo: "Média €/hora", valor: "—" },
      { rotulo: "Líquido", valor: "€ 19,23" },
    ],
    meses: [{ nome: "julho 2026", destacada: true, valores: ["€ 19,23", "—", "€ 19,23"] }],
  },
  {
    nome: "frações: lucro de -12,5 cêntimos mostra «−€ 0,12»",
    dados: CONTA_FRACAO_NEG,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
      valor: "−€ 0,12",
      chips: ["1h", "−€ 0,12/h", "1 viagens", "−€ 0,12/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "−€ 0,12" },
      { rotulo: "Média/semana", valor: "−€ 0,12" },
      { rotulo: "Média €/hora", valor: "−€ 0,12" },
      { rotulo: "Líquido", valor: "−€ 0,12" },
    ],
    semanas: [
      {
        nome: "Semana 20 · 13/07 – 19/07",
        detalhe: det("€ 10,10", "€ 9,60", "€ 10,23"),
        valor: "−€ 0,12",
      },
    ],
  },
  {
    nome: "frações: lucro entre -0,5 e 0 cêntimos mostra «−€ 0,00»",
    dados: CONTA_FRACAO_ZERO,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
      valor: "−€ 0,00",
      chips: ["1h", "−€ 0,00/h", "1 viagens", "−€ 0,00/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "−€ 0,00" },
      { rotulo: "Média/semana", valor: "−€ 0,00" },
      { rotulo: "Média €/hora", valor: "−€ 0,00" },
      { rotulo: "Líquido", valor: "−€ 0,00" },
    ],
    semanas: [
      {
        nome: "Semana 20 · 13/07 – 19/07",
        detalhe: det("€ 10,08", "€ 9,58", "€ 10,08"),
        valor: "−€ 0,00",
      },
    ],
  },
  {
    nome: "semana em destaque: a de hoje está registada (as semanas 3 e 10 pelos números, a gorjeta fora do lucro)",
    dados: CONTA_TVDE,
    aba: "semanas",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    semanas: SEMANAS_P,
  },
  {
    nome: "semana em destaque: a de hoje falta e a mais recente é do passado",
    dados: CONTA_FALTA_PASSADO,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 18 (29/06 – 05/07)",
      valor: "€ 94,00",
      chips: ["5h", "€ 18,80/h", "10 viagens", "€ 9,40/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 294,00" },
      { rotulo: "Média/semana", valor: "€ 147,00" },
      { rotulo: "Média €/hora", valor: "€ 22,62" },
      { rotulo: "Líquido", valor: "€ 294,00" },
    ],
    semanas: [
      {
        nome: "Semana 18 · 29/06 – 05/07",
        detalhe: det("€ 100,00", "€ 94,00", "€ 6,00"),
        valor: "€ 94,00",
      },
      {
        nome: "Semana 17 · 22/06 – 28/06",
        detalhe: det("€ 200,00", "€ 200,00", "€ 0,00"),
        valor: "€ 200,00",
      },
    ],
  },
  {
    nome: "semana em destaque: a de hoje falta e há uma semana no futuro (é ela o destaque)",
    dados: CONTA_FALTA_FUTURO,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 22 (27/07 – 02/08)",
      valor: "€ 282,00",
      chips: ["10h", "€ 28,20/h", "20 viagens", "€ 14,10/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 376,00" },
      { rotulo: "Média/semana", valor: "€ 188,00" },
      { rotulo: "Média €/hora", valor: "€ 25,07" },
      { rotulo: "Líquido", valor: "€ 376,00" },
    ],
    semanas: [
      {
        nome: "Semana 22 · 27/07 – 02/08",
        detalhe: det("€ 300,00", "€ 282,00", "€ 18,00"),
        valor: "€ 282,00",
      },
      {
        nome: "Semana 18 · 29/06 – 05/07",
        detalhe: det("€ 100,00", "€ 94,00", "€ 6,00"),
        valor: "€ 94,00",
      },
    ],
  },
  {
    nome: "semana de teste: fora dos quadros e das médias, mas valida o mês da Seg. Social",
    dados: CONTA_SO_TESTE,
    aba: "meses",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07) · TESTE",
      valor: "€ 94,00",
      chips: ["5h", "€ 18,80/h", "10 viagens", "€ 9,40/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 0,00" },
      { rotulo: "Média/semana", valor: "€ 0,00" },
      { rotulo: "Média €/hora", valor: "—" },
      { rotulo: "Líquido", valor: "−€ 30,00" },
    ],
    meses: [{ nome: "julho 2026", destacada: true, valores: ["€ 94,00", "− € 30,00", "€ 64,00"] }],
  },
  {
    nome: "mudança de hora: segunda-feira 19/10 (ainda horário de verão) é a semana 34",
    hoje: "2026-10-19",
    dados: CONTA_MUDANCA_DE_HORA,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 34 (19/10 – 25/10)",
      valor: "€ 94,00",
      chips: ["5h", "€ 18,80/h", "10 viagens", "€ 9,40/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 282,00" },
      { rotulo: "Média/semana", valor: "€ 141,00" },
      { rotulo: "Média €/hora", valor: "€ 18,80" },
      { rotulo: "Líquido", valor: "€ 282,00" },
    ],
    semanas: [
      {
        nome: "Semana 35 · 26/10 – 01/11",
        detalhe: det("€ 200,00", "€ 188,00", "€ 12,00"),
        valor: "€ 188,00",
      },
      {
        nome: "Semana 34 · 19/10 – 25/10",
        detalhe: det("€ 100,00", "€ 94,00", "€ 6,00"),
        valor: "€ 94,00",
      },
    ],
  },
  {
    nome: "mudança de hora: segunda-feira 26/10 (a seguir à mudança) é a semana 35",
    hoje: "2026-10-26",
    dados: CONTA_MUDANCA_DE_HORA,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 35 (26/10 – 01/11)",
      valor: "€ 188,00",
      chips: ["10h", "€ 18,80/h", "20 viagens", "€ 9,40/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 282,00" },
      { rotulo: "Média/semana", valor: "€ 141,00" },
      { rotulo: "Média €/hora", valor: "€ 18,80" },
      { rotulo: "Líquido", valor: "€ 282,00" },
    ],
    semanas: [
      {
        nome: "Semana 35 · 26/10 – 01/11",
        detalhe: det("€ 200,00", "€ 188,00", "€ 12,00"),
        valor: "€ 188,00",
      },
      {
        nome: "Semana 34 · 19/10 – 25/10",
        detalhe: det("€ 100,00", "€ 94,00", "€ 6,00"),
        valor: "€ 94,00",
      },
    ],
  },
  {
    nome: "32 semanas: as primeiras 15 (página 1 da web) e, com «Ver mais», 30 (páginas 1 e 2)",
    dados: CONTA_32_SEMANAS,
    aba: "semanas",
    destaque: {
      rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
      valor: "€ 2.000,00",
      chips: ["10h", "€ 200,00/h", "20 viagens", "€ 100,00/viag."],
    },
    kpis: [
      { rotulo: "Lucro (sem testes)", valor: "€ 52.800,00" },
      { rotulo: "Média/semana", valor: "€ 1.650,00" },
      { rotulo: "Média €/hora", valor: "€ 165,00" },
      { rotulo: "Líquido", valor: "€ 52.800,00" },
    ],
    semanas: SEMANAS_32.slice(0, 15),
    semanasDepoisDeVerMais: SEMANAS_32,
    totalSemanas: 32,
  },
  {
    nome: "Meses: o mês do cabeçalho destacado, a semana 13 paga em junho e a Seg. Social de abril e julho",
    dados: CONTA_TVDE,
    aba: "meses",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    meses: MESES_P("2026-07"),
  },
  {
    nome: "Meses: com outro mês no cabeçalho (abril) é esse que fica destacado",
    mes: "2026-04",
    dados: CONTA_TVDE,
    aba: "meses",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    meses: MESES_P("2026-04"),
  },
  {
    nome: "Períodos: P1 a P5, a semana de teste conta",
    dados: CONTA_TVDE,
    aba: "periodos",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    periodos: PERIODOS_P,
  },
  {
    nome: "Extras sem contas configuradas: só a frase; Seg. Social de setembro (sem semanas) aparece",
    dados: CONTA_TVDE,
    aba: "extras",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    extras: {
      conta: { aviso: AVISO_SEM_CONTAS },
      fonte: "TVDE",
      segSocial: SEG_P,
      despesas: DESPESAS_P,
    },
  },
  {
    nome: "Extras com conta: o nome ATUAL («Banco Verde · Débito») e a fonte escolhida",
    dados: {
      ...CONTA_TVDE,
      cfg: { ...cfgTvde, contaReceita: "conta-verde", fonteReceita: "Vencimento" },
    },
    cfgConta: { contasCartoes: CONTAS_TVDE, instituicoes: INSTITUICOES_TVDE },
    aba: "extras",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    extras: {
      conta: { valor: "Banco Verde · Débito" },
      fonte: "Vencimento",
      segSocial: SEG_P,
      despesas: DESPESAS_P,
    },
  },
  {
    // A web, com uma conta guardada que já não está na lista, mostra no seletor a PRIMEIRA conta
    // (o React escolhe a primeira opção livre quando nenhuma coincide): engana. A nativa diz «—».
    nome: "Extras com a conta apagada: «—» (a fonte que já não está na lista continua a ser a escolhida)",
    dados: {
      ...CONTA_TVDE,
      cfg: { ...cfgTvde, contaReceita: "conta-antiga", fonteReceita: "Gorjetas" },
    },
    cfgConta: { contasCartoes: CONTAS_TVDE, instituicoes: INSTITUICOES_TVDE },
    aba: "extras",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    extras: {
      conta: { valor: "—", naWeb: "Banco Azul" },
      fonte: "Gorjetas",
      segSocial: SEG_P,
      despesas: DESPESAS_P,
    },
  },
  {
    nome: "Extras com contas mas nenhuma escolhida, sem Seg. Social nem despesas",
    dados: CONTA_TVDE_VAZIA,
    cfgConta: { contasCartoes: CONTAS_TVDE, instituicoes: INSTITUICOES_TVDE },
    aba: "extras",
    destaque: null,
    kpis: KPIS_ZERO,
    extras: {
      conta: { valor: "—", naWeb: "Escolher conta…" },
      fonte: "TVDE",
      segSocial: [],
      despesas: [],
    },
  },
  {
    nome: "conta vazia, Semanas: sem destaque e a frase com a semana atual",
    dados: CONTA_TVDE_VAZIA,
    aba: "semanas",
    destaque: null,
    kpis: KPIS_ZERO,
    semanasVazio: {
      mensagem: "Nenhuma semana registada",
      sub: "A semana atual é a 20 (13/07 – 19/07).",
    },
  },
  {
    nome: "conta vazia, Meses",
    dados: CONTA_TVDE_VAZIA,
    aba: "meses",
    destaque: null,
    kpis: KPIS_ZERO,
    meses: [],
  },
  {
    nome: "conta vazia, Períodos",
    dados: CONTA_TVDE_VAZIA,
    aba: "periodos",
    destaque: null,
    kpis: KPIS_ZERO,
    periodos: [],
  },
  {
    nome: "erro de sincronização com semanas: o aviso e as semanas que lá estavam",
    dados: CONTA_TVDE,
    erro: true,
    aba: "semanas",
    destaque: DESTAQUE_P,
    kpis: KPIS_P,
    semanas: SEMANAS_P,
  },
  {
    nome: "erro de sincronização sem semanas: o aviso substitui o vazio",
    dados: CONTA_TVDE_VAZIA,
    erro: true,
    aba: "semanas",
    destaque: null,
    kpis: KPIS_ZERO,
  },
];

// ---------------------------------------------------------------------------------------------
// Modo discreto (só a app nativa; a web mostra tudo)
// ---------------------------------------------------------------------------------------------

/** Todos os euros viram `••••`; horas, viagens, números de semana, datas, percentagens e «—»
 *  ficam à vista. Os quadros dizem «valor oculto». */
const OCULTO = "••••";
const KPIS_OCULTOS: CasoTvde["kpis"] = [
  { rotulo: "Lucro (sem testes)", valor: OCULTO },
  { rotulo: "Média/semana", valor: OCULTO },
  { rotulo: "Média €/hora", valor: OCULTO },
  { rotulo: "Líquido", valor: OCULTO },
];
const DESTAQUE_OCULTO: DestaqueEsperado = {
  rotulo: "Lucro — Semana 20 (13/07 – 19/07)",
  valor: OCULTO,
  chips: ["21h", `${OCULTO}/h`, "42 viagens", `${OCULTO}/viag.`],
};

/** Um valor dos Meses no modo discreto: o «—» fica, a Seg. Social continua com o «− » à frente. */
const ocultarMes = (v: string) => (v === "—" ? v : v.startsWith("− ") ? `− ${OCULTO}` : OCULTO);

export const CASOS_DISCRETO_TVDE: CasoTvde[] = [
  {
    nome: "modo discreto, Semanas: destaque, €/h, €/viagem, quadros e linhas em ••••",
    dados: CONTA_TVDE,
    aba: "semanas",
    destaque: DESTAQUE_OCULTO,
    kpis: KPIS_OCULTOS,
    semanas: SEMANAS_P.map((l) => ({
      ...l,
      detalhe: det(OCULTO, OCULTO, OCULTO),
      valor: OCULTO,
    })),
  },
  {
    nome: "modo discreto, Meses: lucro, Seg. Social e líquido em ••••, o «—» e o mês destacado ficam",
    dados: CONTA_TVDE,
    aba: "meses",
    destaque: DESTAQUE_OCULTO,
    kpis: KPIS_OCULTOS,
    meses: MESES_P("2026-07").map((l) => ({
      ...l,
      valores: l.valores.map(ocultarMes) as [string, string, string],
    })),
  },
  {
    nome: "modo discreto, Períodos: faturação, receita e lucro em ••••",
    dados: CONTA_TVDE,
    aba: "periodos",
    destaque: DESTAQUE_OCULTO,
    kpis: KPIS_OCULTOS,
    periodos: PERIODOS_P.map((l) => ({ ...l, valores: [OCULTO, OCULTO, OCULTO] })),
  },
  {
    nome: "modo discreto, Extras: Seg. Social e despesas em ••••; a conta e a fonte ficam",
    dados: {
      ...CONTA_TVDE,
      cfg: { ...cfgTvde, contaReceita: "conta-verde", fonteReceita: "Vencimento" },
    },
    cfgConta: { contasCartoes: CONTAS_TVDE, instituicoes: INSTITUICOES_TVDE },
    aba: "extras",
    destaque: DESTAQUE_OCULTO,
    kpis: KPIS_OCULTOS,
    extras: {
      conta: { valor: "Banco Verde · Débito" },
      fonte: "Vencimento",
      segSocial: SEG_P.map(([m]) => [m, OCULTO] as [string, string]),
      despesas: DESPESAS_P.map(([n]) => [n, OCULTO] as [string, string]),
    },
  },
];
