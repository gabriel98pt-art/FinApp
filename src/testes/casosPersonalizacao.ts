// Prova de paridade da ESCRITA da Personalização (fase P9b): cor e ícone do Veículo, cor do botão
// flutuante (Despesa, Receita, Veículo), notificações do sino e número em destaque, e o pacote que
// chega ao ponto de escrita. Os mesmos casos correm em três sítios e têm de dar o MESMO pacote, byte
// a byte (`canonico`, chaves por ordem), e o MESMO aviso (nenhum: a web não avisa o sucesso destas):
//  - na lógica e nos serviços (`services/personalizacao.test.ts`: `definirCorCategoria`,
//    `definirIconeCategoria`, `atualizarConfig` da web e a lógica de `montarDefinicoes`);
//  - na web de verdade (`pages/PersonalizacaoParidade.test.tsx`: monta a `Definicoes`);
//  - na app nativa (`movel/ecras/EcraPersonalizacao.test.tsx`, jest, com os serviços a sério).
//
// Cada pacote esperado está escrito À MÃO, com a chave inteira relativa a `fin_v5`
// (`cfg/categoriaCor/Veículo`, `cfg/notificacoesAtivas`...). Nunca se obtém chamando as funções sob
// teste. Cor e ícone gravam UM valor absoluto numa folha da `cfg`; as notificações e o destaque
// gravam a lista ou o mapa INTEIROS (como a web: pergunta 45), a partir da configuração de agora.
//
// A conta (fictícia) é a configuração de uma conta nova com o módulo Veículo ligado, sem cores nem
// ícones escolhidos, sem escolha de destaque e com as notificações «ausentes» (= as quatro ligadas).
// Os `ajuste` mudam só estes quatro campos: `categoriaCor`, `categoriaIcone`, `kpiDestaque` e
// `notificacoesAtivas`.
//
// Cores: das da grelha, mas nenhuma das que as categorias de despesa padrão já usam (#f97316,
// #3b82f6, #ec4899, #06b6d4, #94a3b8), para o nome acessível da cor ser sempre «Cor #xxxxxx» (o seletor
// do Veículo avisa «já usada por outra categoria» nessas).
//
// Onde a web e a nativa DIFEREM de propósito, o caso diz-o: `forcado` (um valor que os seletores
// nunca oferecem, por isso a web não o consegue pedir; a nativa recusa-o antes de gravar). Fora dos
// casos: com o módulo Veículo desligado a web esconde a cor e o ícone e a nativa mostra-os desligados.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta } from "../types";

/** Os quatro campos que o caso pode mudar na conta base. */
export type AjustePersonalizacao = Partial<
  Pick<ConfigConta, "categoriaCor" | "categoriaIcone" | "kpiDestaque" | "notificacoesAtivas">
>;

/** A conta de um caso (cópia nova: os testes escrevem nela). */
export function contaDoCasoPersonalizacao(ajuste: AjustePersonalizacao = {}): ConfigConta {
  return {
    ...CONFIG_PADRAO,
    showVeiculo: true,
    tipoVeiculo: "eletrico",
    categoriaCor: {},
    categoriaIcone: {},
    kpiDestaque: {},
    ...ajuste,
  };
}

/** Os títulos que a pessoa lê nas notificações (a web e a nativa têm os mesmos). */
export const TITULO_DA_NOTIFICACAO = {
  parcela: "Parcelas vencidas",
  fixa: "Despesas fixas vencidas",
  fatura: "Faturas vencidas",
  orcamento: "Orçamento estourado",
} as const;

export type OperacaoPersonalizacao =
  /** «Veículo › Cor do Veículo»: escolhe a cor (`null`: «Cor automática»). */
  | { tipo: "corVeiculo"; valor: string | null }
  /** «Cor do botão flutuante › Cor do botão em {nome}»: escolhe a cor (`null`: automática). */
  | { tipo: "corBotao"; nome: string; valor: string | null }
  /** «Veículo › Ícone das despesas»: escolhe o ícone (`null`: «Sem ícone»). */
  | { tipo: "iconeVeiculo"; valor: string | null }
  /** «Notificações»: toca no interruptor do tipo. */
  | { tipo: "notificacao"; alvo: string }
  /** «Número em destaque»: toca na pílula `chave` da página `pagina` (o id de `KPIS_POR_PAGINA`). */
  | { tipo: "destaque"; pagina: string; chave: string };

export type EsperadoPersonalizacao =
  /** UM pacote, sem aviso, e se deixa ponto de desfazer (cor e ícone sim; o resto não). */
  | { pacote: Record<string, unknown>; aviso: null; desfazer: boolean }
  /** Nada se grava e a pessoa vê esta frase. */
  | { recusado: string };

export interface CasoPersonalizacao {
  nome: string;
  ajuste?: AjustePersonalizacao;
  operacao: OperacaoPersonalizacao;
  esperado: EsperadoPersonalizacao;
  /** Um valor que os seletores nunca oferecem: a web não o consegue pedir (confere-se só que nada
   *  se grava); a nativa chama o registo com ele e recusa-o antes de gravar. */
  forcado?: true;
}

const INVALIDO = "Valor inválido.";
const COR_VEICULO = "cfg/categoriaCor/Veículo";

export const CASOS_PERSONALIZACAO: CasoPersonalizacao[] = [
  // -------------------------------------------------------------------------------------------
  // Cor do Veículo (um valor absoluto, com ponto de desfazer como na web)
  // -------------------------------------------------------------------------------------------
  {
    nome: "Cor do Veículo: escolher uma cor",
    operacao: { tipo: "corVeiculo", valor: "#ef4444" },
    esperado: { pacote: { [COR_VEICULO]: "#ef4444" }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor do Veículo: trocar por outra",
    ajuste: { categoriaCor: { Veículo: "#ef4444" } },
    operacao: { tipo: "corVeiculo", valor: "#8b5cf6" },
    esperado: { pacote: { [COR_VEICULO]: "#8b5cf6" }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor do Veículo: um neutro",
    operacao: { tipo: "corVeiculo", valor: "#cbd5e1" },
    esperado: { pacote: { [COR_VEICULO]: "#cbd5e1" }, aviso: null, desfazer: true },
  },
  {
    // Escolher a que já está grava o mesmo valor absoluto (idempotente; a web faz o mesmo).
    nome: "Cor do Veículo: escolher a que já está",
    ajuste: { categoriaCor: { Veículo: "#ef4444" } },
    operacao: { tipo: "corVeiculo", valor: "#ef4444" },
    esperado: { pacote: { [COR_VEICULO]: "#ef4444" }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor do Veículo: cor automática apaga a escolha",
    ajuste: { categoriaCor: { Veículo: "#ef4444" } },
    operacao: { tipo: "corVeiculo", valor: null },
    esperado: { pacote: { [COR_VEICULO]: null }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor do Veículo: cor fora da grelha (#zzz) recusa-se",
    operacao: { tipo: "corVeiculo", valor: "#zzz" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    nome: "Cor do Veículo: cor bem escrita mas fora da grelha recusa-se",
    operacao: { tipo: "corVeiculo", valor: "#123456" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  // -------------------------------------------------------------------------------------------
  // Cor do botão flutuante (Despesa, Receita e Veículo)
  // -------------------------------------------------------------------------------------------
  {
    nome: "Cor do botão: Despesa",
    operacao: { tipo: "corBotao", nome: "Despesa", valor: "#facc15" },
    esperado: { pacote: { "cfg/categoriaCor/Despesa": "#facc15" }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor do botão: Receita",
    operacao: { tipo: "corBotao", nome: "Receita", valor: "#8b5cf6" },
    esperado: { pacote: { "cfg/categoriaCor/Receita": "#8b5cf6" }, aviso: null, desfazer: true },
  },
  {
    // É a mesma cor de «Veículo › Cor do Veículo»: `categoriaCor/Veículo`.
    nome: "Cor do botão: Veículo",
    operacao: { tipo: "corBotao", nome: "Veículo", valor: "#0f172a" },
    esperado: { pacote: { [COR_VEICULO]: "#0f172a" }, aviso: null, desfazer: true },
  },
  {
    nome: "Cor do botão: Despesa volta à cor automática",
    ajuste: { categoriaCor: { Despesa: "#facc15", Receita: "#8b5cf6" } },
    operacao: { tipo: "corBotao", nome: "Despesa", valor: null },
    esperado: { pacote: { "cfg/categoriaCor/Despesa": null }, aviso: null, desfazer: true },
  },
  {
    // A grelha não tem verde, nem para a Receita (como na web).
    nome: "Cor do botão: o verde não é da grelha e recusa-se",
    operacao: { tipo: "corBotao", nome: "Receita", valor: "#22c55e" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    nome: "Cor do botão: um nome que não é Despesa, Receita nem Veículo recusa-se",
    operacao: { tipo: "corBotao", nome: "Alimentação", valor: "#ef4444" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  // -------------------------------------------------------------------------------------------
  // Ícone das despesas do Veículo
  // -------------------------------------------------------------------------------------------
  {
    nome: "Ícone do Veículo: escolher um ícone",
    operacao: { tipo: "iconeVeiculo", valor: "car" },
    esperado: { pacote: { "cfg/categoriaIcone/Veículo": "car" }, aviso: null, desfazer: true },
  },
  {
    nome: "Ícone do Veículo: trocar por outro",
    ajuste: { categoriaIcone: { Veículo: "car" } },
    operacao: { tipo: "iconeVeiculo", valor: "fuel" },
    esperado: { pacote: { "cfg/categoriaIcone/Veículo": "fuel" }, aviso: null, desfazer: true },
  },
  {
    nome: "Ícone do Veículo: sem ícone apaga a escolha",
    ajuste: { categoriaIcone: { Veículo: "car" } },
    operacao: { tipo: "iconeVeiculo", valor: null },
    esperado: { pacote: { "cfg/categoriaIcone/Veículo": null }, aviso: null, desfazer: true },
  },
  {
    nome: "Ícone do Veículo: um id que não é da lista recusa-se",
    operacao: { tipo: "iconeVeiculo", valor: "nao-existe" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  // -------------------------------------------------------------------------------------------
  // Notificações do sino: a lista COMPLETA, sem ponto de desfazer. Ausente = as quatro ligadas.
  // -------------------------------------------------------------------------------------------
  {
    nome: "Notificações: desligar as parcelas (a partir de «ausente»)",
    operacao: { tipo: "notificacao", alvo: "parcela" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["fixa", "fatura", "orcamento"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: desligar as fixas (a partir de «ausente»)",
    operacao: { tipo: "notificacao", alvo: "fixa" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["parcela", "fatura", "orcamento"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: desligar as faturas (a partir de «ausente»)",
    operacao: { tipo: "notificacao", alvo: "fatura" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["parcela", "fixa", "orcamento"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: desligar o orçamento (a partir de «ausente»)",
    operacao: { tipo: "notificacao", alvo: "orcamento" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["parcela", "fixa", "fatura"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: ligar as parcelas numa lista parcial (entram no fim)",
    ajuste: { notificacoesAtivas: ["fixa", "orcamento"] },
    operacao: { tipo: "notificacao", alvo: "parcela" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["fixa", "orcamento", "parcela"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: ligar as faturas numa lista parcial (entram no fim)",
    ajuste: { notificacoesAtivas: ["fixa", "orcamento"] },
    operacao: { tipo: "notificacao", alvo: "fatura" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["fixa", "orcamento", "fatura"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: ligar o orçamento numa lista parcial",
    ajuste: { notificacoesAtivas: ["parcela", "fixa", "fatura"] },
    operacao: { tipo: "notificacao", alvo: "orcamento" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["parcela", "fixa", "fatura", "orcamento"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Notificações: desligar as fixas numa lista parcial",
    ajuste: { notificacoesAtivas: ["fixa", "orcamento"] },
    operacao: { tipo: "notificacao", alvo: "fixa" },
    esperado: {
      pacote: { "cfg/notificacoesAtivas": ["orcamento"] },
      aviso: null,
      desfazer: false,
    },
  },
  {
    // Como na web: a lista vazia vai tal e qual (o RTDB não guarda listas vazias; ver a pergunta 50).
    nome: "Notificações: desligar a última deixa a lista vazia",
    ajuste: { notificacoesAtivas: ["fatura"] },
    operacao: { tipo: "notificacao", alvo: "fatura" },
    esperado: { pacote: { "cfg/notificacoesAtivas": [] }, aviso: null, desfazer: false },
  },
  {
    nome: "Notificações: um tipo que não existe (push) recusa-se",
    operacao: { tipo: "notificacao", alvo: "push" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  // -------------------------------------------------------------------------------------------
  // Número em destaque: o mapa `kpiDestaque` INTEIRO, sem ponto de desfazer
  // -------------------------------------------------------------------------------------------
  {
    nome: "Destaque em Receitas",
    operacao: { tipo: "destaque", pagina: "receitas", chave: "Maior fonte" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { receitas: "Maior fonte" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Destaque em Despesas",
    operacao: { tipo: "destaque", pagina: "despesas", chave: "Maior categoria" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { despesas: "Maior categoria" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    // A chave guardada é «Total»; a pílula diz «Total dos tetos».
    nome: "Destaque em Planeamento, Orçamento (a chave difere do texto)",
    ajuste: { kpiDestaque: { planejamento: "Restam" } },
    operacao: { tipo: "destaque", pagina: "planejamento", chave: "Total" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { planejamento: "Total" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Destaque em Planeamento, Metas (a chave difere do texto)",
    operacao: { tipo: "destaque", pagina: "metas", chave: "Taxa de Poupança" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { metas: "Taxa de Poupança" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Destaque no Veículo",
    operacao: { tipo: "destaque", pagina: "veiculo", chave: "Km no mês" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { veiculo: "Km no mês" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    // Escolher o que já está grava o mesmo mapa (a web faz o mesmo).
    nome: "Destaque: escolher o que já está",
    ajuste: { kpiDestaque: { despesas: "Maior categoria" } },
    operacao: { tipo: "destaque", pagina: "despesas", chave: "Maior categoria" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { despesas: "Maior categoria" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Destaque: o mapa leva as escolhas das outras páginas",
    ajuste: { kpiDestaque: { receitas: "vs mês passado", veiculo: "Gasto do mês" } },
    operacao: { tipo: "destaque", pagina: "despesas", chave: "Média (3 meses)" },
    esperado: {
      pacote: {
        "cfg/kpiDestaque": {
          receitas: "vs mês passado",
          veiculo: "Gasto do mês",
          despesas: "Média (3 meses)",
        },
      },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Destaque: trocar a escolha da mesma página",
    ajuste: { kpiDestaque: { veiculo: "Gasto do mês" } },
    operacao: { tipo: "destaque", pagina: "veiculo", chave: "Abastecimentos" },
    esperado: {
      pacote: { "cfg/kpiDestaque": { veiculo: "Abastecimentos" } },
      aviso: null,
      desfazer: false,
    },
  },
  {
    nome: "Destaque: uma página que não existe (x) recusa-se",
    operacao: { tipo: "destaque", pagina: "x", chave: "Total do mês" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
  {
    nome: "Destaque: uma chave que não é dessa página recusa-se",
    operacao: { tipo: "destaque", pagina: "despesas", chave: "Km no mês" },
    esperado: { recusado: INVALIDO },
    forcado: true,
  },
];
