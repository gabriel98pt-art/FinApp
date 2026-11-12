// Prova de paridade do ecrã Veículo (fase P8a, só leitura). Os mesmos casos correm em três sítios e
// têm de dar os MESMOS textos:
//  - na lógica (`utils/tvde-e-veiculo/casosVeiculo.test.ts`): `kpisDoVeiculo` e `linhasDoVeiculo`
//    (de `textosVeiculo.ts`) dão os quadros e as linhas escritos aqui;
//  - na web de verdade (`pages/VeiculoParidade.test.tsx`): monta a página `Veiculo` e lê do DOM;
//  - na app nativa (`movel/ecras/EcraVeiculo.test.tsx`): os `Text` e os `accessibilityLabel`.
//
// Tudo está escrito À MÃO, com a conta em comentário, e nunca se obtém chamando as funções sob
// teste. Valores em cêntimos; «hoje» é 15/07/2026 (quarta-feira). Os km do português têm o espaço
// de milhares sem quebra (U+00A0): `13\u00a0579,5`.
//
// A conta (fictícia). Veículo híbrido, locais Mobi.E Porto, Galp Matosinhos e Casa.
//  Abastecimentos
//   ca1 03/07  elétrico 28,40 kWh a € 0,25 = € 7,10   Mobi.E Porto  «Sessão 12»
//   ca2 08/07  combustível 40,25 L a € 1,72 = € 69,23  Galp Matosinhos
//   ca3 12/07 (domingo)  elétrico 50 kWh a € 0,60 = € 30,00  Hub Frota  «Frota A»  DA FROTA
//   ca4 14/07  elétrico 10 kWh a € 0,00 = € 0,00  Casa (custo zero)
//   ca5 15/07  registo misto: 5 kWh e 10 L; preço só por litro € 1,70 = € 17,00  Galp Matosinhos
//   cj1 20/06  elétrico 20 kWh a € 0,30 = € 6,00  Casa
//   cj2 30/06  elétrico 10 kWh a € 0,30 = € 3,00  Mobi.E Porto
//  Despesas
//   dv1 02/07  € 85,00  «Revisão», categoria Veículo, nota «óleo e filtros»
//   dv4 05/07  € 90,00  «Seguro auto», categoria Veículo, ESPELHO da fixa Seguro auto (origem fixa)
//   dv2 06/07  € 45,00  sem descrição, categoria antiga «Seguro»
//   dv3 09/07  € 12,00  «Portagem A28», categoria antiga «Portagens»
//   dj1 18/06  € 200,00 «Pneus»
//  Fixas (por esta ordem)
//   fx1 Seguro auto  € 90,00  dia 5, paga à mão em junho e julho
//   fx2 Leasing      € 250,00 dia 10, cartão, DÉBITO AUTOMÁTICO
//   fx3 Portagem mensal € 30,00 dia 27, cartão, DÉBITO AUTOMÁTICO
//   fx4 Carrinha antiga € 70,00 terminou em maio (nunca aparece em junho a agosto)
//   fx5 Inspeção anual € 40,00 começa em agosto
//   fx6 Lavagem      € 15,00 sem dia, sem marca, sem débito automático
//  Km: 04/07 1234 «Lisboa», 11/07 12345,5, 15/06 800 «Porto».
//
// Os totais (a regra das fixas muda com o mês: no corrente só contam as pagas, nos outros todas as
// ativas por inteiro):
//  - Julho (mês de hoje). Abastecimentos próprios 7,10 + 69,23 + 0,00 + 17,00 = € 93,33 (a recarga
//    da frota, € 30,00, fica de fora). Despesas 85,00 + 45,00 + 12,00 = € 142,00 (o espelho de
//    90,00 fica de fora: a fixa já o conta). Fixas pagas: Seguro auto 90,00 (marcada) e Leasing
//    250,00 (débito automático, dia 10 já passou) = € 340,00; Portagem mensal (dia 27) e Lavagem
//    não. Gasto 93,33 + 142,00 + 340,00 = € 575,33. Km 1234 + 12345,5 = 13579,5.
//  - Junho (passado). Abastecimentos 6,00 + 3,00 = € 9,00. Despesas € 200,00. Fixas ativas, todas por
//    inteiro: 90,00 + 250,00 + 30,00 + 15,00 = € 385,00. Gasto 9,00 + 200,00 + 385,00 = € 594,00.
//    Km 800.
//  - Agosto (futuro). Nada de abastecimentos nem despesas. Fixas ativas por inteiro: 90,00 + 250,00 +
//    30,00 + 40,00 + 15,00 = € 425,00. Gasto € 425,00. Km 0.
//
// Nenhuma lista tem duas datas iguais: a ordem de dois registos do mesmo dia (a inversa da entrada,
// reproduzida por `compararPorDataDesc`) prova-se em `textosVeiculo.test.ts`, contra o `sort` da web.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, DadosVeiculo, YearMonth } from "../types";
import type { AbaVeiculo, VisaoCargas } from "../utils/tvde-e-veiculo/textosVeiculo";

export const HOJE_VEICULO = "2026-07-15";

export const cfgVeiculo: ConfigConta = {
  ...CONFIG_PADRAO,
  currency: "EUR",
  tipoVeiculo: "hibrido",
  diaInicioSemana: 1,
  locaisCarregamento: ["Mobi.E Porto", "Galp Matosinhos", "Casa"],
  modoDiscreto: false,
};

export const CONTA_VEICULO: DadosVeiculo = {
  cargas: [
    {
      id: "ca1",
      data: "2026-07-03",
      kwh: 28.4,
      precoKwh: 25,
      custo: 710,
      local: "Mobi.E Porto",
      sessao: "Sessão 12",
    },
    {
      id: "ca2",
      data: "2026-07-08",
      litros: 40.25,
      precoLitro: 172,
      custo: 6923,
      local: "Galp Matosinhos",
    },
    {
      id: "ca3",
      data: "2026-07-12",
      kwh: 50,
      precoKwh: 60,
      custo: 3000,
      local: "Hub Frota",
      sessao: "Frota A",
      frota: true,
    },
    { id: "ca4", data: "2026-07-14", kwh: 10, precoKwh: 0, custo: 0, local: "Casa" },
    {
      id: "ca5",
      data: "2026-07-15",
      kwh: 5,
      litros: 10,
      precoLitro: 170,
      custo: 1700,
      local: "Galp Matosinhos",
    },
    { id: "cj1", data: "2026-06-20", kwh: 20, precoKwh: 30, custo: 600, local: "Casa" },
    { id: "cj2", data: "2026-06-30", kwh: 10, precoKwh: 30, custo: 300, local: "Mobi.E Porto" },
  ],
  despesas: [
    {
      id: "dv1",
      data: "2026-07-02",
      valor: 8500,
      categoria: "Veículo",
      descricao: "Revisão",
      nota: "óleo e filtros",
    },
    {
      id: "dv4",
      data: "2026-07-05",
      valor: 9000,
      categoria: "Veículo",
      descricao: "Seguro auto",
      origem: "fixa",
      fixaId: "fx1",
      fixaMes: "2026-07",
    },
    { id: "dv2", data: "2026-07-06", valor: 4500, categoria: "Seguro" },
    {
      id: "dv3",
      data: "2026-07-09",
      valor: 1200,
      categoria: "Portagens",
      descricao: "Portagem A28",
    },
    { id: "dj1", data: "2026-06-18", valor: 20000, categoria: "Veículo", descricao: "Pneus" },
  ],
  despesasFixas: [
    {
      id: "fx1",
      descricao: "Seguro auto",
      valor: 9000,
      categoria: "Veículo",
      diaVencimento: 5,
      pagoPorMes: { "2026-06": true, "2026-07": true },
    },
    {
      id: "fx2",
      descricao: "Leasing",
      valor: 25000,
      categoria: "Veículo",
      diaVencimento: 10,
      contaCartao: "Visa",
      autoDebit: true,
      pagoPorMes: {},
    },
    {
      id: "fx3",
      descricao: "Portagem mensal",
      valor: 3000,
      categoria: "Veículo",
      diaVencimento: 27,
      contaCartao: "Visa",
      autoDebit: true,
      pagoPorMes: {},
    },
    {
      id: "fx4",
      descricao: "Carrinha antiga",
      valor: 7000,
      categoria: "Veículo",
      fim: "2026-05",
      pagoPorMes: {},
    },
    {
      id: "fx5",
      descricao: "Inspeção anual",
      valor: 4000,
      categoria: "Veículo",
      inicio: "2026-08",
      pagoPorMes: {},
    },
    { id: "fx6", descricao: "Lavagem", valor: 1500, categoria: "Veículo", pagoPorMes: {} },
  ],
  quilometragem: [
    { id: "k1", data: "2026-07-04", km: 1234, nota: "Lisboa" },
    { id: "k2", data: "2026-07-11", km: 12345.5 },
    { id: "k3", data: "2026-06-15", km: 800, nota: "Porto" },
  ],
};

export const CONTA_VEICULO_VAZIA: DadosVeiculo = {
  cargas: [],
  despesas: [],
  despesasFixas: [],
  quilometragem: [],
};

export interface KpiEsperado {
  rotulo: string;
  valor: string;
  sub?: string;
}

export interface LinhaEsperada {
  nome: string;
  detalhe: string;
  valor?: string;
  /** Só nas fixas. */
  selo?: "Pago" | "A pagar";
}

export interface CasoVeiculo {
  nome: string;
  mes: YearMonth;
  aba: AbaVeiculo;
  conta?: "principal" | "vazia";
  /** O que muda na configuração (o tipo de veículo e o primeiro dia da semana). */
  cfg?: Partial<Pick<ConfigConta, "tipoVeiculo" | "diaInicioSemana">>;
  /** Só nos Abastecimentos; omissão `mes`. */
  visao?: VisaoCargas;
  /** Quantas semanas se recua a partir da semana de hoje (negativo: avança). */
  semanasParaTras?: number;
  /** O armazém do veículo tem `erro`. */
  erro?: boolean;
  kpis: KpiEsperado[];
  /** O intervalo que o seletor de semana mostra. */
  semana?: string;
  /** A nota do tipo de veículo (Abastecimentos). */
  nota?: string;
  linhas: LinhaEsperada[];
  vazio?: { mensagem: string; sub: string };
  /** O que a app NATIVA dizia em vez de `vazio` quando só lia (P8a: sem «as abas acima» nem «o botão
   *  acima»). Desde a P8c a nativa diz `vazio`, como a web; fica só para a prova de `vazioParaLeitura`
   *  (função sem uso, ver `PENDENCIAS.md`). */
  vazioNativa?: { mensagem: string; sub?: string };
  /** Os locais de abastecimento (Abastecimentos). */
  locais?: string[];
}

const KM_JULHO = "13 579,5";
const KPIS_JULHO: KpiEsperado[] = [
  { rotulo: "Gasto do mês", valor: "€ 575,33" },
  { rotulo: "Abastecimentos", valor: "€ 93,33" },
  { rotulo: "Despesas", valor: "€ 142,00" },
  { rotulo: "Km no mês", valor: KM_JULHO },
];
const KPIS_AGOSTO: KpiEsperado[] = [
  { rotulo: "Gasto do mês", valor: "€ 425,00" },
  { rotulo: "Abastecimentos", valor: "€ 0,00" },
  { rotulo: "Despesas", valor: "€ 0,00" },
  { rotulo: "Km no mês", valor: "0" },
];
const KPIS_VAZIOS: KpiEsperado[] = [
  { rotulo: "Gasto do mês", valor: "€ 0,00" },
  { rotulo: "Abastecimentos", valor: "€ 0,00" },
  { rotulo: "Despesas", valor: "€ 0,00" },
  { rotulo: "Km no mês", valor: "0" },
];
const LOCAIS = ["Mobi.E Porto", "Galp Matosinhos", "Casa"];

// Os abastecimentos de julho como aparecem na aba Abastecimentos (a data mais recente primeiro).
const CARGA_CA5: LinhaEsperada = {
  nome: "Galp Matosinhos",
  detalhe: "15/07 · 5,00 kWh · € 1,70/kWh",
  valor: "€ 17,00",
};
const CARGA_CA4: LinhaEsperada = {
  nome: "Casa",
  detalhe: "14/07 · 10,00 kWh · € 0,00/kWh",
  valor: "€ 0,00",
};
const CARGA_CA3: LinhaEsperada = {
  nome: "Hub Frota",
  detalhe: "12/07 · 50,00 kWh · € 0,60/kWh · Frota A · frota",
  valor: "€ 30,00",
};
const CARGA_CA2: LinhaEsperada = {
  nome: "Galp Matosinhos",
  detalhe: "08/07 · 40,25 L · € 1,72/L",
  valor: "€ 69,23",
};
const CARGA_CA1: LinhaEsperada = {
  nome: "Mobi.E Porto",
  detalhe: "03/07 · 28,40 kWh · € 0,25/kWh · Sessão 12",
  valor: "€ 7,10",
};
const CARGA_CJ2: LinhaEsperada = {
  nome: "Mobi.E Porto",
  detalhe: "30/06 · 10,00 kWh · € 0,30/kWh",
  valor: "€ 3,00",
};

// As despesas de julho (a data mais recente primeiro). O espelho da fixa está na lista.
const DESPESAS_JULHO: LinhaEsperada[] = [
  { nome: "Portagem A28", detalhe: "Portagens · 09/07", valor: "€ 12,00" },
  { nome: "Seguro", detalhe: "06/07", valor: "€ 45,00" },
  { nome: "Seguro auto", detalhe: "05/07", valor: "€ 90,00" },
  { nome: "Revisão", detalhe: "óleo e filtros · 02/07", valor: "€ 85,00" },
];

const SUB_RESUMO_VAZIO = "Use as abas acima para registar km, abastecimentos e despesas.";

export const CASOS_VEICULO: CasoVeiculo[] = [
  {
    // Os 5 abastecimentos de julho (o da frota incluído, sem a marca «frota» neste resumo) e a
    // seguir as 4 despesas, cada grupo com a data mais recente primeiro.
    nome: "julho, Resumo: abastecimentos e despesas do mês, com a frota e o espelho da fixa",
    mes: "2026-07",
    aba: "resumo",
    kpis: KPIS_JULHO,
    linhas: [
      { nome: "Abastecimento · Galp Matosinhos", detalhe: "15/07 · 5,00 kWh", valor: "€ 17,00" },
      { nome: "Abastecimento · Casa", detalhe: "14/07 · 10,00 kWh", valor: "€ 0,00" },
      { nome: "Abastecimento · Hub Frota", detalhe: "12/07 · 50,00 kWh", valor: "€ 30,00" },
      { nome: "Abastecimento · Galp Matosinhos", detalhe: "08/07 · 40,25 L", valor: "€ 69,23" },
      { nome: "Abastecimento · Mobi.E Porto", detalhe: "03/07 · 28,40 kWh", valor: "€ 7,10" },
      ...DESPESAS_JULHO,
    ],
  },
  {
    // O registo misto mostra kWh (o que o abastecimento tem primeiro) e o preço por litro com a
    // unidade «kWh»: é assim na web. O de custo zero mostra € 0,00; a frota leva a sessão e a marca.
    nome: "julho, Abastecimentos (mês): elétrico, combustível, misto, frota e custo zero",
    mes: "2026-07",
    aba: "cargas",
    kpis: KPIS_JULHO,
    nota: "Veículo híbrido — mude em Definições › Veículo.",
    linhas: [CARGA_CA5, CARGA_CA4, CARGA_CA3, CARGA_CA2, CARGA_CA1],
    locais: LOCAIS,
  },
  {
    // Semana de segunda a domingo que contém hoje: 13/07 a 19/07. Dos 5 abastecimentos só há o de
    // 14/07 (0,00) e o de 15/07 (17,00): total € 17,00. O de 12/07 é domingo e cai na semana de trás.
    nome: "julho, Abastecimentos, semana de hoje (segunda a domingo)",
    mes: "2026-07",
    aba: "cargas",
    visao: "semana",
    semana: "13/07 – 19/07",
    kpis: [
      KPIS_JULHO[0],
      { rotulo: "Abastecimentos", valor: "€ 17,00", sub: "13/07 – 19/07" },
      KPIS_JULHO[2],
      KPIS_JULHO[3],
    ],
    nota: "Veículo híbrido — mude em Definições › Veículo.",
    linhas: [CARGA_CA5, CARGA_CA4],
    locais: LOCAIS,
  },
  {
    // Com a semana a começar ao domingo, hoje cai em 12/07 a 18/07 e entra a recarga da frota de
    // 12/07, que aparece na lista mas fica fora do total: € 0,00 + € 17,00 = € 17,00.
    nome: "julho, Abastecimentos, semana de hoje a começar ao domingo (a frota fica fora do total)",
    mes: "2026-07",
    aba: "cargas",
    visao: "semana",
    semana: "12/07 – 18/07",
    cfg: { diaInicioSemana: 0 },
    kpis: [
      KPIS_JULHO[0],
      { rotulo: "Abastecimentos", valor: "€ 17,00", sub: "12/07 – 18/07" },
      KPIS_JULHO[2],
      KPIS_JULHO[3],
    ],
    nota: "Veículo híbrido — mude em Definições › Veículo.",
    linhas: [CARGA_CA5, CARGA_CA4, CARGA_CA3],
    locais: LOCAIS,
  },
  {
    // A primeira semana (29/06 a 05/07) começa em junho: apanha o abastecimento de 30/06 além do de
    // 03/07. Total 3,00 + 7,10 = € 10,10.
    nome: "julho, Abastecimentos, primeira semana (apanha o fim de junho)",
    mes: "2026-07",
    aba: "cargas",
    visao: "semana",
    semanasParaTras: 2,
    semana: "29/06 – 05/07",
    kpis: [
      KPIS_JULHO[0],
      { rotulo: "Abastecimentos", valor: "€ 10,10", sub: "29/06 – 05/07" },
      KPIS_JULHO[2],
      KPIS_JULHO[3],
    ],
    nota: "Veículo híbrido — mude em Definições › Veículo.",
    linhas: [CARGA_CA1, CARGA_CJ2],
    locais: LOCAIS,
  },
  {
    nome: "julho, Abastecimentos, semana vazia (27/07 a 02/08)",
    mes: "2026-07",
    aba: "cargas",
    visao: "semana",
    semanasParaTras: -2,
    semana: "27/07 – 02/08",
    kpis: [
      KPIS_JULHO[0],
      { rotulo: "Abastecimentos", valor: "€ 0,00", sub: "27/07 – 02/08" },
      KPIS_JULHO[2],
      KPIS_JULHO[3],
    ],
    nota: "Veículo híbrido — mude em Definições › Veículo.",
    linhas: [],
    vazio: { mensagem: "Nenhum abastecimento em 27/07 – 02/08", sub: "Toque em + para registar." },
    locais: LOCAIS,
  },
  {
    // «Seguro» é uma despesa sem descrição (o título cai na categoria antiga); «Portagem A28» mostra
    // a categoria antiga na linha de baixo; «Revisão» a nota; «Seguro auto» é o espelho da fixa.
    nome: "julho, Despesas: sem descrição, categoria antiga, nota e espelho da fixa",
    mes: "2026-07",
    aba: "despesas",
    kpis: KPIS_JULHO,
    linhas: DESPESAS_JULHO,
  },
  {
    // Seguro auto: marcada à mão. Leasing: débito automático do dia 10, já vencido. Portagem mensal:
    // débito automático do dia 27, por vencer. Lavagem: sem marca. Carrinha antiga (terminou em maio)
    // e Inspeção anual (começa em agosto) não aparecem.
    nome: "julho, Fixas: paga à mão, débito automático vencido e por vencer, terminada e futura",
    mes: "2026-07",
    aba: "fixas",
    kpis: KPIS_JULHO,
    linhas: [
      { nome: "Seguro auto", detalhe: "Veículo · dia 5", valor: "€ 90,00", selo: "Pago" },
      { nome: "Leasing", detalhe: "Veículo · dia 10", valor: "€ 250,00", selo: "Pago" },
      { nome: "Portagem mensal", detalhe: "Veículo · dia 27", valor: "€ 30,00", selo: "A pagar" },
      { nome: "Lavagem", detalhe: "Veículo", valor: "€ 15,00", selo: "A pagar" },
    ],
  },
  {
    // 12345,5 km tem o espaço de milhares sem quebra e a vírgula decimal; 1234 fica sem espaço (o
    // português só separa a partir de 5 dígitos). Os km não têm valor em euros.
    nome: "julho, Km: 1234 e 12345,5",
    mes: "2026-07",
    aba: "km",
    kpis: KPIS_JULHO,
    linhas: [
      { nome: "12 345,5 km", detalhe: "11/07" },
      { nome: "1234 km", detalhe: "04/07 · Lisboa" },
    ],
  },
  {
    // Junho já passou: as fixas contam todas por inteiro e o débito automático conta como pago.
    nome: "junho (passado), Resumo",
    mes: "2026-06",
    aba: "resumo",
    kpis: [
      { rotulo: "Gasto do mês", valor: "€ 594,00" },
      { rotulo: "Abastecimentos", valor: "€ 9,00" },
      { rotulo: "Despesas", valor: "€ 200,00" },
      { rotulo: "Km no mês", valor: "800" },
    ],
    linhas: [
      { nome: "Abastecimento · Mobi.E Porto", detalhe: "30/06 · 10,00 kWh", valor: "€ 3,00" },
      { nome: "Abastecimento · Casa", detalhe: "20/06 · 20,00 kWh", valor: "€ 6,00" },
      { nome: "Pneus", detalhe: "18/06", valor: "€ 200,00" },
    ],
  },
  {
    // Junho: as duas de débito automático contam como pagas (o mês passou); a Lavagem não tem marca.
    nome: "junho (passado), Fixas: o débito automático conta como pago",
    mes: "2026-06",
    aba: "fixas",
    kpis: [
      { rotulo: "Gasto do mês", valor: "€ 594,00" },
      { rotulo: "Abastecimentos", valor: "€ 9,00" },
      { rotulo: "Despesas", valor: "€ 200,00" },
      { rotulo: "Km no mês", valor: "800" },
    ],
    linhas: [
      { nome: "Seguro auto", detalhe: "Veículo · dia 5", valor: "€ 90,00", selo: "Pago" },
      { nome: "Leasing", detalhe: "Veículo · dia 10", valor: "€ 250,00", selo: "Pago" },
      { nome: "Portagem mensal", detalhe: "Veículo · dia 27", valor: "€ 30,00", selo: "Pago" },
      { nome: "Lavagem", detalhe: "Veículo", valor: "€ 15,00", selo: "A pagar" },
    ],
  },
  {
    // Agosto ainda não chegou: nenhuma está paga, e o gasto do mês já soma as 5 fixas ativas.
    nome: "agosto (futuro), Fixas: nenhuma paga e o gasto soma todas por inteiro",
    mes: "2026-08",
    aba: "fixas",
    kpis: KPIS_AGOSTO,
    linhas: [
      { nome: "Seguro auto", detalhe: "Veículo · dia 5", valor: "€ 90,00", selo: "A pagar" },
      { nome: "Leasing", detalhe: "Veículo · dia 10", valor: "€ 250,00", selo: "A pagar" },
      { nome: "Portagem mensal", detalhe: "Veículo · dia 27", valor: "€ 30,00", selo: "A pagar" },
      { nome: "Inspeção anual", detalhe: "Veículo", valor: "€ 40,00", selo: "A pagar" },
      { nome: "Lavagem", detalhe: "Veículo", valor: "€ 15,00", selo: "A pagar" },
    ],
  },
  {
    nome: "agosto, Resumo vazio (a conta tem dados, o mês não)",
    mes: "2026-08",
    aba: "resumo",
    kpis: KPIS_AGOSTO,
    linhas: [],
    vazio: { mensagem: "Nenhum registo do veículo em agosto 2026", sub: SUB_RESUMO_VAZIO },
    vazioNativa: { mensagem: "Nenhum registo do veículo em agosto 2026" },
  },
  {
    nome: "conta vazia, Resumo",
    mes: "2026-07",
    aba: "resumo",
    conta: "vazia",
    kpis: KPIS_VAZIOS,
    linhas: [],
    vazio: { mensagem: "Nenhum registo do veículo ainda", sub: SUB_RESUMO_VAZIO },
    vazioNativa: { mensagem: "Nenhum registo do veículo ainda" },
  },
  {
    nome: "agosto, Abastecimentos vazio, veículo a combustão",
    mes: "2026-08",
    aba: "cargas",
    cfg: { tipoVeiculo: "combustao" },
    kpis: KPIS_AGOSTO,
    nota: "Veículo combustão — mude em Definições › Veículo.",
    linhas: [],
    vazio: { mensagem: "Nenhum abastecimento em agosto 2026", sub: "Toque em + para registar." },
    locais: LOCAIS,
  },
  {
    nome: "agosto, Abastecimentos vazio, veículo elétrico",
    mes: "2026-08",
    aba: "cargas",
    cfg: { tipoVeiculo: "eletrico" },
    kpis: KPIS_AGOSTO,
    nota: "Veículo elétrico — mude em Definições › Veículo.",
    linhas: [],
    vazio: { mensagem: "Nenhum abastecimento em agosto 2026", sub: "Toque em + para registar." },
    locais: LOCAIS,
  },
  {
    nome: "agosto, Despesas vazio",
    mes: "2026-08",
    aba: "despesas",
    kpis: KPIS_AGOSTO,
    linhas: [],
    vazio: {
      mensagem: "Nenhuma despesa do veículo em agosto 2026",
      sub: "Manutenção, seguro, portagens — registe com o botão acima.",
    },
    vazioNativa: {
      mensagem: "Nenhuma despesa do veículo em agosto 2026",
      sub: "Manutenção, seguro, portagens.",
    },
  },
  {
    nome: "conta vazia, Fixas vazio",
    mes: "2026-07",
    aba: "fixas",
    conta: "vazia",
    kpis: KPIS_VAZIOS,
    linhas: [],
    vazio: {
      mensagem: "Nenhuma despesa fixa do veículo em julho 2026",
      sub: "As já criadas começam ou terminam em outros meses.",
    },
  },
  {
    nome: "agosto, Km vazio",
    mes: "2026-08",
    aba: "km",
    kpis: KPIS_AGOSTO,
    linhas: [],
    vazio: {
      mensagem: "Nenhum registo de km em agosto 2026",
      sub: "Anote os km de cada viagem ou semana.",
    },
  },
  {
    // O armazém do veículo caiu: o aviso aparece e os números que lá estavam continuam.
    nome: "erro de sincronização: o aviso aparece e os dados continuam",
    mes: "2026-07",
    aba: "despesas",
    erro: true,
    kpis: KPIS_JULHO,
    linhas: DESPESAS_JULHO,
  },
];

/** Os casos que só a nativa prova (a web não tem o modo discreto como texto: desfoca). Tudo o que
 *  é dinheiro (valores e preços por unidade) vira `••••`; km, kWh, litros e datas ficam. */
export const CASOS_DISCRETO: CasoVeiculo[] = [
  {
    nome: "modo discreto, Abastecimentos: euros e preços escondidos, kWh, litros e datas à vista",
    mes: "2026-07",
    aba: "cargas",
    kpis: [
      { rotulo: "Gasto do mês", valor: "••••" },
      { rotulo: "Abastecimentos", valor: "••••" },
      { rotulo: "Despesas", valor: "••••" },
      { rotulo: "Km no mês", valor: KM_JULHO },
    ],
    nota: "Veículo híbrido — mude em Definições › Veículo.",
    linhas: [
      { nome: "Galp Matosinhos", detalhe: "15/07 · 5,00 kWh · ••••/kWh", valor: "••••" },
      { nome: "Casa", detalhe: "14/07 · 10,00 kWh · ••••/kWh", valor: "••••" },
      {
        nome: "Hub Frota",
        detalhe: "12/07 · 50,00 kWh · ••••/kWh · Frota A · frota",
        valor: "••••",
      },
      { nome: "Galp Matosinhos", detalhe: "08/07 · 40,25 L · ••••/L", valor: "••••" },
      {
        nome: "Mobi.E Porto",
        detalhe: "03/07 · 28,40 kWh · ••••/kWh · Sessão 12",
        valor: "••••",
      },
    ],
    locais: LOCAIS,
  },
  {
    nome: "modo discreto, Fixas: o selo e o dia à vista, o valor escondido",
    mes: "2026-07",
    aba: "fixas",
    kpis: [
      { rotulo: "Gasto do mês", valor: "••••" },
      { rotulo: "Abastecimentos", valor: "••••" },
      { rotulo: "Despesas", valor: "••••" },
      { rotulo: "Km no mês", valor: KM_JULHO },
    ],
    linhas: [
      { nome: "Seguro auto", detalhe: "Veículo · dia 5", valor: "••••", selo: "Pago" },
      { nome: "Leasing", detalhe: "Veículo · dia 10", valor: "••••", selo: "Pago" },
      { nome: "Portagem mensal", detalhe: "Veículo · dia 27", valor: "••••", selo: "A pagar" },
      { nome: "Lavagem", detalhe: "Veículo", valor: "••••", selo: "A pagar" },
    ],
  },
];
