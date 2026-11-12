// Prova de paridade da CONFIRMAÇÃO da importação (fase P6c): o que a pessoa deixa na revisão (as
// linhas, a conta de todas, que duplicatas apagar) e o que fica gravado. Os mesmos casos correm em
// três níveis:
//  - LÓGICA (`utils/importacao/confirmacaoImportacao.test.ts`): `montarPacoteImportacao` dá o pacote
//    escrito aqui À MÃO, byte a byte (`JSON.stringify`);
//  - WEB (`pages/importar/ImportacaoEscritaParidade.test.tsx`): monta `FluxoImportar` a sério, clica
//    até ao fim e junta por ordem todas as escritas (`update`, `set`, `remove`); o ESTADO FINAL da
//    conta tem de ser o escrito aqui. A web grava em vários passos, a nativa num só pacote: por isso
//    compara-se o estado e não o pacote;
//  - NATIVA (`movel/ecras/EcraImportarEscrita.test.tsx`): `gravarPatch` é chamado UMA vez e com o
//    pacote escrito aqui.
// Os pacotes e os efeitos estão escritos À MÃO, caminho a caminho, em CÊNTIMOS, com a conta nos
// comentários: nunca se obtêm chamando as funções sob teste. O `push` do Firebase é simulado com ids
// `ID_1`, `ID_2`... pela ordem em que são pedidos (lançamentos pela ordem das linhas, depois as
// cargas, depois as transferências).
//
// A conta de partida (`contaDeImportacao`, «hoje» é 15/07/2026; extratos FICTÍCIOS):
//  - receita rX1: Salário Exemplo, 1.500,00, fonte Salário;
//  - despesas: dX1 Mercado Exemplo 25,00; dP1 Prestação Sofá 40,00 (origem `parc`, ligada à parcela
//    pc1); dF6 e dF7, os espelhos da despesa fixa fx1 em junho e em julho;
//  - despesa fixa fx1 (Internet Exemplo, 35,00), paga em junho e em julho;
//  - transferência tX1: 100,00 de Conta D para Visa A;
//  - carga cX1: 20 kWh, 6,00 em Ionity A1.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type {
  Abastecimento,
  ConfigConta,
  DespesaCorrente,
  DespesaFixa,
  ExistenteParaDedup,
  LinhaAnalisada,
  Receita,
  Transferencia,
} from "../types";
import type { ContaImportacao } from "./aplicarPacoteImportacao";

export const HOJE_IMPORTACAO = "2026-07-15";
export const VISA = "Visa A";
export const CONTA_D = "Conta D";
export const LOCAL = "Ionity A1";

/** O `push` simulado: o n-ésimo id pedido. */
export const idN = (n: number) => `ID_${n}`;

export function cfgImportacao(sobre: Partial<ConfigConta> = {}): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    contasCartoes: [VISA, CONTA_D],
    tipoCartao: { [VISA]: "credit", [CONTA_D]: "debit" },
    diaFechamentoFatura: { [VISA]: 20 },
    diaVencimentoFatura: { [VISA]: 25 },
    locaisCarregamento: [LOCAL],
    ...sobre,
  };
}

export const RX1: Receita = {
  id: "rX1",
  descricao: "Salário Exemplo",
  valor: 150000,
  data: "2026-07-01",
  fonte: "Salário",
  conta: CONTA_D,
};
export const DX1: DespesaCorrente = {
  id: "dX1",
  descricao: "Mercado Exemplo",
  valor: 2500,
  data: "2026-07-02",
  categoria: "Alimentação",
  contaCartao: CONTA_D,
};
export const DP1: DespesaCorrente = {
  id: "dP1",
  descricao: "Prestação Sofá",
  valor: 4000,
  data: "2026-07-05",
  categoria: "Casa",
  contaCartao: VISA,
  origem: "parc",
  parcelaId: "pc1",
  parcelaMes: "2026-07",
};
const espelho = (id: string, mes: string): DespesaCorrente => ({
  id,
  descricao: "Internet Exemplo",
  valor: 3500,
  data: `${mes}-06`,
  categoria: "Casa",
  contaCartao: CONTA_D,
  origem: "fixa",
  fixaId: "fx1",
  fixaMes: mes,
});
export const DF6 = espelho("dF6", "2026-06");
export const DF7 = espelho("dF7", "2026-07");
export const FX1: DespesaFixa = {
  id: "fx1",
  descricao: "Internet Exemplo",
  valor: 3500,
  categoria: "Casa",
  contaCartao: CONTA_D,
  inicio: "2026-01",
  diaVencimento: 5,
  pagoPorMes: { "2026-06": true, "2026-07": true },
};
export const TX1: Transferencia = {
  id: "tX1",
  data: "2026-07-10",
  de: CONTA_D,
  para: VISA,
  valor: 10000,
  descricao: "Reforço cartão",
};
export const CX1: Abastecimento = {
  id: "cX1",
  data: "2026-07-03",
  kwh: 20,
  custo: 600,
  precoKwh: 30,
  local: LOCAL,
};

/** A conta de partida de todos os casos (cópias: os testes escrevem nelas). */
export function contaDeImportacao(): ContaImportacao {
  return structuredClone({
    receitas: [RX1],
    despesas: [DX1, DP1, DF6, DF7],
    fixas: [FX1],
    transferencias: [TX1],
    cargas: [CX1],
  });
}

// ---------------------------------------------------------------------------------------------
// As linhas
// ---------------------------------------------------------------------------------------------

type Mudancas = Partial<LinhaAnalisada> & Pick<LinhaAnalisada, "id" | "descricao" | "valor">;

/** Uma linha da revisão como a pessoa a deixa, completa: o que não se diz fica no valor neutro
 *  (data de 14/07, marcada para importar, lançamento simples, sem conta, sem nota). */
export function linhaDe(m: Mudancas): LinhaAnalisada {
  const data = m.data ?? "2026-07-14";
  return {
    data,
    classificacao: {
      tipo: m.valor < 0 ? "despesa" : "receita",
      categoria: null,
      incerto: true,
      confianca: "low",
      motivo: "Caso de teste",
    },
    duplicata: { status: "new", confianca: null, correspondencia: null, score: 0, motivos: [] },
    decisao: "nova",
    acao: "import",
    categoriaEscolhida: "",
    tipoEscolhido: m.valor < 0 ? "despesa" : "receita",
    destino: "lancamento",
    contaEscolhida: "",
    notaEscolhida: "",
    localCarga: "",
    kwhCarga: "",
    contaOrigem: "",
    contaDestino: "",
    fatCartaoEscolhido: "",
    fatMesEscolhido: data.slice(0, 7),
    outraPonta: null,
    ...m,
  };
}

/** Uma linha que se parece com um registo que já existe: aparece na folha de duplicatas. */
export function duplicataDe(existente: ExistenteParaDedup, m: Mudancas): LinhaAnalisada {
  return linhaDe({
    decisao: "duplicata_provavel",
    duplicata: {
      status: "duplicate",
      confianca: "medium",
      correspondencia: existente,
      score: 0.9,
      motivos: ["mesmo valor", "datas próximas"],
    },
    ...m,
  });
}

const EX_DX1: ExistenteParaDedup = {
  id: "dX1",
  data: "2026-07-02",
  valor: -2500,
  descricao: "Mercado Exemplo Alimentação",
  origem: "despesa",
};
const EX_DP1: ExistenteParaDedup = {
  id: "dP1",
  data: "2026-07-05",
  valor: -4000,
  descricao: "Prestação Sofá Casa",
  origem: "despesa",
};
const exFixa = (mes: string): ExistenteParaDedup => ({
  id: "fx1",
  data: `${mes}-05`,
  valor: -3500,
  descricao: "Internet Exemplo Casa",
  origem: "despesaFixa",
  mes,
});
const exTransferencia = (valor: number): ExistenteParaDedup => ({
  id: "tX1",
  data: "2026-07-10",
  valor,
  descricao: "Reforço cartão",
  origem: "transferencia",
});

// ---------------------------------------------------------------------------------------------
// Os casos
// ---------------------------------------------------------------------------------------------

/** O que muda na conta, escrito à mão. Os registos novos levam o id que o `push` simulado dá. */
export interface Efeito {
  novasReceitas?: Receita[];
  novasDespesas?: DespesaCorrente[];
  novasCargas?: Abastecimento[];
  novasTransferencias?: Transferencia[];
  /** Ids que deixam de existir. */
  apagadas?: {
    receitas?: string[];
    despesas?: string[];
    cargas?: string[];
    transferencias?: string[];
  };
  /** A despesa fixa fica com este `pagoPorMes` (inteiro). */
  fixa?: Record<string, boolean>;
}

export interface CasoEscrita {
  nome: string;
  /** Configuração da conta; omitido, a de `cfgImportacao()`. */
  cfg?: Partial<ConfigConta>;
  /** As linhas como a pessoa as deixa na revisão. */
  linhas: LinhaAnalisada[];
  /** Passo: «Conta de todas…» (Seletor do topo). */
  contaEmMassa?: string;
  /** Passo: nas duplicatas que a folha mostra (as que entram e se parecem com algo), as que se
   *  mandam apagar, pela posição na folha (0 é a primeira). */
  apagarNaFolha?: number[];
  /** A folha de duplicatas aparece antes da confirmação. */
  comFolhaDuplicatas?: boolean;
  /** Quantos lançamentos entram («N lançamentos importados»). */
  total: number;
  /** Quantas linhas ficam de fora. */
  deFora: number;
  /** O pacote único da nativa (caminhos relativos a `users/{uid}/fin_v5`), na ordem das chaves. */
  pacote: Record<string, unknown>;
  /** O estado da conta no fim, em relação à de partida. */
  efeito: Efeito;
  /** Só o `it.fails` da web: o defeito da web que a nativa corrige. */
  defeitoNaWeb?: string;
}

const D = "2026-07-14";

export const CASOS_ESCRITA: CasoEscrita[] = [
  {
    // Café 3,50 + mercearia 12,80 (saídas) e prémio 50,00 (entrada), todos na Visa A.
    nome: "despesas e receitas com «Conta de todas»",
    linhas: [
      linhaDe({ id: 0, descricao: "Café Exemplo", valor: -350, categoriaEscolhida: "Alimentação" }),
      linhaDe({
        id: 1,
        descricao: "Mercearia Exemplo",
        valor: -1280,
        categoriaEscolhida: "Alimentação",
      }),
      linhaDe({
        id: 2,
        descricao: "Prémio Exemplo",
        valor: 5000,
        data: "2026-07-13",
        categoriaEscolhida: "Salário",
      }),
    ],
    contaEmMassa: VISA,
    total: 3,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "Café Exemplo",
        valor: 350,
        data: D,
        categoria: "Alimentação",
        contaCartao: VISA,
      },
      [`despesasCorrentes/${idN(2)}`]: {
        descricao: "Mercearia Exemplo",
        valor: 1280,
        data: D,
        categoria: "Alimentação",
        contaCartao: VISA,
      },
      [`receitas/${idN(3)}`]: {
        descricao: "Prémio Exemplo",
        valor: 5000,
        data: "2026-07-13",
        fonte: "Salário",
        conta: VISA,
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "Café Exemplo",
          valor: 350,
          data: D,
          categoria: "Alimentação",
          contaCartao: VISA,
        },
        {
          id: idN(2),
          descricao: "Mercearia Exemplo",
          valor: 1280,
          data: D,
          categoria: "Alimentação",
          contaCartao: VISA,
        },
      ],
      novasReceitas: [
        {
          id: idN(3),
          descricao: "Prémio Exemplo",
          valor: 5000,
          data: "2026-07-13",
          fonte: "Salário",
          conta: VISA,
        },
      ],
    },
  },
  {
    // Sem categoria nem fonte escolhidas: a despesa vira «Outros» e a receita também.
    nome: "categoria vazia vira «Outros»",
    linhas: [
      linhaDe({ id: 0, descricao: "Compra sem nome", valor: -990, contaEscolhida: CONTA_D }),
      linhaDe({ id: 1, descricao: "Entrada solta", valor: 1500, contaEscolhida: CONTA_D }),
    ],
    total: 2,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "Compra sem nome",
        valor: 990,
        data: D,
        categoria: "Outros",
        contaCartao: CONTA_D,
      },
      [`receitas/${idN(2)}`]: {
        descricao: "Entrada solta",
        valor: 1500,
        data: D,
        fonte: "Outros",
        conta: CONTA_D,
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "Compra sem nome",
          valor: 990,
          data: D,
          categoria: "Outros",
          contaCartao: CONTA_D,
        },
      ],
      novasReceitas: [
        {
          id: idN(2),
          descricao: "Entrada solta",
          valor: 1500,
          data: D,
          fonte: "Outros",
          conta: CONTA_D,
        },
      ],
    },
  },
  {
    nome: "nota numa despesa e numa receita",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "Farmácia Exemplo",
        valor: -2000,
        categoriaEscolhida: "Saúde",
        contaEscolhida: CONTA_D,
        notaEscolhida: "Receita médica",
      }),
      linhaDe({
        id: 1,
        descricao: "Reembolso Exemplo",
        valor: 1000,
        categoriaEscolhida: "Extra",
        contaEscolhida: CONTA_D,
        notaEscolhida: "Ref. julho",
      }),
    ],
    total: 2,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "Farmácia Exemplo",
        valor: 2000,
        data: D,
        categoria: "Saúde",
        contaCartao: CONTA_D,
        nota: "Receita médica",
      },
      [`receitas/${idN(2)}`]: {
        descricao: "Reembolso Exemplo",
        valor: 1000,
        data: D,
        fonte: "Extra",
        conta: CONTA_D,
        nota: "Ref. julho",
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "Farmácia Exemplo",
          valor: 2000,
          data: D,
          categoria: "Saúde",
          contaCartao: CONTA_D,
          nota: "Receita médica",
        },
      ],
      novasReceitas: [
        {
          id: idN(2),
          descricao: "Reembolso Exemplo",
          valor: 1000,
          data: D,
          fonte: "Extra",
          conta: CONTA_D,
          nota: "Ref. julho",
        },
      ],
    },
  },
  {
    // 18,00 por 36,5 kWh: o preço é 1800 / 36,5 = 49,3 e arredonda para 49 cêntimos o kWh.
    nome: "carga com kWh",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "IONITY A1 CARREGAMENTO",
        valor: -1800,
        destino: "carga",
        localCarga: LOCAL,
        kwhCarga: "36,5",
      }),
    ],
    total: 1,
    deFora: 0,
    pacote: {
      [`veiculo/cargas/${idN(1)}`]: { data: D, kwh: 36.5, custo: 1800, precoKwh: 49, local: LOCAL },
    },
    efeito: {
      novasCargas: [{ id: idN(1), data: D, kwh: 36.5, custo: 1800, precoKwh: 49, local: LOCAL }],
    },
  },
  {
    // Sem kWh a carga entra incompleta (0 e 0) e completa-se depois no Veículo.
    nome: "carga sem kWh",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "IONITY A1 CARREGAMENTO",
        valor: -2400,
        destino: "carga",
        localCarga: LOCAL,
      }),
    ],
    total: 1,
    deFora: 0,
    pacote: {
      [`veiculo/cargas/${idN(1)}`]: { data: D, kwh: 0, custo: 2400, precoKwh: 0, local: LOCAL },
    },
    efeito: {
      novasCargas: [{ id: idN(1), data: D, kwh: 0, custo: 2400, precoKwh: 0, local: LOCAL }],
    },
  },
  {
    // 100,00 que saem da Conta D para a Visa A: o valor vai positivo.
    nome: "transferência de cartão",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "Transferência Exemplo",
        valor: -10000,
        destino: "transferencia_cartao",
        contaOrigem: CONTA_D,
        contaDestino: VISA,
      }),
    ],
    total: 1,
    deFora: 0,
    pacote: {
      [`transferencias/${idN(1)}`]: {
        data: D,
        de: CONTA_D,
        para: VISA,
        valor: 10000,
        descricao: "Transferência Exemplo",
      },
    },
    efeito: {
      novasTransferencias: [
        {
          id: idN(1),
          data: D,
          de: CONTA_D,
          para: VISA,
          valor: 10000,
          descricao: "Transferência Exemplo",
        },
      ],
    },
  },
  {
    // Entra a despesa nova de 25,00 e apaga-se a de 25,00 que já existia (dX1).
    nome: "apagar uma despesa",
    linhas: [
      duplicataDe(EX_DX1, {
        id: 0,
        descricao: "MERCADO EXEMPLO",
        valor: -2500,
        data: "2026-07-02",
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
    ],
    apagarNaFolha: [0],
    comFolhaDuplicatas: true,
    total: 1,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "MERCADO EXEMPLO",
        valor: 2500,
        data: "2026-07-02",
        categoria: "Alimentação",
        contaCartao: CONTA_D,
      },
      "despesasCorrentes/dX1": null,
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "MERCADO EXEMPLO",
          valor: 2500,
          data: "2026-07-02",
          categoria: "Alimentação",
          contaCartao: CONTA_D,
        },
      ],
      apagadas: { despesas: ["dX1"] },
    },
  },
  {
    // A mesma transferência tX1 (100,00) bate nas duas linhas, uma a sair e outra a entrar: apaga-se
    // uma vez só.
    nome: "apagar uma transferência apanhada pelos dois lados",
    linhas: [
      duplicataDe(exTransferencia(-10000), {
        id: 0,
        descricao: "Reforço saída",
        valor: -10000,
        data: "2026-07-10",
        destino: "transferencia_cartao",
        contaOrigem: CONTA_D,
        contaDestino: VISA,
      }),
      duplicataDe(exTransferencia(10000), {
        id: 1,
        descricao: "Reforço entrada",
        valor: 10000,
        data: "2026-07-11",
        destino: "transferencia_cartao",
        contaOrigem: CONTA_D,
        contaDestino: VISA,
      }),
    ],
    apagarNaFolha: [0, 1],
    comFolhaDuplicatas: true,
    total: 2,
    deFora: 0,
    pacote: {
      [`transferencias/${idN(1)}`]: {
        data: "2026-07-10",
        de: CONTA_D,
        para: VISA,
        valor: 10000,
        descricao: "Reforço saída",
      },
      [`transferencias/${idN(2)}`]: {
        data: "2026-07-11",
        de: CONTA_D,
        para: VISA,
        valor: 10000,
        descricao: "Reforço entrada",
      },
      "transferencias/tX1": null,
    },
    efeito: {
      novasTransferencias: [
        {
          id: idN(1),
          data: "2026-07-10",
          de: CONTA_D,
          para: VISA,
          valor: 10000,
          descricao: "Reforço saída",
        },
        {
          id: idN(2),
          data: "2026-07-11",
          de: CONTA_D,
          para: VISA,
          valor: 10000,
          descricao: "Reforço entrada",
        },
      ],
      apagadas: { transferencias: ["tX1"] },
    },
  },
  {
    // A fixa fx1 estava paga em junho e em julho; a linha bate em julho: julho volta a por pagar e o
    // espelho de julho (dF7) sai. Junho fica como estava.
    nome: "fixa num mês",
    linhas: [
      duplicataDe(exFixa("2026-07"), {
        id: 0,
        descricao: "INTERNET EXEMPLO",
        valor: -3500,
        data: "2026-07-06",
        categoriaEscolhida: "Casa",
        contaEscolhida: CONTA_D,
      }),
    ],
    apagarNaFolha: [0],
    comFolhaDuplicatas: true,
    total: 1,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "INTERNET EXEMPLO",
        valor: 3500,
        data: "2026-07-06",
        categoria: "Casa",
        contaCartao: CONTA_D,
      },
      "despesasFixas/fx1/pagoPorMes/2026-07": false,
      "despesasCorrentes/dF7": null,
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "INTERNET EXEMPLO",
          valor: 3500,
          data: "2026-07-06",
          categoria: "Casa",
          contaCartao: CONTA_D,
        },
      ],
      apagadas: { despesas: ["dF7"] },
      fixa: { "2026-06": true, "2026-07": false },
    },
  },
  {
    // A mesma fixa apanhada em junho e em julho: as duas ficam por pagar e os dois espelhos saem.
    // A web reescreve o nó inteiro duas vezes a partir da mesma cópia e o junho volta a ficar pago.
    nome: "fixa em dois meses",
    linhas: [
      duplicataDe(exFixa("2026-06"), {
        id: 0,
        descricao: "INTERNET EXEMPLO",
        valor: -3500,
        data: "2026-06-06",
        categoriaEscolhida: "Casa",
        contaEscolhida: CONTA_D,
      }),
      duplicataDe(exFixa("2026-07"), {
        id: 1,
        descricao: "INTERNET EXEMPLO",
        valor: -3500,
        data: "2026-07-06",
        categoriaEscolhida: "Casa",
        contaEscolhida: CONTA_D,
      }),
    ],
    apagarNaFolha: [0, 1],
    comFolhaDuplicatas: true,
    total: 2,
    deFora: 0,
    defeitoNaWeb:
      "a web reescreve despesasFixas/fx1 inteira duas vezes a partir da mesma cópia: o segundo mês volta a pôr o primeiro como pago",
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "INTERNET EXEMPLO",
        valor: 3500,
        data: "2026-06-06",
        categoria: "Casa",
        contaCartao: CONTA_D,
      },
      [`despesasCorrentes/${idN(2)}`]: {
        descricao: "INTERNET EXEMPLO",
        valor: 3500,
        data: "2026-07-06",
        categoria: "Casa",
        contaCartao: CONTA_D,
      },
      "despesasFixas/fx1/pagoPorMes/2026-06": false,
      "despesasCorrentes/dF6": null,
      "despesasFixas/fx1/pagoPorMes/2026-07": false,
      "despesasCorrentes/dF7": null,
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "INTERNET EXEMPLO",
          valor: 3500,
          data: "2026-06-06",
          categoria: "Casa",
          contaCartao: CONTA_D,
        },
        {
          id: idN(2),
          descricao: "INTERNET EXEMPLO",
          valor: 3500,
          data: "2026-07-06",
          categoria: "Casa",
          contaCartao: CONTA_D,
        },
      ],
      apagadas: { despesas: ["dF6", "dF7"] },
      fixa: { "2026-06": false, "2026-07": false },
    },
  },
  {
    // A duplicata de fora (não marcada) não entra e nada se apaga; a outra duplicata entra mantendo
    // os dois registos («Importar mesmo assim»).
    nome: "duplicata não marcada e duplicata mantida",
    linhas: [
      duplicataDe(EX_DX1, {
        id: 0,
        descricao: "MERCADO EXEMPLO",
        valor: -2500,
        data: "2026-07-02",
        acao: "skip",
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
      duplicataDe(EX_DP1, {
        id: 1,
        descricao: "PRESTACAO SOFA",
        valor: -4000,
        data: "2026-07-05",
        categoriaEscolhida: "Casa",
        contaEscolhida: VISA,
      }),
    ],
    apagarNaFolha: [],
    comFolhaDuplicatas: true,
    total: 1,
    deFora: 1,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "PRESTACAO SOFA",
        valor: 4000,
        data: "2026-07-05",
        categoria: "Casa",
        contaCartao: VISA,
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "PRESTACAO SOFA",
          valor: 4000,
          data: "2026-07-05",
          categoria: "Casa",
          contaCartao: VISA,
        },
      ],
    },
  },
  {
    nome: "linha de fora",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "Pão Exemplo",
        valor: -150,
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
      linhaDe({
        id: 1,
        descricao: "Linha de fora",
        valor: -9900,
        acao: "skip",
        categoriaEscolhida: "Lazer",
        contaEscolhida: CONTA_D,
      }),
    ],
    total: 1,
    deFora: 1,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "Pão Exemplo",
        valor: 150,
        data: D,
        categoria: "Alimentação",
        contaCartao: CONTA_D,
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "Pão Exemplo",
          valor: 150,
          data: D,
          categoria: "Alimentação",
          contaCartao: CONTA_D,
        },
      ],
    },
  },
  {
    // Texto que nunca pode virar fórmula nem perder caracteres: guarda-se tal e qual.
    nome: "=HYPERLINK, emoji e descrição de 200 caracteres",
    linhas: [
      linhaDe({
        id: 0,
        descricao: '=HYPERLINK("http://exemplo.invalido","clique")',
        valor: -500,
        categoriaEscolhida: "Outros",
        contaEscolhida: CONTA_D,
      }),
      linhaDe({
        id: 1,
        descricao: "Jantar 🍣 Exemplo",
        valor: -2200,
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
      linhaDe({
        id: 2,
        descricao: "X".repeat(200),
        valor: -100,
        categoriaEscolhida: "Outros",
        contaEscolhida: CONTA_D,
      }),
    ],
    total: 3,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: '=HYPERLINK("http://exemplo.invalido","clique")',
        valor: 500,
        data: D,
        categoria: "Outros",
        contaCartao: CONTA_D,
      },
      [`despesasCorrentes/${idN(2)}`]: {
        descricao: "Jantar 🍣 Exemplo",
        valor: 2200,
        data: D,
        categoria: "Alimentação",
        contaCartao: CONTA_D,
      },
      [`despesasCorrentes/${idN(3)}`]: {
        descricao: "X".repeat(200),
        valor: 100,
        data: D,
        categoria: "Outros",
        contaCartao: CONTA_D,
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: '=HYPERLINK("http://exemplo.invalido","clique")',
          valor: 500,
          data: D,
          categoria: "Outros",
          contaCartao: CONTA_D,
        },
        {
          id: idN(2),
          descricao: "Jantar 🍣 Exemplo",
          valor: 2200,
          data: D,
          categoria: "Alimentação",
          contaCartao: CONTA_D,
        },
        {
          id: idN(3),
          descricao: "X".repeat(200),
          valor: 100,
          data: D,
          categoria: "Outros",
          contaCartao: CONTA_D,
        },
      ],
    },
  },
  {
    // Sem contas configuradas ninguém tem de escolher uma: os registos saem sem a chave da conta.
    nome: "conta sem contas configuradas",
    cfg: { contasCartoes: [], tipoCartao: {} },
    linhas: [
      linhaDe({
        id: 0,
        descricao: "Sem conta Exemplo",
        valor: -700,
        categoriaEscolhida: "Alimentação",
      }),
      linhaDe({ id: 1, descricao: "Entrada sem conta", valor: 900, categoriaEscolhida: "Extra" }),
    ],
    total: 2,
    deFora: 0,
    pacote: {
      [`despesasCorrentes/${idN(1)}`]: {
        descricao: "Sem conta Exemplo",
        valor: 700,
        data: D,
        categoria: "Alimentação",
      },
      [`receitas/${idN(2)}`]: {
        descricao: "Entrada sem conta",
        valor: 900,
        data: D,
        fonte: "Extra",
      },
    },
    efeito: {
      novasDespesas: [
        {
          id: idN(1),
          descricao: "Sem conta Exemplo",
          valor: 700,
          data: D,
          categoria: "Alimentação",
        },
      ],
      novasReceitas: [
        { id: idN(2), descricao: "Entrada sem conta", valor: 900, data: D, fonte: "Extra" },
      ],
    },
  },
  {
    // A transferência e a carga vêm ANTES na lista, mas os ids saem na ordem da web: primeiro os
    // lançamentos (pela ordem das linhas: a receita ID_1, a despesa ID_2), depois a carga (ID_3) e
    // por fim a transferência (ID_4). Trocar esta ordem troca os ids e este caso falha.
    nome: "lançamentos, carga e transferência juntos (ordem dos ids)",
    linhas: [
      linhaDe({
        id: 0,
        descricao: "Transferência Exemplo",
        valor: -10000,
        destino: "transferencia_cartao",
        contaOrigem: CONTA_D,
        contaDestino: VISA,
      }),
      linhaDe({
        id: 1,
        descricao: "IONITY A1 CARREGAMENTO",
        valor: -1800,
        destino: "carga",
        localCarga: LOCAL,
        kwhCarga: "36,5",
      }),
      linhaDe({
        id: 2,
        descricao: "Prémio Exemplo",
        valor: 5000,
        data: "2026-07-13",
        categoriaEscolhida: "Salário",
        contaEscolhida: CONTA_D,
      }),
      linhaDe({
        id: 3,
        descricao: "Café Exemplo",
        valor: -350,
        categoriaEscolhida: "Alimentação",
        contaEscolhida: CONTA_D,
      }),
    ],
    total: 4,
    deFora: 0,
    pacote: {
      [`receitas/${idN(1)}`]: {
        descricao: "Prémio Exemplo",
        valor: 5000,
        data: "2026-07-13",
        fonte: "Salário",
        conta: CONTA_D,
      },
      [`despesasCorrentes/${idN(2)}`]: {
        descricao: "Café Exemplo",
        valor: 350,
        data: D,
        categoria: "Alimentação",
        contaCartao: CONTA_D,
      },
      [`veiculo/cargas/${idN(3)}`]: { data: D, kwh: 36.5, custo: 1800, precoKwh: 49, local: LOCAL },
      [`transferencias/${idN(4)}`]: {
        data: D,
        de: CONTA_D,
        para: VISA,
        valor: 10000,
        descricao: "Transferência Exemplo",
      },
    },
    efeito: {
      novasReceitas: [
        {
          id: idN(1),
          descricao: "Prémio Exemplo",
          valor: 5000,
          data: "2026-07-13",
          fonte: "Salário",
          conta: CONTA_D,
        },
      ],
      novasDespesas: [
        {
          id: idN(2),
          descricao: "Café Exemplo",
          valor: 350,
          data: D,
          categoria: "Alimentação",
          contaCartao: CONTA_D,
        },
      ],
      novasCargas: [{ id: idN(3), data: D, kwh: 36.5, custo: 1800, precoKwh: 49, local: LOCAL }],
      novasTransferencias: [
        {
          id: idN(4),
          data: D,
          de: CONTA_D,
          para: VISA,
          valor: 10000,
          descricao: "Transferência Exemplo",
        },
      ],
    },
  },
];

// ---------------------------------------------------------------------------------------------
// Só na nativa
// ---------------------------------------------------------------------------------------------

/** Um pagamento de fatura marcado para importar: ainda não se importa na app (P6d). */
export const LINHA_PAGAMENTO_FATURA = linhaDe({
  id: 0,
  descricao: "PAGAMENTO CARTAO EXEMPLO",
  valor: -20000,
  destino: "pagamento_fatura",
  contaOrigem: CONTA_D,
  fatCartaoEscolhido: VISA,
  fatMesEscolhido: "2026-07",
});

/** O existente dP1 nasceu de uma parcela (`origem: parc`): apagá-lo pede uma confirmação explícita
 *  dentro da folha. Entra a despesa nova de 40,00 e, só com a confirmação, sai a de 40,00 antiga. */
export const CASO_EXISTENTE_LIGADO = {
  linhas: [
    duplicataDe(EX_DP1, {
      id: 0,
      descricao: "PRESTACAO SOFA",
      valor: -4000,
      data: "2026-07-05",
      categoriaEscolhida: "Casa",
      contaEscolhida: VISA,
    }),
  ],
  pacoteSemApagar: {
    [`despesasCorrentes/${idN(1)}`]: {
      descricao: "PRESTACAO SOFA",
      valor: 4000,
      data: "2026-07-05",
      categoria: "Casa",
      contaCartao: VISA,
    },
  },
  pacoteComApagar: {
    [`despesasCorrentes/${idN(1)}`]: {
      descricao: "PRESTACAO SOFA",
      valor: 4000,
      data: "2026-07-05",
      categoria: "Casa",
      contaCartao: VISA,
    },
    "despesasCorrentes/dP1": null,
  },
} as const;

/** 2000 linhas com descrições de 200 caracteres (o teto de `LIMITES_IMPORTACAO.linhas`). */
export function linhasEnormes(n = 2000): LinhaAnalisada[] {
  return Array.from({ length: n }, (_, i) =>
    linhaDe({
      id: i,
      descricao: `${i}`.padStart(4, "0").padEnd(200, "Z"),
      valor: -(100 + i),
      categoriaEscolhida: "Alimentação",
      contaEscolhida: CONTA_D,
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// O estado final esperado
// ---------------------------------------------------------------------------------------------

/** A conta de partida com o efeito aplicado, listas ordenadas por id. Só filtra e junta: o que
 *  muda está escrito em cada caso. */
export function estadoEsperado(efeito: Efeito): ContaImportacao {
  const base = contaDeImportacao();
  const fora = (ids: string[] | undefined) => (x: { id: string }) => !(ids ?? []).includes(x.id);
  const porId = <T extends { id: string }>(l: T[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1));
  return {
    receitas: porId([
      ...base.receitas.filter(fora(efeito.apagadas?.receitas)),
      ...(efeito.novasReceitas ?? []),
    ]),
    despesas: porId([
      ...base.despesas.filter(fora(efeito.apagadas?.despesas)),
      ...(efeito.novasDespesas ?? []),
    ]),
    cargas: porId([
      ...base.cargas.filter(fora(efeito.apagadas?.cargas)),
      ...(efeito.novasCargas ?? []),
    ]),
    transferencias: porId([
      ...base.transferencias.filter(fora(efeito.apagadas?.transferencias)),
      ...(efeito.novasTransferencias ?? []),
    ]),
    fixas: base.fixas.map((f) => (efeito.fixa ? { ...f, pagoPorMes: efeito.fixa } : f)),
  };
}
