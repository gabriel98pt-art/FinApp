// Prova de paridade da ESCRITA dos Fundos (fase P7d): registar, apagar e contribuir. Os mesmos casos
// correm em três sítios e têm de dar o MESMO resultado, byte a byte (`canonico`, chaves por ordem):
//  - na lógica e nos serviços (`services/fundosEscrita.test.ts`: `montarFundo`, `montarContribuicao`
//    e os serviços da web `criarFundo`, `removerFundo` e `contribuirFundo`, só com o ponto de
//    escrita simulado);
//  - na web de verdade (`pages/FundosParidade.test.tsx`: monta a `Planejamento`);
//  - na app nativa (`movel/ecras/EcraFundosEscrita.test.tsx`, jest, também com os serviços a sério).
//
// Cada resultado esperado está escrito À MÃO, em CÊNTIMOS, com a chave inteira relativa a `fin_v5`
// (`fundos/{id}`; `null` apaga). Nunca se obtém chamando as funções sob teste. As frases também são
// literais, escritas aqui. Os ids dos fundos novos são fixos (`ID_1`, `ID_2`): o ponto de escrita
// simulado dá `push().key` por ordem.
//
// Contribuir soma NO SERVIDOR (`runTransaction`): por isso o «servidor» é falso (`criarServidorFalso`)
// e compara-se `{caminho, valorFinal}` depois de as contribuições correrem uma a seguir à outra.
//
// A conta (fictícia, «hoje» é 15/07/2026):
//  - fundo F1 «Viagem»: alvo 2000,00, juntou 100,00, prazo 31/12/2026;
//  - fundo F2 «Carro»: alvo 5000,00, juntou 0,00, sem prazo.
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o (`diferencaWeb`, `semMensagemNaWeb`). Fora
// dos casos: a nativa só deixa contribuir com rede e confirma que o fundo ainda existe; a web não.

import type { Fundo } from "../types";

export const HOJE_FUNDOS = "2026-07-15";

export function contaDoCasoFundos(): { fundos: Fundo[] } {
  return {
    fundos: [
      { id: "F1", nome: "Viagem", alvo: 200000, atual: 10000, prazo: "2026-12-31" },
      { id: "F2", nome: "Carro", alvo: 500000, atual: 0 },
    ],
  };
}

/** O «servidor» do `runTransaction`: guarda o valor de cada caminho (relativo a `fin_v5`) e aplica
 *  a função da transação sobre ele, como o RTDB. `travar` faz as transações esperarem por
 *  `libertar` (para provar o duplo toque com uma resposta lenta). */
export function criarServidorFalso(inicial: Record<string, number>) {
  const valores: Record<string, number> = { ...inicial };
  const transacoes: string[] = [];
  let porta: Promise<void> | null = null;
  let soltar = () => {};
  return {
    valores,
    transacoes,
    travar() {
      porta = new Promise<void>((r) => (soltar = r));
    },
    libertar() {
      porta = null;
      soltar();
    },
    /** `caminho` como o serviço o dá: `users/{uid}/fin_v5/fundos/F1/atual`. */
    async runTransaction(caminho: string, atualizar: (atual: number | null) => number) {
      if (porta) await porta;
      const relativo = caminho.replace(/^users\/[^/]+\/fin_v5\//, "");
      valores[relativo] = atualizar(valores[relativo] ?? null);
      transacoes.push(relativo);
    },
  };
}

/** O servidor com os valores `atual` da conta (`fundos/F1/atual` = 10000). */
export const servidorDaConta = () =>
  criarServidorFalso(
    Object.fromEntries(contaDoCasoFundos().fundos.map((f) => [`fundos/${f.id}/atual`, f.atual])),
  );

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

export type OperacaoFundo =
  /** «+», escreve o valor em dígitos («300000» é 3000,00), o nome (tal como escrito) e, se houver,
   *  o prazo («AAAA-MM-DD», dentro de julho de 2026 para a nativa o poder escolher no calendário),
   *  e carrega em «Criar fundo». */
  | { tipo: "criar"; nome: string; digitos?: string; prazo?: string }
  /** «Apagar fundo» no cartão do fundo (a pergunta confirma-se). */
  | { tipo: "apagar"; id: string }
  /** «Contribuir» no cartão, escreve cada valor em dígitos e carrega em «Contribuir», uma
   *  contribuição a seguir à outra. `duploToque`: carrega duas vezes seguidas enquanto o servidor
   *  ainda não respondeu. */
  | { tipo: "contribuir"; id: string; valores: string[]; duploToque?: true };

export type EsperadoFundo =
  /** Pacotes de `criar` e `apagar`. */
  | { pacote: Record<string, unknown> }
  /** O caminho somado e o valor que fica no servidor, e quantas transações correram. */
  | { contribuicao: { caminho: string; valorFinal: number; transacoes: number } }
  /** Nada se grava e a pessoa vê esta frase. */
  | { recusado: string };

export interface CasoFundo {
  nome: string;
  operacao: OperacaoFundo;
  esperado: EsperadoFundo;
  /** A web grava diferente (aqui o nome com os espaços das pontas): o pacote que a web dá. A nativa e
   *  os serviços dão `esperado`. */
  diferencaWeb?: { pacote: Record<string, unknown> };
  /** A web não mostra a frase (o HTML trava antes: o campo é obrigatório): confere-se só que nada
   *  se grava. */
  semMensagemNaWeb?: true;
  /** Só as interfaces o provam (o guarda do duplo toque vive nos ecrãs). */
  soNasInterfaces?: true;
}

export const CASOS_FUNDOS_ESCRITA: CasoFundo[] = [
  // -------------------------------------------------------------------------------------------
  // Registar um fundo
  // -------------------------------------------------------------------------------------------
  {
    // 3000,00 com prazo a 31/07/2026.
    nome: "criar: com prazo",
    operacao: { tipo: "criar", nome: "Japão", digitos: "300000", prazo: "2026-07-31" },
    esperado: {
      pacote: { "fundos/ID_1": { nome: "Japão", alvo: 300000, atual: 0, prazo: "2026-07-31" } },
    },
  },
  {
    // O prazo de hoje é o que o seletor mostra ao tocar em «Sem prazo».
    nome: "criar: prazo hoje",
    operacao: { tipo: "criar", nome: "Hoje", digitos: "50000", prazo: "2026-07-15" },
    esperado: {
      pacote: { "fundos/ID_1": { nome: "Hoje", alvo: 50000, atual: 0, prazo: "2026-07-15" } },
    },
  },
  {
    // O mínimo: 1 cêntimo, e sem prazo não há chave `prazo`.
    nome: "criar: 1 cêntimo, sem prazo",
    operacao: { tipo: "criar", nome: "Moeda", digitos: "1" },
    esperado: { pacote: { "fundos/ID_1": { nome: "Moeda", alvo: 1, atual: 0 } } },
  },
  {
    // 123 456,78 = 12345678 cêntimos.
    nome: "criar: valor grande (123 456,78)",
    operacao: { tipo: "criar", nome: "Casa", digitos: "12345678" },
    esperado: { pacote: { "fundos/ID_1": { nome: "Casa", alvo: 12345678, atual: 0 } } },
  },
  {
    // A nativa tira os espaços das pontas do nome; a web grava-o como foi escrito.
    nome: "criar: nome com espaços nas pontas",
    operacao: { tipo: "criar", nome: "  Reserva  ", digitos: "50000" },
    esperado: { pacote: { "fundos/ID_1": { nome: "Reserva", alvo: 50000, atual: 0 } } },
    diferencaWeb: {
      pacote: { "fundos/ID_1": { nome: "  Reserva  ", alvo: 50000, atual: 0 } },
    },
  },
  // -------------------------------------------------------------------------------------------
  // Apagar um fundo
  // -------------------------------------------------------------------------------------------
  {
    nome: "apagar: Viagem",
    operacao: { tipo: "apagar", id: "F1" },
    esperado: { pacote: { "fundos/F1": null } },
  },
  // -------------------------------------------------------------------------------------------
  // Contribuir (soma no servidor)
  // -------------------------------------------------------------------------------------------
  {
    // 100,00 + 25,00 + 0,01 = 125,01.
    nome: "contribuir duas vezes: 100,00 + 25,00 + 0,01",
    operacao: { tipo: "contribuir", id: "F1", valores: ["2500", "1"] },
    esperado: {
      contribuicao: { caminho: "fundos/F1/atual", valorFinal: 12501, transacoes: 2 },
    },
  },
  {
    // O fundo a zero: 0,00 + 1000,00.
    nome: "contribuir: primeira contribuição (1000,00)",
    operacao: { tipo: "contribuir", id: "F2", valores: ["100000"] },
    esperado: {
      contribuicao: { caminho: "fundos/F2/atual", valorFinal: 100000, transacoes: 1 },
    },
  },
  {
    // 0,00 + 123 456,78.
    nome: "contribuir: valor grande (123 456,78)",
    operacao: { tipo: "contribuir", id: "F2", valores: ["12345678"] },
    esperado: {
      contribuicao: { caminho: "fundos/F2/atual", valorFinal: 12345678, transacoes: 1 },
    },
  },
  {
    // Dois toques enquanto o servidor não responde: uma só transação (100,00 + 25,00).
    nome: "contribuir: duplo toque dá uma só transação",
    operacao: { tipo: "contribuir", id: "F1", valores: ["2500"], duploToque: true },
    esperado: {
      contribuicao: { caminho: "fundos/F1/atual", valorFinal: 12500, transacoes: 1 },
    },
    soNasInterfaces: true,
  },
  // -------------------------------------------------------------------------------------------
  // Recusas: nada se grava
  // -------------------------------------------------------------------------------------------
  {
    nome: "recusa: nome vazio",
    operacao: { tipo: "criar", nome: "", digitos: "100000" },
    esperado: { recusado: "Nome obrigatório." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: nome só com espaços",
    operacao: { tipo: "criar", nome: "   ", digitos: "100000" },
    esperado: { recusado: "Nome obrigatório." },
  },
  {
    nome: "recusa: alvo de zero",
    operacao: { tipo: "criar", nome: "Zero", digitos: "0" },
    esperado: { recusado: "Meta inválida." },
  },
  {
    nome: "recusa: alvo sem valor",
    operacao: { tipo: "criar", nome: "Nada" },
    esperado: { recusado: "Meta inválida." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: contribuição de zero",
    operacao: { tipo: "contribuir", id: "F1", valores: ["0"] },
    esperado: { recusado: "Valor inválido." },
  },
  {
    nome: "recusa: contribuição sem valor",
    operacao: { tipo: "contribuir", id: "F1", valores: [""] },
    esperado: { recusado: "Valor inválido." },
    semMensagemNaWeb: true,
  },
];

/** Entradas que a interface nunca deixa escrever (o campo só aceita dígitos e o prazo vem de um
 *  calendário) mas que a lógica tem de recusar se chegarem por outro caminho: só a lógica e a
 *  nativa os provam. */
export const ENTRADAS_DIRETAS_RECUSADAS: (
  | { nome: string; fundo: { nome: string; alvo: number; prazo: string }; recusado: string }
  | { nome: string; contribuicao: number; recusado: string }
)[] = [
  {
    nome: "prazo que não existe no calendário (30/02/2026)",
    fundo: { nome: "Viagem", alvo: 100000, prazo: "2026-02-30" },
    recusado: "Escolha uma data válida.",
  },
  {
    nome: "prazo com a forma errada",
    fundo: { nome: "Viagem", alvo: 100000, prazo: "31/12/2026" },
    recusado: "Escolha uma data válida.",
  },
  {
    nome: "alvo NaN",
    fundo: { nome: "Viagem", alvo: Number.NaN, prazo: "" },
    recusado: "Meta inválida.",
  },
  {
    nome: "alvo com fração de cêntimo",
    fundo: { nome: "Viagem", alvo: 12.5, prazo: "" },
    recusado: "Meta inválida.",
  },
  {
    nome: "alvo negativo",
    fundo: { nome: "Viagem", alvo: -100, prazo: "" },
    recusado: "Meta inválida.",
  },
  { nome: "contribuição NaN", contribuicao: Number.NaN, recusado: "Valor inválido." },
  { nome: "contribuição com fração", contribuicao: 0.5, recusado: "Valor inválido." },
  { nome: "contribuição negativa", contribuicao: -2500, recusado: "Valor inválido." },
];
