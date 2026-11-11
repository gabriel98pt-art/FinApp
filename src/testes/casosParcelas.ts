// Prova de paridade de Parcelas (fase P5b, só leitura): a MESMA conta e os mesmos números
// esperados correm na página da web (`pages/ParcelasParidade.test.tsx`, vitest), no ecrã da app
// nativa (`movel/ecras/SecaoParcelas.test.tsx`, jest) e sobre a função pura
// (`utils/cartoes-e-parcelas/quadroParcelas.test.ts`). Os três têm de dar exatamente os mesmos
// números.
//
// A conta é a de `casosCartoes.ts` («hoje» é 15/07/2026, o cartão A com débito direto da
// parcela `pA`) com mais cinco compras parceladas. Os valores esperados são cêntimos escritos À
// MÃO, com a soma ao lado. NUNCA se obtêm chamando as funções sob teste.
//
// Como se lê a conta (regras de `utils/cartoes-e-parcelas/parcelas.ts`):
//  - o mês que conta é o do CABEÇALHO, não o de hoje; o dia de hoje (15/07) decide o mês em curso;
//  - uma parcela com cartão e débito direto está paga em todos os meses ANTES do mostrado, e no
//    mostrado só se o último dia desse mês (sem dia de vencimento) já passou: com «hoje» em
//    15/07/2026 isso é verdade para junho e falso para julho em diante; as pagas à mão valem
//    sempre, seja qual for o mês mostrado;
//  - «por mês» é o valor do próximo mês em aberto (numa liquidada, o da primeira);
//  - «a pagar» é a soma dos meses em aberto;
//  - o resto da divisão fica para as primeiras prestações.

import type { DespesaCorrente, Parcela } from "../types";
import { parcelasCartoes } from "./casosCartoes";

export const HOJE_PARCELAS = "2026-07-15";

const VISA_A = "Visa A";
const MASTER_B = "Mastercard B";

export const parcelasConta: Parcela[] = [
  // pA (de casosCartoes): Telemóvel, 300,00 em 3 x 100,00 (junho a agosto), débito direto no cartão A.
  ...parcelasCartoes,
  // Em curso, manual, sem cartão: 600,00 em 6 x 100,00 desde maio; maio, junho e julho pagos.
  {
    id: "pB",
    descricao: "Sofá",
    total: 60000,
    numParcelas: 6,
    primeiroMes: "2026-05",
    categoria: "Casa",
    diaVencimento: 10,
    pagoPorMes: { "2026-05": true, "2026-06": true, "2026-07": true },
  },
  // Liquidada: 90,00 em 3 x 30,00 (março a maio), tudo pago.
  {
    id: "pC",
    descricao: "Auriculares",
    total: 9000,
    numParcelas: 3,
    primeiroMes: "2026-03",
    categoria: "Compras",
    pagoPorMes: { "2026-03": true, "2026-04": true, "2026-05": true },
  },
  // Uma parcela só: 45,50 em julho, por pagar.
  {
    id: "pD",
    descricao: "Bilhete",
    total: 4550,
    numParcelas: 1,
    primeiroMes: "2026-07",
    categoria: "Lazer",
    diaVencimento: 25,
    pagoPorMes: {},
  },
  // Valor irregular: 500,00 em 4 meses (junho a setembro), com julho acertado a 130,00 e agosto a
  // 120,00; junho pago. Os meses: 125,00 + 130,00 + 120,00 + 125,00 = 500,00.
  {
    id: "pF",
    descricao: "Máquina de lavar",
    total: 50000,
    numParcelas: 4,
    primeiroMes: "2026-06",
    categoria: "Casa",
    diaVencimento: 5,
    overridePorMes: { "2026-07": 13000, "2026-08": 12000 },
    pagoPorMes: { "2026-06": true },
  },
  // Atravessa o ano, com débito direto no cartão B: 600,01 em 4 meses (novembro de 2026 a fevereiro
  // de 2027). 60001 / 4 = 15000 e sobra 1 cêntimo para a primeira: 150,01 + 150,00 + 150,00 + 150,00.
  {
    id: "pG",
    descricao: "Portátil",
    total: 60001,
    numParcelas: 4,
    primeiroMes: "2026-11",
    categoria: "Compras",
    cartao: MASTER_B,
    autoDebit: true,
    pagoPorMes: {},
  },
];

/** Os lançamentos que cada pagamento manual criou (origem `parc`): dão a data real da prestação no
 *  extrato e ficam fora dele por si. Não entram nas contas de Cartões. */
const espelho = (
  id: string,
  p: Parcela,
  mes: string,
  data: string,
  valor: number,
): DespesaCorrente => ({
  id,
  descricao: p.descricao,
  valor,
  data,
  categoria: p.categoria ?? "Parcelas",
  origem: "parc",
  parcelaId: p.id,
  parcelaMes: mes,
});
const [, pB, , , pF] = parcelasConta;
export const despesasParcelas: DespesaCorrente[] = [
  espelho("mB5", pB, "2026-05", "2026-05-11", 10000),
  espelho("mB6", pB, "2026-06", "2026-06-11", 10000),
  espelho("mB7", pB, "2026-07", "2026-07-12", 10000),
  espelho("mF6", pF, "2026-06", "2026-06-08", 12500),
];

// ---------------------------------------------------------------------------------------------
// O que a lista tem de mostrar (cêntimos à mão)
// ---------------------------------------------------------------------------------------------

export interface ParcelaEsperada {
  id: string;
  descricao: string;
  /** O nome do cartão que se vê, ou null. */
  cartao: string | null;
  /** O anel «pagas/total». */
  pagas: number;
  total: number;
  /** O «por mês» da linha. */
  porMes: number;
  /** O «a pagar» da linha; 0 numa liquidada (a linha diz «liquidada»). */
  porPagar: number;
  /** O próximo mês em aberto («2026-07»), ou null numa liquidada. */
  proximoMes: string | null;
  debitoDireto: boolean;
}

export interface CasoMesParcelas {
  mes: string;
  rotulo: string;
  /** O «/mês» do cabeçalho. */
  totalDoMes: number;
  /** O «a pagar» do cabeçalho. */
  restanteTotal: number;
  /** Em curso, pela ordem «Mais recentes» (mês da primeira parcela, o mais novo primeiro; iguais
   *  ficam na ordem em que estão guardadas). */
  ativas: ParcelaEsperada[];
  liquidadas: ParcelaEsperada[];
}

const e = (
  id: string,
  descricao: string,
  cartao: string | null,
  pagas: number,
  total: number,
  porMes: number,
  porPagar: number,
  proximoMes: string | null,
  debitoDireto = false,
): ParcelaEsperada => ({
  id,
  descricao,
  cartao,
  pagas,
  total,
  porMes,
  porPagar,
  proximoMes,
  debitoDireto,
});

// Portátil (pG) fora do ano de 2027: nenhum mês pago, 150,01 por mês, 600,01 a pagar.
const G_LONGE = e("pG", "Portátil", MASTER_B, 0, 4, 15001, 60001, "2026-11", true);
// Bilhete (pD): 45,50 por pagar em julho, em todos os meses mostrados.
const D = e("pD", "Bilhete", null, 0, 1, 4550, 4550, "2026-07");
// Máquina de lavar (pF): junho pago; julho 130,00 é o próximo; a pagar 130,00 + 120,00 + 125,00.
const F = e("pF", "Máquina de lavar", null, 1, 4, 13000, 37500, "2026-07");
// Sofá (pB): maio, junho e julho pagos; o próximo é agosto, 100,00; a pagar 3 x 100,00.
const B = e("pB", "Sofá", null, 3, 6, 10000, 30000, "2026-08");
// Auriculares (pC): liquidada; por mês mostra o da primeira parcela, 30,00.
const C = e("pC", "Auriculares", null, 3, 3, 3000, 0, null);

export const CASOS_PARCELAS: CasoMesParcelas[] = [
  {
    mes: "2026-06",
    rotulo: "junho 2026",
    // /mês: Telemóvel 100,00 + Sofá (2.º) 100,00 + Máquina (1.º) 125,00 = 325,00.
    totalDoMes: 32500,
    // a pagar: Telemóvel 200,00 + Sofá 300,00 + Auriculares 0 + Bilhete 45,50 + Máquina 375,00
    //   + Portátil 600,01 = 1520,51.
    restanteTotal: 152051,
    ativas: [
      G_LONGE,
      D,
      // Telemóvel, mês de junho: o débito direto de junho conta como pago (30/06 já passou);
      // julho e agosto por pagar, 100,00 cada.
      e("pA", "Telemóvel", VISA_A, 1, 3, 10000, 20000, "2026-07", true),
      F,
      B,
    ],
    liquidadas: [C],
  },
  {
    mes: "2026-07",
    rotulo: "julho 2026",
    // /mês: Telemóvel 100,00 + Sofá (3.º) 100,00 + Bilhete 45,50 + Máquina (2.º) 130,00 = 375,50.
    totalDoMes: 37550,
    // Igual a junho: 200,00 + 300,00 + 0 + 45,50 + 375,00 + 600,01 = 1520,51.
    restanteTotal: 152051,
    ativas: [
      G_LONGE,
      D,
      // Julho: o débito direto de julho só sai a 31/07, por isso ainda não está pago.
      e("pA", "Telemóvel", VISA_A, 1, 3, 10000, 20000, "2026-07", true),
      F,
      B,
    ],
    liquidadas: [C],
  },
  {
    mes: "2026-08",
    rotulo: "agosto 2026",
    // /mês: Telemóvel 100,00 + Sofá (4.º) 100,00 + Máquina (3.º) 120,00 = 320,00.
    totalDoMes: 32000,
    // a pagar: Telemóvel 100,00 (só agosto) + Sofá 300,00 + 0 + Bilhete 45,50 + Máquina 375,00
    //   + Portátil 600,01 = 1420,51.
    restanteTotal: 142051,
    ativas: [
      G_LONGE,
      D,
      // Agosto: junho e julho (antes do mês mostrado) pagos; falta só agosto.
      e("pA", "Telemóvel", VISA_A, 2, 3, 10000, 10000, "2026-08", true),
      F,
      B,
    ],
    liquidadas: [C],
  },
  {
    mes: "2027-01",
    rotulo: "janeiro 2027",
    // /mês: só o Portátil tem janeiro de 2027 no plano (3.º, 150,00).
    totalDoMes: 15000,
    // a pagar: Telemóvel 0 + Sofá 300,00 + 0 + Bilhete 45,50 + Máquina 375,00 + Portátil 300,00
    //   (janeiro e fevereiro) = 1020,50.
    restanteTotal: 102050,
    ativas: [
      // Portátil em janeiro de 2027: novembro e dezembro (antes do mês mostrado) pagos por débito
      // direto; janeiro sai a 31/01/2027, depois de «hoje». Por mês 150,00 (o resto era da 1.ª).
      e("pG", "Portátil", MASTER_B, 2, 4, 15000, 30000, "2027-01", true),
      D,
      F,
      B,
    ],
    // Telemóvel: os três meses (junho a agosto) são anteriores a janeiro de 2027: liquidada, e o
    // «por mês» é o da primeira parcela, 100,00. Mais recente primeiro: junho de 2026 antes de março.
    liquidadas: [e("pA", "Telemóvel", VISA_A, 3, 3, 10000, 0, null, true), C],
  },
];

/** Em julho de 2026, as outras ordens (os ids das ativas, na ordem). Calculadas à mão:
 *  - próximo vencimento: primeiro o mês do próximo em aberto, depois o dia: em julho a Máquina
 *    (dia 5), o Telemóvel (dia 25 da fatura do cartão A) e o Bilhete (dia 25; iguais ficam como
 *    estão guardadas), depois o Sofá (agosto) e o Portátil (novembro);
 *  - valor restante, do maior para o menor: 600,01, 375,00, 300,00, 200,00, 45,50;
 *  - maior valor da parcela (por mês): 150,01, 130,00, 100,00 (Telemóvel e Sofá, como guardadas),
 *    45,50; a menor é o inverso;
 *  - mais antigas: pelo mês da primeira parcela (Sofá maio, Telemóvel e Máquina junho, Bilhete
 *    julho, Portátil novembro); maior valor: pelo total da compra (600,01, 600,00, 500,00, 300,00,
 *    45,50); menor valor é o inverso. */
export const ORDENS_PARCELAS_JULHO: Record<string, string[]> = {
  proximoVencimento: ["pF", "pA", "pD", "pB", "pG"],
  valorRestante: ["pG", "pF", "pB", "pA", "pD"],
  maiorValorParcela: ["pG", "pF", "pA", "pB", "pD"],
  menorValorParcela: ["pD", "pA", "pB", "pF", "pG"],
  antigas: ["pB", "pA", "pF", "pD", "pG"],
  maiorValor: ["pG", "pB", "pF", "pA", "pD"],
  menorValor: ["pD", "pA", "pF", "pB", "pG"],
};

/** Os meses de uma parcela com valor irregular (Máquina de lavar, vista de julho): junho pago
 *  (125,00), julho e agosto acertados à mão, setembro com a divisão normal. */
export const MESES_DA_MAQUINA = [
  { mes: "2026-06", valor: 12500, paga: true },
  { mes: "2026-07", valor: 13000, paga: false },
  { mes: "2026-08", valor: 12000, paga: false },
  { mes: "2026-09", valor: 12500, paga: false },
];
