// Prova de paridade da ESCRITA do Orçamento (fase P7c): definir, editar e apagar o teto de uma
// categoria e definir ou apagar o total mensal, e o pacote que chega ao ponto de escrita
// (`gravarValor`). Os mesmos casos correm em três sítios e têm de dar o MESMO pacote, byte a byte
// (`canonico`, chaves por ordem):
//  - na lógica e nos serviços (`services/orcamentoEscrita.test.ts`: `montarTeto`, `montarTotal` e o
//    guarda de `definirOrcamento`, com o serviço da web a sério e só o ponto de escrita simulado);
//  - na web de verdade (`pages/OrcamentoParidade.test.tsx`: monta a `Planejamento`, com `OrcamentoCard`
//    e `FolhaOrcamentoTotal`);
//  - na app nativa (`movel/ecras/EcraOrcamentoEscrita.test.tsx`, jest, também com os serviços a
//    sério).
//
// Cada pacote esperado está escrito À MÃO, em CÊNTIMOS, com a chave inteira relativa a `fin_v5`
// (`cfg/orcamentos/{categoria}` ou `cfg/orcamentoTotalMensal`; `null` apaga). Nunca se obtém
// chamando as funções sob teste. As frases também são literais, escritas aqui.
//
// A conta (fictícia, «hoje» é 15/07/2026 e o mês mostrado é julho de 2026):
//  - categorias de despesa: Alimentação, Lazer, Transporte, Casa, Casa e Jardim e seis com um
//    carácter que o banco não aceita numa chave (Casa/Jardim, Café.Bar, Loja#1, Preço$, Lista[1],
//    Lista]2): a web deixa criá-las e o nome vira parte do caminho;
//  - tetos: Alimentação 500,00 e Lazer 200,00; total planeado 1500,00;
//  - despesas: Alimentação em julho, 200,00 (Continente, dia 03) e 4,50 (Padaria, dia 10), que
//    somam 204,50; uma de 30,00 em junho (dia 30, fora de julho); Lazer em julho, 15,00 (Cinema,
//    dia 05).
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o (`semMensagemNaWeb`). Fora dos casos: a
// nativa pergunta «Apagar o teto de {categoria}?» antes de apagar e a web apaga logo (o pacote é o
// mesmo).

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, DespesaCorrente } from "../types";

export const HOJE_ORCAMENTO = "2026-07-15";
export const MES_ORCAMENTO = "2026-07";

export const CATEGORIAS_PROIBIDAS = [
  "Casa/Jardim",
  "Café.Bar",
  "Loja#1",
  "Preço$",
  "Lista[1]",
  "Lista]2",
] as const;

/** O que muda na conta base para um caso. */
export interface AjusteOrcamento {
  /** Sem total planeado (a base tem 1500,00). */
  semTotal?: true;
}

export interface ContaOrcamento {
  cfg: ConfigConta;
  despesas: DespesaCorrente[];
}

const despesa = (
  id: string,
  descricao: string,
  valor: number,
  data: string,
  categoria: string,
): DespesaCorrente => ({ id, descricao, valor, data, categoria });

/** A conta de um caso (cópias novas: os testes escrevem nelas). */
export function contaDoCasoOrcamento(ajuste: AjusteOrcamento = {}): ContaOrcamento {
  const cfg: ConfigConta = {
    ...CONFIG_PADRAO,
    categoriasDespesa: [
      "Alimentação",
      "Lazer",
      "Transporte",
      "Casa",
      "Casa e Jardim",
      ...CATEGORIAS_PROIBIDAS,
    ],
    orcamentos: { Alimentação: 50000, Lazer: 20000 },
    orcamentoTotalMensal: 150000,
  };
  if (ajuste.semTotal) delete cfg.orcamentoTotalMensal;
  return {
    cfg,
    despesas: [
      despesa("d1", "Continente", 20000, "2026-07-03", "Alimentação"),
      despesa("d2", "Padaria", 450, "2026-07-10", "Alimentação"),
      despesa("d3", "Mercado", 3000, "2026-06-30", "Alimentação"),
      despesa("d4", "Cinema", 1500, "2026-07-05", "Lazer"),
    ],
  };
}

/** O que a folha «Teto — Alimentação» mostra em «Gastos que contam» (à mão): do mais recente para
 *  o mais antigo, só julho, só Alimentação. O total é 20000 + 450 = 20450. */
export const GASTOS_QUE_CONTAM_ALIMENTACAO = {
  total: 20450,
  linhas: [
    { dia: "10", titulo: "Padaria", valor: 450 },
    { dia: "03", titulo: "Continente", valor: 20000 },
  ],
};

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

export type OperacaoOrcamento =
  /** «+», escolhe a categoria (vazia = não escolhe), escreve o valor em dígitos («12000» é 120,00)
   *  e carrega em «Definir teto». */
  | { tipo: "criarTeto"; categoria: string; digitos?: string }
  /** Toca na linha da categoria, apaga o valor que lá está e escreve o novo (omitido = guarda
   *  sem mexer). */
  | { tipo: "editarTeto"; categoria: string; digitos?: string }
  /** Toca na linha e carrega em «Apagar teto» (a nativa pergunta primeiro; a web apaga logo). */
  | { tipo: "apagarTeto"; categoria: string }
  /** Toca no primeiro KPI, apaga o valor que lá está e escreve o novo (omitido ou «» = deixa o
   *  campo vazio) e carrega em «Guardar». */
  | { tipo: "definirTotal"; digitos?: string };

export type EsperadoOrcamento =
  | { pacote: Record<string, unknown> }
  /** Nada se grava e a pessoa vê esta frase. */
  | { recusado: string };

export interface CasoOrcamento {
  nome: string;
  ajuste?: AjusteOrcamento;
  operacao: OperacaoOrcamento;
  esperado: EsperadoOrcamento;
  /** A web não mostra a frase (o HTML trava antes: o campo do valor é obrigatório): confere-se só
   *  que nada se grava. */
  semMensagemNaWeb?: true;
}

const FRASE_NOME = "O nome da categoria tem . # $ [ ] ou barra; mude-o em Definições, Categorias.";

export const CASOS_ORCAMENTO_ESCRITA: CasoOrcamento[] = [
  // -------------------------------------------------------------------------------------------
  // Definir um teto novo
  // -------------------------------------------------------------------------------------------
  {
    // 120,00 para Transporte, que ainda não tem teto.
    nome: "criar teto: 120,00 em Transporte",
    operacao: { tipo: "criarTeto", categoria: "Transporte", digitos: "12000" },
    esperado: { pacote: { "cfg/orcamentos/Transporte": 12000 } },
  },
  {
    // O mínimo: 1 cêntimo.
    nome: "criar teto: 1 cêntimo",
    operacao: { tipo: "criarTeto", categoria: "Transporte", digitos: "1" },
    esperado: { pacote: { "cfg/orcamentos/Transporte": 1 } },
  },
  {
    // Os dígitos entram pela direita: «1234» é 12,34, e a vírgula põe-se sozinha.
    nome: "criar teto: valor com cêntimos (12,34)",
    operacao: { tipo: "criarTeto", categoria: "Casa", digitos: "1234" },
    esperado: { pacote: { "cfg/orcamentos/Casa": 1234 } },
  },
  {
    // 12 345,67 = 1234567 cêntimos.
    nome: "criar teto: valor grande (12 345,67)",
    operacao: { tipo: "criarTeto", categoria: "Casa", digitos: "1234567" },
    esperado: { pacote: { "cfg/orcamentos/Casa": 1234567 } },
  },
  {
    // O nome com espaços é uma chave válida: grava tal e qual.
    nome: "criar teto: categoria com espaços",
    operacao: { tipo: "criarTeto", categoria: "Casa e Jardim", digitos: "5000" },
    esperado: { pacote: { "cfg/orcamentos/Casa e Jardim": 5000 } },
  },
  // -------------------------------------------------------------------------------------------
  // Editar um teto
  // -------------------------------------------------------------------------------------------
  {
    // Alimentação passa de 500,00 para 600,00.
    nome: "editar teto: 500,00 para 600,00",
    operacao: { tipo: "editarTeto", categoria: "Alimentação", digitos: "60000" },
    esperado: { pacote: { "cfg/orcamentos/Alimentação": 60000 } },
  },
  {
    nome: "editar teto: para 1 cêntimo",
    operacao: { tipo: "editarTeto", categoria: "Lazer", digitos: "1" },
    esperado: { pacote: { "cfg/orcamentos/Lazer": 1 } },
  },
  {
    // Guardar sem mexer reescreve o mesmo valor absoluto (idempotente).
    nome: "editar teto: guardar sem mexer",
    operacao: { tipo: "editarTeto", categoria: "Lazer" },
    esperado: { pacote: { "cfg/orcamentos/Lazer": 20000 } },
  },
  // -------------------------------------------------------------------------------------------
  // Apagar um teto
  // -------------------------------------------------------------------------------------------
  {
    nome: "apagar teto: Lazer",
    operacao: { tipo: "apagarTeto", categoria: "Lazer" },
    esperado: { pacote: { "cfg/orcamentos/Lazer": null } },
  },
  // -------------------------------------------------------------------------------------------
  // O total mensal
  // -------------------------------------------------------------------------------------------
  {
    // De 1500,00 para 2000,00.
    nome: "total: 1500,00 para 2000,00",
    operacao: { tipo: "definirTotal", digitos: "200000" },
    esperado: { pacote: { "cfg/orcamentoTotalMensal": 200000 } },
  },
  {
    nome: "total: definir pela primeira vez (500,00)",
    ajuste: { semTotal: true },
    operacao: { tipo: "definirTotal", digitos: "50000" },
    esperado: { pacote: { "cfg/orcamentoTotalMensal": 50000 } },
  },
  {
    nome: "total: 1 cêntimo",
    operacao: { tipo: "definirTotal", digitos: "1" },
    esperado: { pacote: { "cfg/orcamentoTotalMensal": 1 } },
  },
  {
    // Campo vazio apaga: «não definido» é o que se quer dizer.
    nome: "total: campo vazio apaga",
    operacao: { tipo: "definirTotal" },
    esperado: { pacote: { "cfg/orcamentoTotalMensal": null } },
  },
  {
    // Zero também apaga: um total de 0,00 seria um plano sempre estourado.
    nome: "total: zero apaga",
    operacao: { tipo: "definirTotal", digitos: "0" },
    esperado: { pacote: { "cfg/orcamentoTotalMensal": null } },
  },
  // -------------------------------------------------------------------------------------------
  // Recusas: nada se grava
  // -------------------------------------------------------------------------------------------
  {
    nome: "recusa: teto de zero",
    operacao: { tipo: "criarTeto", categoria: "Transporte", digitos: "0" },
    esperado: { recusado: "Informe um teto maior que zero." },
  },
  {
    nome: "recusa: teto sem valor",
    operacao: { tipo: "criarTeto", categoria: "Transporte" },
    esperado: { recusado: "Informe um teto maior que zero." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: editar para zero",
    operacao: { tipo: "editarTeto", categoria: "Lazer", digitos: "0" },
    esperado: { recusado: "Informe um teto maior que zero." },
  },
  {
    nome: "recusa: sem categoria escolhida",
    operacao: { tipo: "criarTeto", categoria: "", digitos: "5000" },
    esperado: { recusado: "Escolha uma categoria." },
  },
  // Os seis nomes que o banco não aceita numa chave (a barra criava um objeto dentro de «Casa»
  // sem aviso; os outros o Firebase recusava): a web passou a recusar com a mesma frase.
  ...CATEGORIAS_PROIBIDAS.map((categoria): CasoOrcamento => ({
    nome: `recusa: categoria com carácter proibido (${categoria})`,
    operacao: { tipo: "criarTeto", categoria, digitos: "5000" },
    esperado: { recusado: FRASE_NOME },
  })),
];

/** Valores que a interface nunca deixa escrever (o campo só aceita dígitos) mas que a lógica tem de
 *  recusar se chegarem por outro caminho: só a lógica e a nativa os provam. */
export const ENTRADAS_DIRETAS_RECUSADAS: {
  nome: string;
  alvo: "teto" | "total";
  valor: number;
  recusado: string;
}[] = [
  { nome: "teto NaN", alvo: "teto", valor: Number.NaN, recusado: "Valor inválido." },
  { nome: "teto com fração de cêntimo", alvo: "teto", valor: 12.5, recusado: "Valor inválido." },
  { nome: "teto negativo", alvo: "teto", valor: -500, recusado: "Informe um teto maior que zero." },
  { nome: "total NaN", alvo: "total", valor: Number.NaN, recusado: "Valor inválido." },
  { nome: "total negativo", alvo: "total", valor: -1, recusado: "O total não pode ser negativo." },
];
