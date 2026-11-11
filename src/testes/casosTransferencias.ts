// Prova de paridade das TRANSFERÊNCIAS entre contas e do MOVER UMA CARGA para as despesas (fase
// P5e): o que uma pessoa faz (criar, editar e apagar uma transferência; mover um carregamento) e o
// pacote que chega ao ponto de escrita. Os mesmos casos correm em três sítios e têm de dar o MESMO
// pacote, byte a byte (`canonico`, chaves por ordem):
//  - na web de verdade (`pages/TransferenciasParidade.test.tsx`: monta `Cartoes` e `Transacoes`,
//    serviços a sério e só o ponto de escrita simulado);
//  - na app nativa (`movel/ecras/EcraCartoesTransferencias.test.tsx`, jest, também com os serviços a
//    sério);
//  - nos serviços (`services/transferenciasEscrita.test.ts`), que aplica o pacote à conta e confere
//    o ESTADO FINAL: os saldos das contas e a fatura do cartão.
//
// A conta é a de `casosCartoes.ts` («hoje» é 15/07/2026) com os ajustes de cada caso. Cada pacote
// esperado está escrito À MÃO, caminho a caminho, em CÊNTIMOS: nunca se obtém chamando as funções
// sob teste. O `push` do Firebase é simulado com ids que se contam desde 1 (`ID_1`...).
//
// O que se lê na conta (regras de `utils/cartoes-e-parcelas/contas.ts` e `fatura.ts`):
//  - o saldo de hoje de uma conta soma os movimentos de TODAS as datas: sai o que ela transfere
//    (`de`) e entra o que recebe (`para`). Saldo de D antes de qualquer caso: 462999 (ver
//    `casosCartoes.ts`); E: 0;
//  - uma transferência a PARTIR de um cartão de crédito é gasto dele e conta na fatura do ciclo da
//    data; uma transferência PARA um cartão de crédito não mexe na fatura (pagar a fatura é outra
//    operação). O cartão A fecha dia 10: uma data a 14/07 pertence ao ciclo de agosto, cuja fatura
//    é a de setembro (15500 antes de qualquer caso).
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o (`soNativa`, `semMensagemNaWeb` e `via`).

import type { Abastecimento, Transferencia } from "../types";
import { contaDoCaso, type ContaFaturas } from "./casosFaturas";

export const HOJE_TRANSFERENCIAS = "2026-07-15";

const VISA_A = "Visa A";
const MASTER_B = "Mastercard B";
const CONTA_D = "Conta D";
const CONTA_E = "Conta E";

// ---------------------------------------------------------------------------------------------
// A conta
// ---------------------------------------------------------------------------------------------

/** O que muda na conta de `casosCartoes` para um caso. */
export interface AjusteTransferencias {
  /** Transferências a mais (a conta já tem `tD1`: 150,00 de D para B, a 10/07). */
  transferencias?: Transferencia[];
  /** Carregamentos a mais. */
  cargas?: Abastecimento[];
}

/** A transferência antiga com descrição E nota: 25,00 de E para D, a 12/07. */
export const TD2: Transferencia = {
  id: "tD2",
  data: "2026-07-12",
  de: CONTA_E,
  para: CONTA_D,
  valor: 2500,
  descricao: "Renda",
  nota: "Julho",
};

const AJUSTE_COM_TD2: AjusteTransferencias = { transferencias: [TD2] };

/** A conta de um caso: a de `casosCartoes` mais o ajuste. Devolve cópias (os testes escrevem nelas). */
export function contaDoCasoTransferencias(ajuste: AjusteTransferencias = {}): ContaFaturas {
  const conta = contaDoCaso();
  conta.transferencias.push(...structuredClone(ajuste.transferencias ?? []));
  conta.veiculo.cargas.push(...structuredClone(ajuste.cargas ?? []));
  return conta;
}

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

/** O que a pessoa mexe na folha. Omitido deixa o que a folha traz (nada, ao criar). */
export interface PassosDaFolha {
  /** Em dígitos («5000» é 50,00). */
  digitos?: string;
  /** «hoje» é 15/07/2026 e «ontem» 14/07/2026 (os atalhos do seletor de data). */
  data?: "hoje" | "ontem";
  /** O nome da conta. */
  de?: string;
  para?: string;
  /** O texto do campo; vazio apaga o que lá estava. */
  descricao?: string;
}

export type OperacaoTransferencia =
  | ({ tipo: "criar" } & PassosDaFolha)
  | ({
      tipo: "editar";
      id: string;
      /** O que o campo da descrição mostra ao abrir. */
      descricaoAoAbrir?: string;
    } & PassosDaFolha)
  | {
      tipo: "apagar";
      id: string;
      /** «lista»: o menu da linha; «folha»: o botão da folha de edição. */
      por: "lista" | "folha";
    };

/** O que a conta tem de mostrar DEPOIS de aplicado o pacote (cêntimos à mão). */
export interface EstadoDepoisTransferencia {
  /** O saldo de hoje de cada conta de débito. */
  saldos?: Record<string, number>;
  /** A fatura de um cartão de crédito num mês. */
  faturas?: { cartao: string; mes: string; devido: number }[];
}

export type EsperadoTransferencia =
  | { pacote: Record<string, unknown> }
  /** Nada se grava e a pessoa vê esta frase. */
  | { recusado: string };

export interface CasoTransferencia {
  nome: string;
  ajuste?: AjusteTransferencias;
  operacao: OperacaoTransferencia;
  esperado: EsperadoTransferencia;
  depois?: EstadoDepoisTransferencia;
  /** Só a nativa corre o caso (a web não tem a prova). */
  soNativa?: string;
  /** A web não mostra a frase (o HTML trava antes): confere-se só que nada se grava. */
  semMensagemNaWeb?: true;
}

const SALDO_D = 462999;

export const CASOS_TRANSFERENCIAS: CasoTransferencia[] = [
  // -------------------------------------------------------------------------------------------
  // Criar
  // -------------------------------------------------------------------------------------------
  {
    // 50,00 de D para o cartão A, hoje. A descrição vazia não leva chave. O saldo de D desce 5000;
    // a fatura de A não mexe (entra dinheiro no cartão, não é gasto dele).
    nome: "criar: débito para crédito, sem descrição",
    operacao: { tipo: "criar", digitos: "5000", de: CONTA_D, para: VISA_A },
    esperado: {
      pacote: {
        "transferencias/ID_1": { data: "2026-07-15", de: CONTA_D, para: VISA_A, valor: 5000 },
      },
    },
    // D: 462999 - 5000 = 457999.
    depois: {
      saldos: { [CONTA_D]: 457999 },
      faturas: [{ cartao: VISA_A, mes: "2026-07", devido: 52500 }],
    },
  },
  {
    // 12,34 de D para E com descrição. D: 462999 - 1234 = 461765; E: 0 + 1234.
    nome: "criar: débito para débito, com descrição",
    operacao: { tipo: "criar", digitos: "1234", de: CONTA_D, para: CONTA_E, descricao: "Poupança" },
    esperado: {
      pacote: {
        "transferencias/ID_1": {
          data: "2026-07-15",
          de: CONTA_D,
          descricao: "Poupança",
          para: CONTA_E,
          valor: 1234,
        },
      },
    },
    depois: { saldos: { [CONTA_D]: 461765, [CONTA_E]: 1234 } },
  },
  {
    // 20,00 do cartão A para D, ontem (14/07, depois do fecho de dia 10: ciclo de agosto, fatura de
    // setembro). Gasto do cartão: setembro 15500 + 2000 = 17500; julho (ciclo de junho) não mexe.
    // D: 462999 + 2000 = 464999.
    nome: "criar: crédito para débito, ontem (entra na fatura do ciclo)",
    operacao: { tipo: "criar", digitos: "2000", data: "ontem", de: VISA_A, para: CONTA_D },
    esperado: {
      pacote: {
        "transferencias/ID_1": { data: "2026-07-14", de: VISA_A, para: CONTA_D, valor: 2000 },
      },
    },
    depois: {
      saldos: { [CONTA_D]: 464999 },
      faturas: [
        { cartao: VISA_A, mes: "2026-09", devido: 17500 },
        { cartao: VISA_A, mes: "2026-07", devido: 52500 },
      ],
    },
  },
  {
    // O mínimo: 1 cêntimo de D para E. D: 462999 - 1 = 462998; E: 1.
    nome: "criar: 1 cêntimo",
    operacao: { tipo: "criar", digitos: "1", de: CONTA_D, para: CONTA_E },
    esperado: {
      pacote: {
        "transferencias/ID_1": { data: "2026-07-15", de: CONTA_D, para: CONTA_E, valor: 1 },
      },
    },
    depois: { saldos: { [CONTA_D]: 462998, [CONTA_E]: 1 } },
  },
  {
    // 100,00 de D para E, ontem. D: 462999 - 10000 = 452999; E: 10000.
    nome: "criar: data passada (ontem)",
    operacao: { tipo: "criar", digitos: "10000", data: "ontem", de: CONTA_D, para: CONTA_E },
    esperado: {
      pacote: {
        "transferencias/ID_1": { data: "2026-07-14", de: CONTA_D, para: CONTA_E, valor: 10000 },
      },
    },
    depois: { saldos: { [CONTA_D]: 452999, [CONTA_E]: 10000 } },
  },
  {
    // Os espaços das pontas saem (a web também apara).
    nome: "criar: a descrição sai aparada",
    operacao: {
      tipo: "criar",
      digitos: "2500",
      de: CONTA_D,
      para: CONTA_E,
      descricao: "  Renda  ",
    },
    esperado: {
      pacote: {
        "transferencias/ID_1": {
          data: "2026-07-15",
          de: CONTA_D,
          descricao: "Renda",
          para: CONTA_E,
          valor: 2500,
        },
      },
    },
    depois: { saldos: { [CONTA_D]: 460499, [CONTA_E]: 2500 } },
  },
  {
    // Só espaços equivale a vazio: nenhuma chave `descricao`.
    nome: "criar: descrição só com espaços não leva a chave",
    operacao: { tipo: "criar", digitos: "700", de: CONTA_D, para: CONTA_E, descricao: "   " },
    esperado: {
      pacote: {
        "transferencias/ID_1": { data: "2026-07-15", de: CONTA_D, para: CONTA_E, valor: 700 },
      },
    },
    depois: { saldos: { [CONTA_D]: 462299, [CONTA_E]: 700 } },
  },

  // -------------------------------------------------------------------------------------------
  // Editar (a transferência tD1: 150,00 de D para B, a 10/07; sem descrição)
  // -------------------------------------------------------------------------------------------
  {
    // 150,00 passa a 200,00. D: 462999 + 15000 - 20000 = 457999.
    nome: "editar: o valor",
    operacao: { tipo: "editar", id: "tD1", digitos: "20000" },
    esperado: {
      pacote: {
        "transferencias/tD1": { data: "2026-07-10", de: CONTA_D, para: MASTER_B, valor: 20000 },
      },
    },
    depois: { saldos: { [CONTA_D]: 457999 } },
  },
  {
    nome: "editar: a data",
    operacao: { tipo: "editar", id: "tD1", data: "hoje" },
    esperado: {
      pacote: {
        "transferencias/tD1": { data: "2026-07-15", de: CONTA_D, para: MASTER_B, valor: 15000 },
      },
    },
    depois: { saldos: { [CONTA_D]: SALDO_D } },
  },
  {
    // Passa a sair de E e a entrar no cartão A: D deixa de pagar (462999 + 15000 = 477999) e E
    // paga (0 - 15000 = -15000).
    nome: "editar: as duas contas",
    operacao: { tipo: "editar", id: "tD1", de: CONTA_E, para: VISA_A },
    esperado: {
      pacote: {
        "transferencias/tD1": { data: "2026-07-10", de: CONTA_E, para: VISA_A, valor: 15000 },
      },
    },
    depois: { saldos: { [CONTA_D]: 477999, [CONTA_E]: -15000 } },
  },
  {
    nome: "editar: acrescentar a descrição",
    operacao: { tipo: "editar", id: "tD1", descricao: "Acerto" },
    esperado: {
      pacote: {
        "transferencias/tD1": {
          data: "2026-07-10",
          de: CONTA_D,
          descricao: "Acerto",
          para: MASTER_B,
          valor: 15000,
        },
      },
    },
    depois: { saldos: { [CONTA_D]: SALDO_D } },
  },
  {
    // A tD2 tem descrição «Renda» e nota «Julho»: a folha mostra as duas juntas e, ao guardar, a
    // nota sai (a chave não vai) e a descrição fica «Renda — Julho». Saldos: D 462999 + 2500 =
    // 465499; E 0 - 2500 = -2500; guardar não os mexe.
    nome: "editar: antiga com descrição e nota juntas, sem mexer em nada",
    ajuste: AJUSTE_COM_TD2,
    operacao: { tipo: "editar", id: "tD2", descricaoAoAbrir: "Renda — Julho" },
    esperado: {
      pacote: {
        "transferencias/tD2": {
          data: "2026-07-12",
          de: CONTA_E,
          descricao: "Renda — Julho",
          para: CONTA_D,
          valor: 2500,
        },
      },
    },
    depois: { saldos: { [CONTA_D]: 465499, [CONTA_E]: -2500 } },
  },
  {
    // Limpar a descrição: nem `descricao` nem `nota` ficam no registo.
    nome: "editar: limpar a descrição de uma antiga (a nota também sai)",
    ajuste: AJUSTE_COM_TD2,
    operacao: { tipo: "editar", id: "tD2", descricaoAoAbrir: "Renda — Julho", descricao: "" },
    esperado: {
      pacote: {
        "transferencias/tD2": { data: "2026-07-12", de: CONTA_E, para: CONTA_D, valor: 2500 },
      },
    },
    depois: { saldos: { [CONTA_D]: 465499, [CONTA_E]: -2500 } },
  },
  {
    // Guardar sem mexer reescreve o registo como estava (a web faz o mesmo).
    nome: "editar: guardar sem mexer",
    operacao: { tipo: "editar", id: "tD1" },
    esperado: {
      pacote: {
        "transferencias/tD1": { data: "2026-07-10", de: CONTA_D, para: MASTER_B, valor: 15000 },
      },
    },
    depois: { saldos: { [CONTA_D]: SALDO_D } },
  },

  // -------------------------------------------------------------------------------------------
  // Apagar
  // -------------------------------------------------------------------------------------------
  {
    // Sem a tD1 (150,00 de D para B), D fica com 462999 + 15000 = 477999.
    nome: "apagar: pelo menu da linha",
    operacao: { tipo: "apagar", id: "tD1", por: "lista" },
    esperado: { pacote: { "transferencias/tD1": null } },
    depois: { saldos: { [CONTA_D]: 477999 } },
  },
  {
    nome: "apagar: pelo botão da folha de edição",
    operacao: { tipo: "apagar", id: "tD1", por: "folha" },
    esperado: { pacote: { "transferencias/tD1": null } },
    depois: { saldos: { [CONTA_D]: 477999 } },
  },
  {
    // Uma antiga com nota apaga-se do mesmo modo. D: 462999 (sem a tD2 volta ao que era); E: 0.
    nome: "apagar: uma antiga com descrição e nota",
    ajuste: AJUSTE_COM_TD2,
    operacao: { tipo: "apagar", id: "tD2", por: "lista" },
    esperado: { pacote: { "transferencias/tD2": null } },
    depois: { saldos: { [CONTA_D]: SALDO_D, [CONTA_E]: 0 } },
  },

  // -------------------------------------------------------------------------------------------
  // Recusas
  // -------------------------------------------------------------------------------------------
  {
    nome: "valor zero: recusa e nada se grava",
    operacao: { tipo: "criar", digitos: "0", de: CONTA_D, para: CONTA_E },
    esperado: { recusado: "Valor inválido." },
  },
  {
    nome: "sem valor: recusa e nada se grava",
    operacao: { tipo: "criar", de: CONTA_D, para: CONTA_E },
    esperado: { recusado: "Valor inválido." },
    semMensagemNaWeb: true,
  },
  {
    nome: "sem origem nem destino: recusa e nada se grava",
    operacao: { tipo: "criar", digitos: "1000" },
    esperado: { recusado: "Escolha origem e destino." },
  },
  {
    nome: "só a origem escolhida: recusa e nada se grava",
    operacao: { tipo: "criar", digitos: "1000", de: CONTA_D },
    esperado: { recusado: "Escolha origem e destino." },
  },
  {
    nome: "origem e destino iguais: recusa e nada se grava",
    operacao: { tipo: "criar", digitos: "1000", de: CONTA_D, para: CONTA_D },
    esperado: { recusado: "Origem e destino não podem ser iguais." },
  },
  {
    // O campo trava os 120 caracteres no telemóvel e na web (o `maxLength`); a nativa também diz
    // porquê se o texto chegar maior à lógica (colar, atalho, erro de código).
    nome: "descrição com 121 caracteres: recusa e nada se grava",
    operacao: {
      tipo: "criar",
      digitos: "1000",
      de: CONTA_D,
      para: CONTA_E,
      descricao: "a".repeat(121),
    },
    esperado: { recusado: "A descrição pode ter no máximo 120 caracteres." },
    soNativa: "a web trava os 120 caracteres no campo (maxLength do HTML), sem frase",
  },
];

// ---------------------------------------------------------------------------------------------
// Mover um carregamento para as despesas
// ---------------------------------------------------------------------------------------------

/** Como o caso se corre. «ecra»: pelo detalhe do extrato (web, nativa e serviços). «servico»: só
 *  pelas funções, porque o ecrã não oferece o caso (a recarga da frota nunca aparece no extrato e a
 *  categoria é uma escolha de uma lista, nunca «só espaços»). */
export type ViaMover = "ecra" | "servico";

export interface CasoMoverCarga {
  nome: string;
  via: ViaMover;
  carga: Abastecimento;
  /** A categoria escolhida; omitida deixa «Outros». */
  categoria?: string;
  esperado: { pacote: Record<string, unknown> };
  /** A fatura de um cartão ANTES e DEPOIS de mover. */
  fatura?: { cartao: string; mes: string; antes: number; depois: number };
  /** O que se documenta para quem lê. */
  nota?: string;
}

// Visa A (fecha dia 10): uma data de 02/07 a 09/07 fica no ciclo de julho, fatura de agosto, que
// antes de qualquer carga vale 25000 (ver `casosCartoes.ts`).
const CARGA_COM_CARTAO: Abastecimento = {
  id: "cM1",
  data: "2026-07-02",
  kwh: 10,
  precoKwh: 300,
  custo: 3000,
  local: "Continente",
  contaCartao: VISA_A,
  nota: "Compras",
};

export const CASOS_MOVER_CARGA: CasoMoverCarga[] = [
  {
    // Fatura de agosto de A: 25000 + a carga 3000 = 28000. Depois de mover a despesa (3000, no
    // mesmo cartão e na mesma data) conta no lugar da carga: continua 28000.
    nome: "mover: carga num cartão de crédito (a fatura fica igual)",
    via: "ecra",
    carga: CARGA_COM_CARTAO,
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": {
          categoria: "Outros",
          contaCartao: VISA_A,
          data: "2026-07-02",
          descricao: "Continente",
          nota: "Compras",
          valor: 3000,
        },
        "veiculo/cargas/cM1": null,
      },
    },
    fatura: { cartao: VISA_A, mes: "2026-08", antes: 28000, depois: 28000 },
  },
  {
    // Sem conta e sem nota o pacote não leva essas chaves (o RTDB recusaria `undefined`).
    nome: "mover: carga sem conta e sem nota",
    via: "ecra",
    carga: {
      id: "cM2",
      data: "2026-07-03",
      kwh: 5,
      precoKwh: 300,
      custo: 1500,
      local: "Posto X",
    },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": {
          categoria: "Outros",
          data: "2026-07-03",
          descricao: "Posto X",
          valor: 1500,
        },
        "veiculo/cargas/cM2": null,
      },
    },
  },
  {
    nome: "mover: com a categoria escolhida",
    via: "ecra",
    carga: { ...CARGA_COM_CARTAO, id: "cM3", local: "Pingo Doce" },
    categoria: "Alimentação",
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": {
          categoria: "Alimentação",
          contaCartao: VISA_A,
          data: "2026-07-02",
          descricao: "Pingo Doce",
          nota: "Compras",
          valor: 3000,
        },
        "veiculo/cargas/cM3": null,
      },
    },
    fatura: { cartao: VISA_A, mes: "2026-08", antes: 28000, depois: 28000 },
  },
  {
    // A recarga paga pela frota fica fora da fatura, mas a despesa que nasce dela não tem a marca
    // `frota`: passa a contar (como na web, que cria a despesa sem ela). Fatura de agosto de A:
    // 25000 antes; 25000 + 9900 = 34900 depois. O extrato nunca mostra a recarga da frota, por
    // isso o ecrã não a oferece: só as funções a movem.
    nome: "mover: carga da frota passa a contar na fatura",
    via: "servico",
    carga: {
      id: "cM4",
      data: "2026-07-04",
      kwh: 44,
      precoKwh: 225,
      custo: 9900,
      local: "Posto da frota",
      contaCartao: VISA_A,
      frota: true,
    },
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": {
          categoria: "Outros",
          contaCartao: VISA_A,
          data: "2026-07-04",
          descricao: "Posto da frota",
          valor: 9900,
        },
        "veiculo/cargas/cM4": null,
      },
    },
    fatura: { cartao: VISA_A, mes: "2026-08", antes: 25000, depois: 34900 },
    nota: "a despesa criada não tem a marca frota: passa a contar",
  },
  {
    // A lista de categorias nunca devolve «só espaços»; a lógica trata-os como vazio.
    nome: "mover: categoria só com espaços cai em Outros",
    via: "servico",
    carga: {
      ...CARGA_COM_CARTAO,
      id: "cM5",
      local: "Loja",
      contaCartao: undefined,
      nota: undefined,
    },
    categoria: "   ",
    esperado: {
      pacote: {
        "despesasCorrentes/ID_1": {
          categoria: "Outros",
          data: "2026-07-02",
          descricao: "Loja",
          valor: 3000,
        },
        "veiculo/cargas/cM5": null,
      },
    },
  },
];
