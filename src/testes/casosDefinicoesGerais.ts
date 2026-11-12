// Prova de paridade da ESCRITA das Definições gerais (fase P9a): Módulo TVDE, Modo discreto, Módulo
// Veículo, Tipo de veículo, Moeda da conta, Início da semana e o Tema, e o pacote que chega ao ponto
// de escrita (`gravarPatch`). Os mesmos casos correm em três sítios e têm de dar o MESMO pacote,
// byte a byte (`canonico`, chaves por ordem), e o MESMO aviso:
//  - na lógica e nos serviços (`services/definicoesGerais.test.ts`: `atualizarConfig` da web e a
//    lógica de `montarDefinicoes`);
//  - na web de verdade (`pages/DefinicoesGeraisParidade.test.tsx`: monta a `Definicoes`);
//  - na app nativa (`movel/ecras/EcraDefinicoesGerais.test.tsx`, jest, com os serviços a sério).
//
// Cada pacote esperado está escrito À MÃO, com a chave inteira relativa a `fin_v5`
// (`cfg/showTvde`, `cfg/currency`...). Nunca se obtém chamando as funções sob teste. Os avisos
// também são literais. Todos gravam UM valor absoluto: nunca a `cfg` inteira.
//
// A conta (fictícia) é a configuração de uma conta nova, escrita aqui à mão nos seis campos que
// estas definições mexem: moeda EUR, Módulo TVDE desligado, Módulo Veículo ligado, Modo discreto
// desligado, início da semana à segunda-feira (1) e veículo elétrico. O tema é só do aparelho: parte
// de «Escuro» e NÃO grava nada na conta.
//
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o: `forcado` (um valor que o `Seletor` nunca
// oferece, por isso a web não o consegue pedir; a nativa recusa-o antes de gravar) e, dentro dele,
// `semMensagemNaWeb` (a web nem tem o que recusar). Fora dos casos: com o módulo Veículo desligado a
// web esconde o tipo de veículo e a nativa mostra-o desligado.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, Theme } from "../types";

/** Os seis campos que o caso pode mudar na conta base. */
export type AjusteDefinicoes = Partial<
  Pick<
    ConfigConta,
    "currency" | "showTvde" | "showVeiculo" | "modoDiscreto" | "diaInicioSemana" | "tipoVeiculo"
  >
>;

/** A conta de um caso (cópia nova: os testes escrevem nela). */
export function contaDoCasoDefinicoes(ajuste: AjusteDefinicoes = {}): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    currency: "EUR",
    showTvde: false,
    showVeiculo: true,
    modoDiscreto: false,
    diaInicioSemana: 1,
    tipoVeiculo: "eletrico",
    ...ajuste,
  };
}

/** O tema de que o aparelho parte em todos os casos. */
export const TEMA_INICIAL: Theme = "dark";

export type OperacaoDefinicoes =
  /** Toca no interruptor «Módulo TVDE». */
  | { tipo: "tvde" }
  /** Toca no interruptor «Modo discreto». */
  | { tipo: "discreto" }
  /** Abre a folha «Veículo» e toca no interruptor «Módulo Veículo». */
  | { tipo: "moduloVeiculo" }
  /** Abre a folha «Veículo» e escolhe o tipo. */
  | { tipo: "tipoVeiculo"; valor: string }
  /** Escolhe a moeda em «Moeda da conta». */
  | { tipo: "moeda"; valor: string }
  /** Escolhe o dia (0 a 6) em «Início da semana». */
  | { tipo: "inicioSemana"; valor: number | string }
  /** Escolhe o tema em «Tema». */
  | { tipo: "tema"; valor: Theme };

export type EsperadoDefinicoes =
  /** UM pacote e, se houver, o aviso (`null`: o Modo discreto não avisa). */
  | { pacote: Record<string, unknown>; aviso: string | null }
  /** Nada vai à conta (e nenhum aviso). `tema` é o que o aparelho passa a ter. */
  | { semPacote: true; tema?: Theme }
  /** Nada se grava e a pessoa vê esta frase. */
  | { recusado: string };

export interface CasoDefinicoes {
  nome: string;
  ajuste?: AjusteDefinicoes;
  operacao: OperacaoDefinicoes;
  esperado: EsperadoDefinicoes;
  /** Um valor que o `Seletor` nunca oferece: a web não o consegue pedir (confere-se só que nada se
   *  grava); a nativa chama o registo com ele e recusa-o antes de gravar. */
  forcado?: true;
  /** A web não tem nada que recuse (não há como lá chegar): só se confere que nada se grava. */
  semMensagemNaWeb?: true;
}

const INVALIDO = "Valor inválido.";

export const CASOS_DEFINICOES_GERAIS: CasoDefinicoes[] = [
  // -------------------------------------------------------------------------------------------
  // Módulo TVDE
  // -------------------------------------------------------------------------------------------
  {
    nome: "Módulo TVDE: ligar",
    operacao: { tipo: "tvde" },
    esperado: { pacote: { "cfg/showTvde": true }, aviso: "Módulo TVDE ligado" },
  },
  {
    nome: "Módulo TVDE: desligar",
    ajuste: { showTvde: true },
    operacao: { tipo: "tvde" },
    esperado: { pacote: { "cfg/showTvde": false }, aviso: "Módulo TVDE desligado" },
  },
  // -------------------------------------------------------------------------------------------
  // Modo discreto (sem aviso de sucesso)
  // -------------------------------------------------------------------------------------------
  {
    nome: "Modo discreto: ligar",
    operacao: { tipo: "discreto" },
    esperado: { pacote: { "cfg/modoDiscreto": true }, aviso: null },
  },
  {
    nome: "Modo discreto: desligar",
    ajuste: { modoDiscreto: true },
    operacao: { tipo: "discreto" },
    esperado: { pacote: { "cfg/modoDiscreto": false }, aviso: null },
  },
  // -------------------------------------------------------------------------------------------
  // Módulo Veículo e tipo de veículo (a folha «Veículo»)
  // -------------------------------------------------------------------------------------------
  {
    nome: "Módulo Veículo: desligar",
    operacao: { tipo: "moduloVeiculo" },
    esperado: { pacote: { "cfg/showVeiculo": false }, aviso: "Módulo Veículo desligado" },
  },
  {
    nome: "Módulo Veículo: ligar",
    ajuste: { showVeiculo: false },
    operacao: { tipo: "moduloVeiculo" },
    esperado: { pacote: { "cfg/showVeiculo": true }, aviso: "Módulo Veículo ligado" },
  },
  {
    nome: "Tipo de veículo: elétrico para híbrido",
    operacao: { tipo: "tipoVeiculo", valor: "hibrido" },
    esperado: { pacote: { "cfg/tipoVeiculo": "hibrido" }, aviso: "Tipo de veículo atualizado" },
  },
  {
    nome: "Tipo de veículo: elétrico para combustão",
    operacao: { tipo: "tipoVeiculo", valor: "combustao" },
    esperado: { pacote: { "cfg/tipoVeiculo": "combustao" }, aviso: "Tipo de veículo atualizado" },
  },
  {
    nome: "Tipo de veículo: combustão para elétrico",
    ajuste: { tipoVeiculo: "combustao" },
    operacao: { tipo: "tipoVeiculo", valor: "eletrico" },
    esperado: { pacote: { "cfg/tipoVeiculo": "eletrico" }, aviso: "Tipo de veículo atualizado" },
  },
  {
    // Escolher o que já está não grava nada (a web também não).
    nome: "Tipo de veículo: escolher o que já está",
    operacao: { tipo: "tipoVeiculo", valor: "eletrico" },
    esperado: { semPacote: true },
  },
  {
    nome: "Tipo de veículo: fora da lista recusa-se",
    operacao: { tipo: "tipoVeiculo", valor: "diesel" },
    esperado: { recusado: INVALIDO },
    forcado: true,
    semMensagemNaWeb: true,
  },
  // -------------------------------------------------------------------------------------------
  // Moeda da conta
  // -------------------------------------------------------------------------------------------
  {
    nome: "Moeda: euro para real",
    operacao: { tipo: "moeda", valor: "BRL" },
    esperado: { pacote: { "cfg/currency": "BRL" }, aviso: "Moeda atualizada" },
  },
  {
    nome: "Moeda: euro para dólar",
    operacao: { tipo: "moeda", valor: "USD" },
    esperado: { pacote: { "cfg/currency": "USD" }, aviso: "Moeda atualizada" },
  },
  {
    nome: "Moeda: euro para libra",
    operacao: { tipo: "moeda", valor: "GBP" },
    esperado: { pacote: { "cfg/currency": "GBP" }, aviso: "Moeda atualizada" },
  },
  {
    nome: "Moeda: real de volta para euro",
    ajuste: { currency: "BRL" },
    operacao: { tipo: "moeda", valor: "EUR" },
    esperado: { pacote: { "cfg/currency": "EUR" }, aviso: "Moeda atualizada" },
  },
  {
    // Escolher a que já está grava o mesmo valor absoluto (idempotente; a web faz o mesmo).
    nome: "Moeda: escolher a que já está",
    operacao: { tipo: "moeda", valor: "EUR" },
    esperado: { pacote: { "cfg/currency": "EUR" }, aviso: "Moeda atualizada" },
  },
  {
    nome: "Moeda: fora da lista recusa-se",
    operacao: { tipo: "moeda", valor: "JPY" },
    esperado: { recusado: INVALIDO },
    forcado: true,
    semMensagemNaWeb: true,
  },
  // -------------------------------------------------------------------------------------------
  // Início da semana (0 = domingo a 6 = sábado)
  // -------------------------------------------------------------------------------------------
  {
    nome: "Início da semana: segunda para domingo",
    operacao: { tipo: "inicioSemana", valor: 0 },
    esperado: { pacote: { "cfg/diaInicioSemana": 0 }, aviso: "Início da semana atualizado" },
  },
  {
    nome: "Início da semana: domingo de volta para segunda",
    ajuste: { diaInicioSemana: 0 },
    operacao: { tipo: "inicioSemana", valor: 1 },
    esperado: { pacote: { "cfg/diaInicioSemana": 1 }, aviso: "Início da semana atualizado" },
  },
  {
    nome: "Início da semana: sábado",
    operacao: { tipo: "inicioSemana", valor: 6 },
    esperado: { pacote: { "cfg/diaInicioSemana": 6 }, aviso: "Início da semana atualizado" },
  },
  {
    nome: "Início da semana: quarta-feira",
    operacao: { tipo: "inicioSemana", valor: 3 },
    esperado: { pacote: { "cfg/diaInicioSemana": 3 }, aviso: "Início da semana atualizado" },
  },
  {
    // Escolher o que já está grava o mesmo valor absoluto (a web faz o mesmo).
    nome: "Início da semana: escolher o que já está",
    operacao: { tipo: "inicioSemana", valor: 1 },
    esperado: { pacote: { "cfg/diaInicioSemana": 1 }, aviso: "Início da semana atualizado" },
  },
  {
    nome: "Início da semana: 7 recusa-se",
    operacao: { tipo: "inicioSemana", valor: 7 },
    esperado: { recusado: INVALIDO },
    forcado: true,
    semMensagemNaWeb: true,
  },
  {
    nome: "Início da semana: -1 recusa-se",
    operacao: { tipo: "inicioSemana", valor: -1 },
    esperado: { recusado: INVALIDO },
    forcado: true,
    semMensagemNaWeb: true,
  },
  {
    nome: "Início da semana: texto fora do formato recusa-se",
    operacao: { tipo: "inicioSemana", valor: "01" },
    esperado: { recusado: INVALIDO },
    forcado: true,
    semMensagemNaWeb: true,
  },
  // -------------------------------------------------------------------------------------------
  // Tema: só do aparelho, não grava nada na conta
  // -------------------------------------------------------------------------------------------
  {
    nome: "Tema: claro (nada vai à conta)",
    operacao: { tipo: "tema", valor: "light" },
    esperado: { semPacote: true, tema: "light" },
  },
  {
    nome: "Tema: sistema (nada vai à conta)",
    operacao: { tipo: "tema", valor: "system" },
    esperado: { semPacote: true, tema: "system" },
  },
];

/** Os valores que um caso `forcado` pede, por tipo de operação (para a nativa os passar direto ao
 *  registo e a lógica à função pura). Moeda e início da semana e tipo: cada um tem a sua função. */
export const VALORES_NUNCA_OFERECIDOS = {
  moeda: ["", "eur", "JPY", "EUR "],
  inicioSemana: [-1, 7, 1.5, NaN, "7", "01", " 1", "1.0", ""],
  tipoVeiculo: ["", "Elétrico", "diesel"],
} as const satisfies {
  moeda: readonly string[];
  inicioSemana: readonly (number | string)[];
  tipoVeiculo: readonly string[];
};
