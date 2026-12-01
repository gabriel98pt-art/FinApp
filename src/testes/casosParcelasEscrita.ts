// Prova de paridade da ESCRITA de parcelas (fase P5c): o que uma pessoa faz a uma parcela (pagar um
// mês, pagar tudo, estornar, ajustar o valor de um mês, editar, apagar, o cartão de um pagamento e
// os serviços de prestações) e o pacote que chega ao ponto de escrita (`gravarPatch` e
// `gravarValor`). Os mesmos casos correm em três sítios e têm de dar o MESMO pacote, byte a byte
// (`canonico`, chaves por ordem):
//  - na página da web de verdade (`pages/ParcelasEscritaParidade.test.tsx`, vitest, com os serviços
//    a sério e só o ponto de escrita simulado);
//  - no ecrã da app nativa (`movel/ecras/SecaoParcelas.test.tsx`, jest, também com os serviços a
//    sério);
//  - sobre os serviços e a lógica pura (`services/parcelasEscrita.test.ts`).
//
// A conta é a de `casosParcelas.ts` («hoje» é 15/07/2026, o mês do cabeçalho é julho se o caso não
// disser outro) com mais quatro compras. Cada pacote esperado está escrito À MÃO, caminho a caminho
// (`caminho: valor`), com a conta nos comentários. NUNCA se obtém chamando as funções sob teste.
//
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o (`soNativa` e `semMensagemNaWeb`):
//  - o estorno de um mês não tem botão na web (só o serviço existe): a web corre o serviço, a
//    nativa o botão;
//  - a nativa recusa com uma frase o que a web só trava no HTML (nº de parcelas fora de 1 a 120,
//    descrição só com espaços), e a web gravaria uma descrição vazia.

import type { DespesaCorrente, Parcela } from "../types";
import { cfgCartoes } from "./casosCartoes";
import { despesasParcelas, parcelasConta } from "./casosParcelas";

export const ID_FIXO_PARCELA = "ID_FIXO";
export const HOJE_ESCRITA = "2026-07-15";
export const MES_ESCRITA = "2026-07";

// ---------------------------------------------------------------------------------------------
// A conta
// ---------------------------------------------------------------------------------------------

/** O que a conta de Parcelas já tem (pA a pG) e mais quatro compras para a escrita. */
export const parcelasEscrita: Parcela[] = [
  ...parcelasConta,
  // pH: Frigorífico, 100,00 em 3 x (33,34 + 33,33 + 33,33), julho a setembro, no cartão Visa A, SEM
  // débito direto, nada pago.
  {
    id: "pH",
    descricao: "Frigorífico",
    total: 10000,
    numParcelas: 3,
    primeiroMes: "2026-07",
    categoria: "Casa",
    diaVencimento: 20,
    cartao: "Visa A",
    autoDebit: false,
    pagoPorMes: {},
  },
  // pI: Cadeira, 70,01 em 2 meses (junho e julho) com os dois meses acertados à mão: 36,00 + 34,01 =
  // 70,01. Junho pago (o lançamento dI6 vale 36,00). O automático seria 35,01 + 35,00.
  {
    id: "pI",
    descricao: "Cadeira",
    total: 7001,
    numParcelas: 2,
    primeiroMes: "2026-06",
    categoria: "Casa",
    overridePorMes: { "2026-06": 3600, "2026-07": 3401 },
    pagoPorMes: { "2026-06": true },
  },
  // pK: Selo, 0,01 numa parcela só (julho), sem categoria e com uma nota antiga.
  {
    id: "pK",
    descricao: "Selo",
    nota: "Imposto de circulação",
    total: 1,
    numParcelas: 1,
    primeiroMes: "2026-07",
    pagoPorMes: {},
  },
  // pL: Viagem, 900,01 em 3 meses que atravessam o ano (dezembro de 2026 a fevereiro de 2027):
  // 300,01 + 300,00 + 300,00 = 900,01. Dezembro pago (o lançamento dL12 vale 300,01).
  {
    id: "pL",
    descricao: "Viagem",
    total: 90001,
    numParcelas: 3,
    primeiroMes: "2026-12",
    categoria: "Lazer",
    pagoPorMes: { "2026-12": true },
  },
];

const espelho = (
  id: string,
  p: string,
  descricao: string,
  mes: string,
  data: string,
  valor: number,
  nota: string,
  categoria: string,
  contaCartao?: string,
): DespesaCorrente => ({
  id,
  descricao,
  valor,
  data,
  categoria,
  origem: "parc",
  parcelaId: p,
  parcelaMes: mes,
  nota,
  ...(contaCartao ? { contaCartao } : {}),
});

/** Os lançamentos dos pagamentos de `casosParcelas` (mB5 a mB7 do Sofá, mF6 da Máquina) e os de
 *  pI e pL. O de pL dezembro foi pago com o cartão Visa A (para o caso de tirar o cartão). */
export const despesasEscrita: DespesaCorrente[] = [
  ...despesasParcelas,
  espelho("dI6", "pI", "Cadeira", "2026-06", "2026-06-09", 3600, "1ª de 2", "Casa"),
  espelho("dL12", "pL", "Viagem", "2026-12", "2026-12-10", 30001, "1ª de 3", "Lazer", "Visa A"),
];

/** A configuração de Cartões com dois serviços de prestações já registados. */
export const cfgEscrita = {
  ...cfgCartoes,
  intermediadoresParcelamento: ["Scalapay"],
};
/** A mesma, com a lista de serviços que o caso de editar o intermediador precisa (Klarna e Scalapay). */
export const cfgEscritaComKlarna = {
  ...cfgCartoes,
  intermediadoresParcelamento: ["Klarna", "Scalapay"],
};

// ---------------------------------------------------------------------------------------------
// Como se compara
// ---------------------------------------------------------------------------------------------

/** O pacote comparado byte a byte: chaves por ordem, em todos os níveis. */
export function canonico(valor: unknown): string {
  return JSON.stringify(valor, (_chave, v) =>
    v !== null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)),
        )
      : v,
  );
}

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

/** O que a pessoa muda na folha «Editar parcela». Só o que aparece é mexido. */
export interface MudaParcela {
  descricao?: string;
  /** Os dígitos do campo de dinheiro, como se escrevem: «12000» é 120,00. */
  digitosTotal?: string;
  /** O que fica escrito no campo «Nº parcelas». */
  numParcelas?: string;
  /** O primeiro mês («2026-09»). */
  primeiroMes?: string;
  /** O que fica escrito em «Dia do vencimento» (vazio apaga). */
  dia?: string;
  /** O nome da opção; «Parcelas» é a opção vazia («sem categoria»). */
  categoria?: string;
  /** O nome do cartão; «» é «Sem cartão». */
  cartao?: string;
  /** O nome do serviço; «» é «Nenhum serviço». */
  intermediador?: string;
  /** Ligar ou desligar o débito direto (só num cartão de crédito). */
  debitoDireto?: boolean;
}

export type OperacaoParcela =
  | { tipo: "pagarMes" }
  | { tipo: "pagarTudo" }
  | { tipo: "estornar" }
  | { tipo: "ajustarValor"; mes: string; digitos: string }
  | { tipo: "usarAutomatico"; mes: string }
  /** Vários acertos seguidos (cada um é um pacote). */
  | { tipo: "ajustarVarios"; acertos: { mes: string; digitos: string }[] }
  | { tipo: "editar"; muda: MudaParcela }
  | { tipo: "apagar" }
  | { tipo: "adicionarServico"; nome: string }
  | { tipo: "removerServico"; nome: string }
  /** O cartão do lançamento de um pagamento (`alvo` é o id do lançamento). */
  | { tipo: "cartaoDoPagamento"; cartao: string };

export type Esperado =
  | { pacote: Record<string, unknown> }
  /** Vários pacotes, um por passo, pela ordem. */
  | { pacotes: Record<string, unknown>[] }
  /** Nada se grava e a pessoa vê esta frase (`null` = nada se vê). */
  | { recusado: string | null };

export interface CasoParcelaEscrita {
  nome: string;
  /** O mês do cabeçalho. */
  mes?: string;
  /** O id da parcela (ou do lançamento, em `cartaoDoPagamento`). */
  alvo: string;
  operacao: OperacaoParcela;
  esperado: Esperado;
  /** A configuração do caso, se não for a de `cfgEscrita`. */
  cfg?: typeof cfgEscrita;
  /** Só a nativa corre o caso (a web não tem o botão, ou grava de outra maneira). */
  soNativa?: string;
  /** A web não mostra frase nenhuma (o HTML trava o campo antes). */
  semMensagemNaWeb?: true;
}

// Os registos inteiros de parcelas que as edições gravam (`cartao: null` e `autoDebit: false`
// aparecem porque a web grava `cartao || null` e `cartaoCredito && autoDebit`; `nota` e as chaves
// vazias saem).
const pH = {
  categoria: "Casa",
  cartao: "Visa A",
  autoDebit: false,
  descricao: "Frigorífico",
  diaVencimento: 20,
  numParcelas: 3,
  pagoPorMes: {},
  primeiroMes: "2026-07",
  total: 10000,
};
const pB = {
  categoria: "Casa",
  cartao: null,
  autoDebit: false,
  descricao: "Sofá",
  diaVencimento: 10,
  numParcelas: 6,
  pagoPorMes: { "2026-05": true, "2026-06": true, "2026-07": true },
  primeiroMes: "2026-05",
  total: 60000,
};
const pA = {
  categoria: "Compras",
  cartao: "Visa A",
  autoDebit: true,
  descricao: "Telemóvel",
  numParcelas: 3,
  pagoPorMes: {},
  primeiroMes: "2026-06",
  total: 30000,
};

export const CASOS_PARCELAS_ESCRITA: CasoParcelaEscrita[] = [
  // -------------------------------------------------------------------------------------------
  // Pagar um mês
  // -------------------------------------------------------------------------------------------
  {
    // pH ainda sem nada pago: julho é o 1.º mês, 100,00 / 3 = 33,34 (o resto de 1 cêntimo vai para
    // a primeira). O pagamento sai no cartão Visa A, no dia de hoje.
    nome: "pagar o 1.º mês",
    alvo: "pH",
    operacao: { tipo: "pagarMes" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Casa",
          contaCartao: "Visa A",
          data: "2026-07-15",
          descricao: "Frigorífico",
          nota: "1ª de 3",
          origem: "parc",
          parcelaId: "pH",
          parcelaMes: "2026-07",
          valor: 3334,
        },
        "parcelas/pH/pagoPorMes/2026-07": true,
      },
    },
  },
  {
    // pB (sem cartão) tem maio, junho e julho pagos: o mês em aberto é agosto, a 4.ª de 6, 600,00 / 6
    // = 100,00. Sem cartão, o lançamento não leva `contaCartao`.
    nome: "pagar um mês a meio da parcela, sem cartão",
    alvo: "pB",
    operacao: { tipo: "pagarMes" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Casa",
          data: "2026-07-15",
          descricao: "Sofá",
          nota: "4ª de 6",
          origem: "parc",
          parcelaId: "pB",
          parcelaMes: "2026-08",
          valor: 10000,
        },
        "parcelas/pB/pagoPorMes/2026-08": true,
      },
    },
  },
  {
    // pI só tem julho em aberto, o 2.º e último mês; vale o valor acertado (34,01), não o automático
    // (35,00). Depois deste pagamento a parcela fica liquidada.
    nome: "pagar o último mês, com valor acertado (fecha a parcela)",
    alvo: "pI",
    operacao: { tipo: "pagarMes" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Casa",
          data: "2026-07-15",
          descricao: "Cadeira",
          nota: "2ª de 2",
          origem: "parc",
          parcelaId: "pI",
          parcelaMes: "2026-07",
          valor: 3401,
        },
        "parcelas/pI/pagoPorMes/2026-07": true,
      },
    },
  },
  {
    // 1 cêntimo numa parcela só, sem categoria: cai em «Parcelas».
    nome: "pagar 1 cêntimo",
    alvo: "pK",
    operacao: { tipo: "pagarMes" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Parcelas",
          data: "2026-07-15",
          descricao: "Selo",
          nota: "1ª de 1",
          origem: "parc",
          parcelaId: "pK",
          parcelaMes: "2026-07",
          valor: 1,
        },
        "parcelas/pK/pagoPorMes/2026-07": true,
      },
    },
  },
  {
    // Cabeçalho em janeiro de 2027. pL tem dezembro pago: o próximo é janeiro, a 2.ª de 3, 900,01 / 3
    // dá 300,01 + 300,00 + 300,00, por isso janeiro vale 300,00.
    nome: "pagar um mês depois da virada de ano",
    mes: "2027-01",
    alvo: "pL",
    operacao: { tipo: "pagarMes" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Lazer",
          data: "2026-07-15",
          descricao: "Viagem",
          nota: "2ª de 3",
          origem: "parc",
          parcelaId: "pL",
          parcelaMes: "2027-01",
          valor: 30000,
        },
        "parcelas/pL/pagoPorMes/2027-01": true,
      },
    },
  },

  // -------------------------------------------------------------------------------------------
  // Pagar tudo (quitar)
  // -------------------------------------------------------------------------------------------
  {
    // pB tem agosto, setembro e outubro em aberto: 3 x 100,00 = 300,00 num lançamento só, e os três
    // meses ficam marcados.
    nome: "quitar com 3 meses em aberto",
    alvo: "pB",
    operacao: { tipo: "pagarTudo" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Casa",
          data: "2026-07-15",
          descricao: "Sofá (liquidação)",
          nota: "Liquidação antecipada — 3 parcela(s)",
          origem: "parc",
          parcelaId: "pB",
          mesesQuitados: ["2026-08", "2026-09", "2026-10"],
          parcelaMes: "quit",
          valor: 30000,
        },
        "parcelas/pB/pagoPorMes/2026-08": true,
        "parcelas/pB/pagoPorMes/2026-09": true,
        "parcelas/pB/pagoPorMes/2026-10": true,
      },
    },
  },
  {
    // pA (Telemóvel, débito direto no cartão Visa A): junho já saiu pela fatura; ficam julho e agosto,
    // 2 x 100,00 = 200,00. Junho não se marca.
    nome: "quitar uma parcela em débito direto",
    alvo: "pA",
    operacao: { tipo: "pagarTudo" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Compras",
          data: "2026-07-15",
          descricao: "Telemóvel (liquidação)",
          nota: "Liquidação antecipada — 2 parcela(s)",
          origem: "parc",
          parcelaId: "pA",
          mesesQuitados: ["2026-07", "2026-08"],
          parcelaMes: "quit",
          valor: 20000,
        },
        "parcelas/pA/pagoPorMes/2026-07": true,
        "parcelas/pA/pagoPorMes/2026-08": true,
      },
    },
  },
  {
    // pF tem junho pago; julho (130,00 acertado), agosto (120,00 acertado) e setembro (125,00
    // automático) em aberto: 130,00 + 120,00 + 125,00 = 375,00.
    nome: "quitar com valores acertados à mão",
    alvo: "pF",
    operacao: { tipo: "pagarTudo" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Casa",
          data: "2026-07-15",
          descricao: "Máquina de lavar (liquidação)",
          nota: "Liquidação antecipada — 3 parcela(s)",
          origem: "parc",
          parcelaId: "pF",
          mesesQuitados: ["2026-07", "2026-08", "2026-09"],
          parcelaMes: "quit",
          valor: 37500,
        },
        "parcelas/pF/pagoPorMes/2026-07": true,
        "parcelas/pF/pagoPorMes/2026-08": true,
        "parcelas/pF/pagoPorMes/2026-09": true,
      },
    },
  },
  {
    // Cabeçalho em janeiro de 2027. pG (Portátil, débito direto no cartão Mastercard B, 600,01 em 4
    // meses a partir de novembro): novembro e dezembro já saíram; janeiro e fevereiro em aberto,
    // 150,00 + 150,00 = 300,00 (os 150,01 de novembro já saíram).
    nome: "quitar depois da virada de ano, em débito direto",
    mes: "2027-01",
    alvo: "pG",
    operacao: { tipo: "pagarTudo" },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Compras",
          data: "2026-07-15",
          descricao: "Portátil (liquidação)",
          nota: "Liquidação antecipada — 2 parcela(s)",
          origem: "parc",
          parcelaId: "pG",
          mesesQuitados: ["2027-01", "2027-02"],
          parcelaMes: "quit",
          valor: 30000,
        },
        "parcelas/pG/pagoPorMes/2027-01": true,
        "parcelas/pG/pagoPorMes/2027-02": true,
      },
    },
  },

  // -------------------------------------------------------------------------------------------
  // Estornar (só o último mês pago)
  // -------------------------------------------------------------------------------------------
  {
    // pB: o último mês pago é julho (lançamento mB7). Sai a marca e o lançamento.
    nome: "estornar o último mês pago",
    alvo: "pB",
    operacao: { tipo: "estornar" },
    soNativa: "a web não tem botão de estorno: corre o serviço",
    esperado: {
      pacote: { "despesasCorrentes/mB7": null, "parcelas/pB/pagoPorMes/2026-07": null },
    },
  },
  {
    // pI: o único mês pago é junho (lançamento dI6).
    nome: "estornar o único mês pago",
    alvo: "pI",
    operacao: { tipo: "estornar" },
    soNativa: "a web não tem botão de estorno: corre o serviço",
    esperado: {
      pacote: { "despesasCorrentes/dI6": null, "parcelas/pI/pagoPorMes/2026-06": null },
    },
  },

  // -------------------------------------------------------------------------------------------
  // O valor de um mês (FolhaValoresParcela)
  // -------------------------------------------------------------------------------------------
  {
    // pB, agosto em aberto, passa a 110,00 (11000 cêntimos): só o acerto, não há lançamento.
    nome: "acertar o valor de um mês em aberto",
    alvo: "pB",
    operacao: { tipo: "ajustarValor", mes: "2026-08", digitos: "11000" },
    esperado: { pacote: { "parcelas/pB/overridePorMes/2026-08": 11000 } },
  },
  {
    // pB, julho já pago (lançamento mB7), passa a 105,00: o acerto e o lançamento mudam juntos.
    nome: "acertar o valor de um mês já pago, com o lançamento",
    alvo: "pB",
    operacao: { tipo: "ajustarValor", mes: "2026-07", digitos: "10500" },
    esperado: {
      pacote: { "despesasCorrentes/mB7/valor": 10500, "parcelas/pB/overridePorMes/2026-07": 10500 },
    },
  },
  {
    // pA, junho já saiu pelo débito direto e não tem lançamento: só o acerto (90,00).
    nome: "acertar o valor de um mês pago em débito direto",
    alvo: "pA",
    operacao: { tipo: "ajustarValor", mes: "2026-06", digitos: "9000" },
    esperado: { pacote: { "parcelas/pA/overridePorMes/2026-06": 9000 } },
  },
  {
    nome: "acertar um mês para 1 cêntimo",
    alvo: "pH",
    operacao: { tipo: "ajustarValor", mes: "2026-08", digitos: "1" },
    esperado: { pacote: { "parcelas/pH/overridePorMes/2026-08": 1 } },
  },
  {
    // pF, julho (acertado a 130,00) volta ao automático; não tem lançamento: só sai o acerto.
    nome: "voltar ao valor automático de um mês em aberto",
    alvo: "pF",
    operacao: { tipo: "usarAutomatico", mes: "2026-07" },
    esperado: { pacote: { "parcelas/pF/overridePorMes/2026-07": null } },
  },
  {
    // pI, junho (acertado a 36,00, pago, lançamento dI6) volta ao automático: 7001 / 2 = 3500 e sobra
    // 1 cêntimo para a primeira, 35,01.
    nome: "voltar ao valor automático de um mês pago, com o lançamento",
    alvo: "pI",
    operacao: { tipo: "usarAutomatico", mes: "2026-06" },
    esperado: {
      pacote: { "despesasCorrentes/dI6/valor": 3501, "parcelas/pI/overridePorMes/2026-06": null },
    },
  },
  {
    // pH acertada a 30,00 + 35,00 + 35,00 = 100,00: três acertos, um pacote cada, e a soma bate.
    nome: "acertos que somam o total",
    alvo: "pH",
    operacao: {
      tipo: "ajustarVarios",
      acertos: [
        { mes: "2026-07", digitos: "3000" },
        { mes: "2026-08", digitos: "3500" },
        { mes: "2026-09", digitos: "3500" },
      ],
    },
    esperado: {
      pacotes: [
        { "parcelas/pH/overridePorMes/2026-07": 3000 },
        { "parcelas/pH/overridePorMes/2026-08": 3500 },
        { "parcelas/pH/overridePorMes/2026-09": 3500 },
      ],
    },
  },
  {
    // Só julho passa a 40,00: 40,00 + 33,33 + 33,33 = 106,66, mais 6,66 do que o total. A web nunca
    // impede de guardar (a Klarna pode cobrar um total um pouco diferente): grava e avisa.
    nome: "um acerto que faz a soma não bater com o total grava na mesma",
    alvo: "pH",
    operacao: { tipo: "ajustarValor", mes: "2026-07", digitos: "4000" },
    esperado: { pacote: { "parcelas/pH/overridePorMes/2026-07": 4000 } },
  },

  // -------------------------------------------------------------------------------------------
  // Editar a parcela (a folha «Editar parcela»)
  // -------------------------------------------------------------------------------------------
  {
    nome: "editar o total, sem meses pagos",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { digitosTotal: "12000" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, total: 12000 } } },
  },
  {
    // pB tem 3 meses pagos: os lançamentos desses meses NÃO mudam (só o registo da parcela).
    nome: "editar o total, com meses pagos",
    alvo: "pB",
    operacao: { tipo: "editar", muda: { digitosTotal: "66000" } },
    esperado: { pacote: { "parcelas/pB": { ...pB, total: 66000 } } },
  },
  {
    nome: "editar o total para 1 cêntimo",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { digitosTotal: "1" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, total: 1 } } },
  },
  {
    nome: "editar o nº de parcelas, sem meses pagos",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { numParcelas: "5" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, numParcelas: 5 } } },
  },
  {
    // pB passa de 6 para 2 parcelas (maio e junho) e a marca de julho FICA (a web não limpa as
    // marcas dos meses que saem do plano, nem mexe nos lançamentos).
    nome: "editar o nº de parcelas, com meses pagos",
    alvo: "pB",
    operacao: { tipo: "editar", muda: { numParcelas: "2" } },
    esperado: { pacote: { "parcelas/pB": { ...pB, numParcelas: 2 } } },
  },
  {
    nome: "editar o primeiro mês, sem meses pagos",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { primeiroMes: "2026-09" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, primeiroMes: "2026-09" } } },
  },
  {
    // pB começa em junho em vez de maio: as marcas de maio, junho e julho ficam como estavam.
    nome: "editar o primeiro mês, com meses pagos",
    alvo: "pB",
    operacao: { tipo: "editar", muda: { primeiroMes: "2026-06" } },
    esperado: { pacote: { "parcelas/pB": { ...pB, primeiroMes: "2026-06" } } },
  },
  {
    nome: "mudar o cartão, sem meses pagos",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { cartao: "Mastercard B" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, cartao: "Mastercard B" } } },
  },
  {
    nome: "pôr um cartão, com meses pagos",
    alvo: "pB",
    operacao: { tipo: "editar", muda: { cartao: "Visa A" } },
    esperado: { pacote: { "parcelas/pB": { ...pB, cartao: "Visa A" } } },
  },
  {
    // pA em débito direto no Visa A passa para a conta de débito Conta D: o débito direto desliga.
    nome: "mudar para uma conta de débito desliga o débito direto",
    alvo: "pA",
    operacao: { tipo: "editar", muda: { cartao: "Conta D" } },
    esperado: { pacote: { "parcelas/pA": { ...pA, cartao: "Conta D", autoDebit: false } } },
  },
  {
    nome: "tirar o cartão",
    alvo: "pA",
    operacao: { tipo: "editar", muda: { cartao: "" } },
    esperado: { pacote: { "parcelas/pA": { ...pA, cartao: null, autoDebit: false } } },
  },
  {
    nome: "ligar o débito direto",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { debitoDireto: true } },
    esperado: { pacote: { "parcelas/pH": { ...pH, autoDebit: true } } },
  },
  {
    nome: "desligar o débito direto",
    alvo: "pA",
    operacao: { tipo: "editar", muda: { debitoDireto: false } },
    esperado: { pacote: { "parcelas/pA": { ...pA, autoDebit: false } } },
  },
  {
    nome: "escolher o serviço de prestações",
    alvo: "pH",
    cfg: cfgEscritaComKlarna,
    operacao: { tipo: "editar", muda: { intermediador: "Klarna" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, intermediador: "Klarna" } } },
  },
  {
    nome: "mudar o dia do vencimento",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { dia: "31" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, diaVencimento: 31 } } },
  },
  {
    // Sem dia, a chave sai do registo (o RTDB não aceita `undefined`).
    nome: "apagar o dia do vencimento",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { dia: "" } },
    esperado: {
      pacote: {
        "parcelas/pH": {
          categoria: "Casa",
          cartao: "Visa A",
          autoDebit: false,
          descricao: "Frigorífico",
          numParcelas: 3,
          pagoPorMes: {},
          primeiroMes: "2026-07",
          total: 10000,
        },
      },
    },
  },
  {
    nome: "mudar a categoria",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { categoria: "Lazer" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, categoria: "Lazer" } } },
  },
  {
    // A opção vazia da categoria diz «Parcelas»: grava a categoria «Parcelas».
    nome: "categoria vazia cai em Parcelas",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { categoria: "Parcelas" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, categoria: "Parcelas" } } },
  },
  {
    nome: "mudar a descrição",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { descricao: "Frigorífico novo" } },
    esperado: { pacote: { "parcelas/pH": { ...pH, descricao: "Frigorífico novo" } } },
  },
  {
    // pK tinha o nome «Selo» e a nota «Imposto de circulação»: juntam-se no campo único e, ao
    // guardar, a nota sai e fica tudo na descrição. Sem categoria cai em «Parcelas».
    nome: "guardar sem mexer junta a nota antiga à descrição",
    alvo: "pK",
    operacao: { tipo: "editar", muda: {} },
    esperado: {
      pacote: {
        "parcelas/pK": {
          categoria: "Parcelas",
          cartao: null,
          autoDebit: false,
          descricao: "Selo · Imposto de circulação",
          numParcelas: 1,
          pagoPorMes: {},
          primeiroMes: "2026-07",
          total: 1,
        },
      },
    },
  },
  // Recusas
  {
    nome: "recusa um total de zero",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { digitosTotal: "0" } },
    esperado: { recusado: "Valor total inválido." },
  },
  {
    nome: "recusa um dia do vencimento acima de 31",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { dia: "32" } },
    esperado: { recusado: "Dia do vencimento deve ser entre 1 e 31." },
  },
  {
    nome: "recusa 0 parcelas",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { numParcelas: "0" } },
    semMensagemNaWeb: true,
    esperado: { recusado: "Nº de parcelas inválido." },
  },
  {
    nome: "recusa mais de 120 parcelas",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { numParcelas: "121" } },
    semMensagemNaWeb: true,
    esperado: { recusado: "No máximo 120 parcelas." },
  },
  {
    // A web guardaria uma descrição vazia (o HTML só olha para o campo vazio); a nativa recusa.
    nome: "recusa uma descrição só com espaços",
    alvo: "pH",
    operacao: { tipo: "editar", muda: { descricao: "   " } },
    soNativa: "a web gravaria uma descrição vazia",
    esperado: { recusado: "Escreva uma descrição." },
  },

  // -------------------------------------------------------------------------------------------
  // Apagar
  // -------------------------------------------------------------------------------------------
  {
    nome: "apagar uma parcela sem meses pagos",
    alvo: "pH",
    operacao: { tipo: "apagar" },
    esperado: { pacote: { "parcelas/pH": null } },
  },
  {
    // pB tem três lançamentos de pagamento (mB5, mB6 e mB7): ficam como despesas normais, sem o
    // vínculo à parcela (origem, parcelaId e parcelaMes saem).
    nome: "apagar uma parcela com meses pagos: os lançamentos ficam soltos",
    alvo: "pB",
    operacao: { tipo: "apagar" },
    esperado: {
      pacote: {
        "parcelas/pB": null,
        "despesasCorrentes/mB5/origem": null,
        "despesasCorrentes/mB5/parcelaId": null,
        "despesasCorrentes/mB5/parcelaMes": null,
        "despesasCorrentes/mB6/origem": null,
        "despesasCorrentes/mB6/parcelaId": null,
        "despesasCorrentes/mB6/parcelaMes": null,
        "despesasCorrentes/mB7/origem": null,
        "despesasCorrentes/mB7/parcelaId": null,
        "despesasCorrentes/mB7/parcelaMes": null,
      },
    },
  },

  // -------------------------------------------------------------------------------------------
  // Serviços de prestações (intermediadores)
  // -------------------------------------------------------------------------------------------
  {
    // A lista tem «Scalapay»; «Klarna» entra no fim. A lista grava-se inteira, em `cfg`.
    nome: "registar um serviço de prestações",
    alvo: "",
    operacao: { tipo: "adicionarServico", nome: "Klarna" },
    esperado: { pacote: { "cfg/intermediadoresParcelamento": ["Scalapay", "Klarna"] } },
  },
  {
    // O nome entra aparado.
    nome: "o nome do serviço entra sem espaços à volta",
    alvo: "",
    operacao: { tipo: "adicionarServico", nome: "  Klarna  " },
    esperado: { pacote: { "cfg/intermediadoresParcelamento": ["Scalapay", "Klarna"] } },
  },
  {
    nome: "apagar um serviço de prestações",
    alvo: "",
    operacao: { tipo: "removerServico", nome: "Scalapay" },
    esperado: { pacote: { "cfg/intermediadoresParcelamento": [] } },
  },
  {
    nome: "recusa um serviço sem nome",
    alvo: "",
    operacao: { tipo: "adicionarServico", nome: "   " },
    esperado: { recusado: "Escreva um nome primeiro." },
  },
  {
    nome: "recusa um serviço repetido",
    alvo: "",
    operacao: { tipo: "adicionarServico", nome: "Scalapay" },
    esperado: { recusado: "Já existe um item com esse nome." },
  },

  // -------------------------------------------------------------------------------------------
  // O cartão de um pagamento de parcela (editar um lançamento «parc» a partir da lista de despesas)
  // -------------------------------------------------------------------------------------------
  {
    // mB7 (o pagamento de julho do Sofá) não tinha cartão; passa a Visa A. O resto do lançamento
    // mantém-se tal e qual.
    nome: "pôr o cartão num pagamento de parcela",
    alvo: "mB7",
    operacao: { tipo: "cartaoDoPagamento", cartao: "Visa A" },
    soNativa:
      "na web é a caixa «Cartão deste pagamento» da página Despesas; o pacote vem do mesmo serviço",
    esperado: {
      pacote: {
        "despesasCorrentes/mB7": {
          categoria: "Casa",
          contaCartao: "Visa A",
          data: "2026-07-12",
          descricao: "Sofá",
          origem: "parc",
          parcelaId: "pB",
          parcelaMes: "2026-07",
          valor: 10000,
        },
      },
    },
  },
  {
    // dL12 (o pagamento de dezembro da Viagem) tinha o cartão Visa A; fica sem cartão, e a chave sai.
    nome: "tirar o cartão de um pagamento de parcela",
    alvo: "dL12",
    operacao: { tipo: "cartaoDoPagamento", cartao: "" },
    soNativa:
      "na web é a caixa «Cartão deste pagamento» da página Despesas; o pacote vem do mesmo serviço",
    esperado: {
      pacote: {
        "despesasCorrentes/dL12": {
          categoria: "Lazer",
          data: "2026-12-10",
          descricao: "Viagem",
          nota: "1ª de 3",
          origem: "parc",
          parcelaId: "pL",
          parcelaMes: "2026-12",
          valor: 30001,
        },
      },
    },
  },
];

// ---------------------------------------------------------------------------------------------
// O menu de cada parcela (o que se oferece), em julho de 2026
// ---------------------------------------------------------------------------------------------

export interface CasoMenuParcela {
  nome: string;
  alvo: string;
  /** As ações que a web oferece, pela ordem. */
  web: string[];
  /** O que a nativa oferece além da web (o estorno). */
  extraNativa: string[];
}

export const CASOS_MENU_PARCELA: CasoMenuParcela[] = [
  {
    // Nada pago: paga-se o mês, tudo, ajusta-se, edita-se e apaga-se.
    nome: "parcela em aberto sem nada pago",
    alvo: "pH",
    web: ["Editar", "Pagar julho", "Pagar tudo", "Ajustar valores por mês", "Apagar"],
    extraNativa: [],
  },
  {
    // Em débito direto não há «Pagar {mês}»: o mês sai com a fatura.
    nome: "parcela em débito direto",
    alvo: "pA",
    web: ["Editar", "Pagar tudo", "Ajustar valores por mês", "Apagar"],
    extraNativa: [],
  },
  {
    // Liquidada: só editar e apagar.
    nome: "parcela liquidada",
    alvo: "pC",
    web: ["Editar", "Apagar"],
    extraNativa: [],
  },
  {
    // pB tem julho pago com lançamento: estorna-se.
    nome: "parcela com o último mês pago com lançamento",
    alvo: "pB",
    web: ["Editar", "Pagar agosto", "Pagar tudo", "Ajustar valores por mês", "Apagar"],
    extraNativa: ["Estornar julho"],
  },
  {
    // pF: junho está pago com o lançamento mF6, por isso também se estorna.
    nome: "parcela com acertos e o último mês pago com lançamento",
    alvo: "pF",
    web: ["Editar", "Pagar julho", "Pagar tudo", "Ajustar valores por mês", "Apagar"],
    extraNativa: ["Estornar junho"],
  },
];

/** Cada coluna de «faturas»: o que muda no valor automático da fatura de um cartão por causa de uma
 *  operação, nos meses de 2026-06 a 2026-12 (cêntimos à mão; só os meses que mudam). Uma parcela em
 *  débito direto pesa na fatura do mês SEGUINTE ao do plano (o ciclo é o mês anterior à fatura);
 *  um lançamento pago a 15/07 num cartão que fecha a 10 pertence ao ciclo de agosto, logo à fatura
 *  de setembro. */
export interface MudancaDeFatura {
  nome: string;
  /** O caso de `CASOS_PARCELAS_ESCRITA` que se aplica. */
  caso: string;
  cartao: string;
  /** Mês da fatura -> quanto muda (positivo = sobe). */
  muda: Record<string, number>;
}

export const MUDANCAS_DE_FATURA: MudancaDeFatura[] = [
  {
    // Julho e agosto de pA (100,00 cada) deixam de entrar na fatura do Visa A (faturas de agosto e
    // setembro): saem 100,00 de cada. Junho (fatura de julho) mantém-se.
    nome: "quitar uma parcela em débito direto tira os meses em aberto da fatura",
    caso: "quitar uma parcela em débito direto",
    cartao: "Visa A",
    muda: { "2026-08": -10000, "2026-09": -10000 },
  },
  {
    // pA sai do Visa A para a Conta D: os três meses do plano (junho a agosto, 3 x 100,00) deixam a
    // fatura do Visa A (faturas de julho, agosto e setembro).
    nome: "mudar o cartão de uma parcela em débito direto tira-a da fatura antiga",
    caso: "mudar para uma conta de débito desliga o débito direto",
    cartao: "Visa A",
    muda: { "2026-07": -10000, "2026-08": -10000, "2026-09": -10000 },
  },
  {
    // pH paga-se a 15/07 no Visa A: o lançamento de 33,34 entra no ciclo de agosto (o cartão fecha a
    // 10), isto é, na fatura de setembro.
    nome: "pagar um mês de uma parcela fora do débito direto sobe a fatura do ciclo do pagamento",
    caso: "pagar o 1.º mês",
    cartao: "Visa A",
    muda: { "2026-09": 3334 },
  },
  {
    // Desligar o débito direto de pA: os três meses (100,00 cada) saem das faturas de julho, agosto
    // e setembro do Visa A.
    nome: "desligar o débito direto tira a parcela da fatura",
    caso: "desligar o débito direto",
    cartao: "Visa A",
    muda: { "2026-07": -10000, "2026-08": -10000, "2026-09": -10000 },
  },
  {
    // pG no Mastercard B (sem fecho, ciclo = mês civil): janeiro e fevereiro de 2027 (150,00 cada)
    // deixam as faturas de fevereiro e março de 2027.
    nome: "quitar depois da virada de ano tira janeiro e fevereiro da fatura",
    caso: "quitar depois da virada de ano, em débito direto",
    cartao: "Mastercard B",
    muda: { "2027-02": -15000, "2027-03": -15000 },
  },
];

// ---------------------------------------------------------------------------------------------
// Pagar com outro cartão e dividir no cartão (só a nativa; plano dividir-prestacao-no-cartao.md)
// ---------------------------------------------------------------------------------------------

/** A conta de cima com mais duas compras ligadas por uma divisão:
 *  - pM: Monitor, 300,00 em 6 x 50,00 (junho a novembro) no Visa A, sem débito direto; junho e
 *    julho pagos (lançamentos dM6 e dM7). Junho foi dividido no cartão: o dM6 já não tem cartão.
 *  - pN: a fatia de junho, 3 x 17,00 = 51,00 (julho a setembro) no Visa A em débito direto, com
 *    `divisaoDeParcela: "pM"` e `divisaoDeMes: "2026-06"`. Nada pago: julho só sai do cartão no
 *    fim do mês (sem dia de vencimento), por isso ainda se pode desfazer. */
export const parcelasDivisaoEscrita: Parcela[] = [
  ...parcelasEscrita,
  {
    id: "pM",
    descricao: "Monitor",
    total: 30000,
    numParcelas: 6,
    primeiroMes: "2026-06",
    categoria: "Tecnologia",
    cartao: "Visa A",
    autoDebit: false,
    pagoPorMes: { "2026-06": true, "2026-07": true },
  },
  {
    id: "pN",
    descricao: "Monitor parcela junho",
    total: 5100,
    numParcelas: 3,
    primeiroMes: "2026-07",
    categoria: "Tecnologia",
    cartao: "Visa A",
    autoDebit: true,
    pagoPorMes: {},
    divisaoDeParcela: "pM",
    divisaoDeMes: "2026-06",
  },
];

export const despesasDivisaoEscrita: DespesaCorrente[] = [
  ...despesasEscrita,
  espelho("dM6", "pM", "Monitor", "2026-06", "2026-06-05", 5000, "1ª de 6", "Tecnologia"),
  espelho("dM7", "pM", "Monitor", "2026-07", "2026-07-05", 5000, "2ª de 6", "Tecnologia", "Visa A"),
];

export type OperacaoDivisao =
  /** «Pagar {mês}» com o cartão escolhido na folha. */
  | { tipo: "pagarComCartao"; cartao: string }
  /** «Dividir no cartão»: o que se escreve na folha (o resto fica como abre). */
  | { tipo: "dividir"; vezes?: string; digitosCada?: string }
  | { tipo: "desfazerDivisao" }
  | { tipo: "apagar" };

export interface CasoDivisaoEscrita {
  nome: string;
  alvo: string;
  operacao: OperacaoDivisao;
  esperado: Esperado;
  soNativa: string;
}

export const CASOS_DIVISAO_ESCRITA: CasoDivisaoEscrita[] = [
  {
    // pH (Visa A, sem débito direto), julho pago com o Mastercard B: 33,34 no Mastercard B.
    nome: "pagar um mês com outro cartão",
    alvo: "pH",
    operacao: { tipo: "pagarComCartao", cartao: "Mastercard B" },
    soNativa: "a web não escolhe o cartão ao pagar",
    esperado: {
      pacote: {
        "despesasCorrentes/ID_FIXO": {
          categoria: "Casa",
          contaCartao: "Mastercard B",
          data: "2026-07-15",
          descricao: "Frigorífico",
          nota: "1ª de 3",
          origem: "parc",
          parcelaId: "pH",
          parcelaMes: "2026-07",
          valor: 3334,
        },
        "parcelas/pH/pagoPorMes/2026-07": true,
      },
    },
  },
  {
    // pM: o último mês pago e por dividir é julho (dM7, 50,00 no Visa A). Divide-se no Visa A em
    // 3 x 17,00 = 51,00 a partir de agosto (o mês seguinte); o dM7 perde o cartão.
    nome: "dividir um mês pago no cartão",
    alvo: "pM",
    operacao: { tipo: "dividir", digitosCada: "1700" },
    soNativa: "dividir só existe na nativa",
    esperado: {
      pacote: {
        "despesasCorrentes/dM7/contaCartao": null,
        "parcelas/ID_FIXO": {
          autoDebit: true,
          cartao: "Visa A",
          categoria: "Tecnologia",
          descricao: "Monitor parcela julho",
          divisaoDeMes: "2026-07",
          divisaoDeParcela: "pM",
          id: "ID_FIXO",
          numParcelas: 3,
          pagoPorMes: {},
          primeiroMes: "2026-08",
          total: 5100,
        },
      },
    },
  },
  {
    // Uma vez só não é dividir.
    nome: "recusa dividir em 1 vez",
    alvo: "pM",
    operacao: { tipo: "dividir", vezes: "1", digitosCada: "5000" },
    soNativa: "dividir só existe na nativa",
    esperado: { recusado: "Divida em 2 a 120 vezes." },
  },
  {
    // pN sem meses pagos: sai a fatia e o dM6 volta ao cartão da compra (Visa A, sem débito direto).
    nome: "desfazer a divisão",
    alvo: "pN",
    operacao: { tipo: "desfazerDivisao" },
    soNativa: "dividir só existe na nativa",
    esperado: {
      pacote: { "despesasCorrentes/dM6/contaCartao": "Visa A", "parcelas/pN": null },
    },
  },
  {
    // Apagar a fatia pN sem meses pagos é o mesmo que desfazer: o dM6 volta ao Visa A.
    nome: "apagar a fatia sem meses pagos devolve o cartão ao lançamento",
    alvo: "pN",
    operacao: { tipo: "apagar" },
    soNativa: "dividir só existe na nativa",
    esperado: {
      pacote: { "despesasCorrentes/dM6/contaCartao": "Visa A", "parcelas/pN": null },
    },
  },
  {
    // Apagar o Monitor: o dM7 solta-se como sempre; o dM6 (junho, dividido) fica ligado, senão
    // contava outra vez como despesa solta o dinheiro que a fatia já conta.
    nome: "apagar a original deixa ligado o mês dividido",
    alvo: "pM",
    operacao: { tipo: "apagar" },
    soNativa: "a web não passa as parcelas a excluirParcela",
    esperado: {
      pacote: {
        "despesasCorrentes/dM7/origem": null,
        "despesasCorrentes/dM7/parcelaId": null,
        "despesasCorrentes/dM7/parcelaMes": null,
        "parcelas/pM": null,
      },
    },
  },
];
