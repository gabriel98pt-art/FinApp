// Prova de paridade do Copiloto LOCAL (fase P7e). Os mesmos casos correm em três sítios e têm de dar
// as MESMAS respostas, byte a byte:
//  - na lógica (`utils/analise/casosCopiloto.test.ts`): `contextoDoCopiloto` + `responderLocal` dão
//    a string escrita aqui e `partirNegrito` dá os segmentos escritos aqui;
//  - na web de verdade (`components/CopilotoParidade.test.tsx`: monta o `CopilotoCard`, pergunta e lê
//    do DOM os segmentos: texto e `<b>`; não se compara o `innerHTML`, que reescreve as entidades);
//  - na app nativa (`movel/ecras/FolhaCopiloto.test.tsx`: os `Text` e o negrito).
//
// Cada resposta está escrita À MÃO, com a conta em comentário, e nunca se obtém chamando as funções
// sob teste. Os segmentos também: `negrito` é o que está entre `<b>` e `</b>`, com as entidades
// (`&lt;`, `&amp;`, `&quot;`) já descodificadas. «Hoje» é 15/07/2026 e o mês visível é julho de 2026,
// salvo indicação em contrário. Valores em cêntimos.
//
// Contas (fictícias):
//  - BASE: receitas de julho 2000,00 + 300,00 (o ajuste «recon» de 9,99 não conta) e de junho
//    2000,00; despesas correntes de julho Mercado 200,00 + 50,00, Lazer 30,00 e a categoria de nome
//    esquisito 80,00; de junho Mercado 180,00, Lazer 30,00, a esquisita 10,00 e Casa 150,00 (no
//    cartão Visa); de maio Mercado 100,00, Lazer 20,00 e a esquisita 10,00; de abril Mercado 120,00
//    e a esquisita 10,00; um pagamento de fatura (não conta); a fixa Renda de 600,00 (Casa, dia 5,
//    paga em maio, junho e julho); a parcela Telemóvel de 900,00 em 3 (junho a agosto, categoria
//    Lazer, a de junho paga); fundos Viagem (alvo 2000,00, juntou 100,00, prazo 31/12/2026) e Carro.
//    Tetos: Mercado 200,00 e a esquisita 50,00.
//  - PLANO: receitas de 2000,00 em junho e em julho, uma despesa de Mercado de 200,00 em cada mês,
//    nada a pagar nos próximos 30 dias e o fundo Viagem (juntou 100,00 de 2000,00, até 31/12/2026).
//    Saldo 4000,00 − 400,00 = 3600,00, sem compromissos: a folga é 3600,00.
//  - PLANO COM TETO: a anterior com um teto de Mercado de 150,00.

import { CONFIG_PADRAO } from "../constants/configPadrao";
import type { ConfigConta, YearMonth } from "../types";
import type { SegmentoTexto } from "../utils/analise/partirNegrito";
import type { AcaoPlano } from "../utils/analise/copilotoPlano";
import type { DadosCopiloto } from "../utils/analise/respostaLocal";

export const HOJE_COPILOTO = "2026-07-15";
export const ESQUISITA = '<img onerror=x> & "';

const cfgBase: ConfigConta = {
  ...CONFIG_PADRAO,
  contasCartoes: ["Conta", "Visa"],
  tipoCartao: { Conta: "debit", Visa: "credit" },
  diaVencimentoFatura: { Visa: 25 },
  diaFechamentoFatura: { Visa: 20 },
  categoriasDespesa: ["Mercado", "Lazer", ESQUISITA, "Casa"],
  fontesReceita: ["Salário", "Freelance"],
  orcamentos: { Mercado: 20000, [ESQUISITA]: 5000 },
};
const veiculoVazio = { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] };

export function contaBase(): DadosCopiloto {
  return {
    cfg: cfgBase,
    receitas: [
      { id: "r1", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Salário" },
      { id: "r2", descricao: "Projeto", valor: 30000, data: "2026-07-10", fonte: "Freelance" },
      { id: "r3", descricao: "Salário", valor: 200000, data: "2026-06-01", fonte: "Salário" },
      {
        id: "r4",
        descricao: "Ajuste",
        valor: 999,
        data: "2026-07-03",
        fonte: "Salário",
        origem: "recon",
      },
    ],
    despesas: [
      { id: "d1", descricao: "Continente", valor: 20000, data: "2026-07-04", categoria: "Mercado" },
      { id: "d2", descricao: "Lidl", valor: 5000, data: "2026-07-11", categoria: "Mercado" },
      { id: "d3", descricao: "Cinema", valor: 3000, data: "2026-07-08", categoria: "Lazer" },
      {
        id: "d4",
        descricao: "Roupa",
        valor: 8000,
        data: "2026-07-12",
        categoria: ESQUISITA,
        contaCartao: "Visa",
      },
      { id: "d5", descricao: "Continente", valor: 18000, data: "2026-06-10", categoria: "Mercado" },
      { id: "d6", descricao: "Cinema", valor: 3000, data: "2026-06-20", categoria: "Lazer" },
      { id: "d7", descricao: "Roupa", valor: 1000, data: "2026-06-05", categoria: ESQUISITA },
      { id: "d8", descricao: "Continente", valor: 10000, data: "2026-05-11", categoria: "Mercado" },
      { id: "d9", descricao: "Cinema", valor: 2000, data: "2026-05-20", categoria: "Lazer" },
      {
        id: "d11",
        descricao: "Acessórios",
        valor: 15000,
        data: "2026-06-12",
        categoria: "Casa",
        contaCartao: "Visa",
      },
      { id: "d12", descricao: "Roupa", valor: 1000, data: "2026-05-06", categoria: ESQUISITA },
      { id: "d13", descricao: "Roupa", valor: 1000, data: "2026-04-06", categoria: ESQUISITA },
      {
        id: "d14",
        descricao: "Continente",
        valor: 12000,
        data: "2026-04-11",
        categoria: "Mercado",
      },
      {
        id: "d10",
        descricao: "Pagamento da fatura",
        valor: 15000,
        data: "2026-07-05",
        categoria: "Cartão de Crédito",
        origem: "fat",
      },
    ],
    despesasFixas: [
      {
        id: "f1",
        descricao: "Renda",
        valor: 60000,
        categoria: "Casa",
        diaVencimento: 5,
        pagoPorMes: { "2026-07": true, "2026-06": true, "2026-05": true },
      },
    ],
    parcelas: [
      {
        id: "p1",
        descricao: "Telemóvel",
        total: 90000,
        numParcelas: 3,
        primeiroMes: "2026-06",
        categoria: "Lazer",
        diaVencimento: 18,
        pagoPorMes: { "2026-06": true },
      },
    ],
    transferencias: [],
    veiculo: veiculoVazio,
    eventos: [],
    fundos: [
      { id: "F1", nome: "Viagem", alvo: 200000, atual: 10000, prazo: "2026-12-31" },
      { id: "F2", nome: "Carro", alvo: 500000, atual: 0 },
    ],
  };
}

export function contaPlano(): DadosCopiloto {
  return {
    cfg: {
      ...CONFIG_PADRAO,
      contasCartoes: ["Conta"],
      tipoCartao: { Conta: "debit" },
      categoriasDespesa: ["Mercado"],
      fontesReceita: ["Salário"],
      orcamentos: {},
      metaPoupanca: 0,
    },
    receitas: [
      { id: "r1", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Salário" },
      { id: "r2", descricao: "Salário", valor: 200000, data: "2026-06-01", fonte: "Salário" },
    ],
    despesas: [
      { id: "d1", descricao: "Continente", valor: 20000, data: "2026-07-05", categoria: "Mercado" },
      { id: "d2", descricao: "Continente", valor: 20000, data: "2026-06-05", categoria: "Mercado" },
    ],
    despesasFixas: [],
    parcelas: [],
    transferencias: [],
    veiculo: veiculoVazio,
    eventos: [],
    fundos: [{ id: "F1", nome: "Viagem", alvo: 200000, atual: 10000, prazo: "2026-12-31" }],
  };
}

export function contaPlanoComTeto(): DadosCopiloto {
  const c = contaPlano();
  return { ...c, cfg: { ...c.cfg, orcamentos: { Mercado: 15000 } } };
}

/** Uma categoria cujo nome tem as letras `&lt;` escritas à letra: o escape do `&` tem de ser
 *  descodificado por último, senão o `&amp;lt;` virava `<` em vez de `&lt;`. */
export const ENTIDADE_LITERAL = "R&lt;D";

/** Conta de uma só despesa, numa categoria de nome `R&lt;D`: receitas de julho 1000,00, despesa de
 *  julho 100,00, nenhum mês anterior. */
export function contaEntidadeLiteral(): DadosCopiloto {
  const c = contaPlano();
  return {
    ...c,
    cfg: { ...c.cfg, categoriasDespesa: [ENTIDADE_LITERAL] },
    receitas: [
      { id: "r1", descricao: "Salário", valor: 100000, data: "2026-07-01", fonte: "Salário" },
    ],
    despesas: [
      {
        id: "d1",
        descricao: "Compra",
        valor: 10000,
        data: "2026-07-05",
        categoria: ENTIDADE_LITERAL,
      },
    ],
    fundos: [],
  };
}

export type ContaDoCaso = "base" | "plano" | "planoComTeto" | "entidadeLiteral";

export function dadosDoCaso(conta: ContaDoCaso): DadosCopiloto {
  return {
    base: contaBase,
    plano: contaPlano,
    planoComTeto: contaPlanoComTeto,
    entidadeLiteral: contaEntidadeLiteral,
  }[conta]();
}

export interface CasoCopiloto {
  nome: string;
  pergunta: string;
  conta: ContaDoCaso;
  /** O mês do seletor; omissão julho de 2026. */
  mesVisivel?: YearMonth;
  /** Quantas perguntas já foram feitas; omissão 0. */
  variante?: number;
  /** O que a conta guarda em `cfg.copiloto`. */
  copiloto?: ConfigConta["copiloto"];
  /** A string da camada 1, escrita à mão. */
  resposta: string;
  /** O que se vê, escrito à mão. */
  segmentos: SegmentoTexto[];
  /** A ação que o botão «Separar» oferece, se houver. */
  acao?: AcaoPlano;
}

const n = (texto: string): SegmentoTexto => ({ texto, negrito: false });
const g = (texto: string): SegmentoTexto => ({ texto, negrito: true });

export const RESPOSTA_DESCONHECIDA =
  "Ainda não sei responder a isso. Pergunte sobre categorias, orçamento, poupança, parcelas, cartões ou peça um resumo do mês.";

export const CASOS_COPILOTO: CasoCopiloto[] = [
  // ---- As 5 sugestões ----
  {
    // Julho: receitas 2000,00 + 300,00 = 2300,00. Despesas: Mercado 250,00 + Lazer 30,00 + a esquisita
    // 80,00 + Renda 600,00 = 960,00 (a parcela de julho ainda não foi paga). Saldo 1340,00. A maior
    // categoria é Casa (a Renda, 600,00). Mercado: média de abril, maio e junho (120,00 + 100,00 +
    // 180,00) / 3 = 133,33; 250,00 está 88% acima (87,5 arredonda para 88).
    nome: "sugestão: resumo do mês",
    pergunta: "resumo do mês",
    conta: "base",
    resposta:
      "Em julho 2026 recebeu <b>€ 2.300,00</b> e gastou <b>€ 960,00</b> — saldo de <b>€ 1.340,00</b>. Maior categoria: <b>Casa</b> (€ 600,00). <b>Mercado</b> está 88% acima da média dos últimos 3 meses.",
    segmentos: [
      n("Em julho 2026 recebeu "),
      g("€ 2.300,00"),
      n(" e gastou "),
      g("€ 960,00"),
      n(" — saldo de "),
      g("€ 1.340,00"),
      n(". Maior categoria: "),
      g("Casa"),
      n(" (€ 600,00). "),
      g("Mercado"),
      n(" está 88% acima da média dos últimos 3 meses."),
    ],
  },
  {
    // A esquisita: 10,00 em abril, maio e junho (média 10,00) e 80,00 em julho: 700% acima. Mercado
    // como no caso anterior. A ordem é a do desvio em euros (Mercado 116,67 contra 70,00).
    nome: "sugestão: o que está pesando? (com a categoria de nome esquisito)",
    pergunta: "o que está pesando?",
    conta: "base",
    resposta:
      "Em julho 2026, face à média dos últimos 3 meses: <b>Mercado</b> 88% acima (€ 250,00 contra € 133,33 de média); <b>&lt;img onerror=x&gt; &amp; &quot;</b> 700% acima (€ 80,00 contra € 10,00 de média).",
    segmentos: [
      n("Em julho 2026, face à média dos últimos 3 meses: "),
      g("Mercado"),
      n(" 88% acima (€ 250,00 contra € 133,33 de média); "),
      g(ESQUISITA),
      n(" 700% acima (€ 80,00 contra € 10,00 de média)."),
    ],
  },
  {
    // Tetos: Mercado 200,00 (gastou 250,00: 125%) e a esquisita 50,00 (gastou 80,00: 160%). Passou
    // dos dois; a lista vem do maior para o menor uso do teto.
    nome: "sugestão: estou dentro do orçamento? (nome esquisito na lista)",
    pergunta: "estou dentro do orçamento?",
    conta: "base",
    resposta:
      "Está a ultrapassar o orçamento em julho 2026 em: <b>&lt;img onerror=x&gt; &amp; &quot;, Mercado</b>.",
    segmentos: [
      n("Está a ultrapassar o orçamento em julho 2026 em: "),
      g(`${ESQUISITA}, Mercado`),
      n("."),
    ],
  },
  {
    // 2300,00 − 960,00 = 1340,00.
    nome: "sugestão: qual meu saldo?",
    pergunta: "qual meu saldo?",
    conta: "base",
    resposta: "O saldo de julho 2026 é <b>€ 1.340,00</b> (receitas menos despesas).",
    segmentos: [n("O saldo de julho 2026 é "), g("€ 1.340,00"), n(" (receitas menos despesas).")],
  },
  {
    // Nada a pagar em 30 dias, nenhum teto, nada acima do costume: o passo mais urgente é o fundo.
    // Viagem: faltam 1900,00 em 6 meses (julho a dezembro): 316,66... arredonda para cima, 316,67.
    // Cabe na folga de 3600,00, por isso há ação.
    nome: "sugestão: o que eu devo fazer? (o plano traz a ação de separar)",
    pergunta: "o que eu devo fazer?",
    conta: "plano",
    resposta:
      "<b>Separar para Viagem</b>. Faltam 6 mês(es) para o prazo de Viagem. (Já guardado: € 100,00, Alvo: € 2.000,00)",
    segmentos: [
      g("Separar para Viagem"),
      n(". Faltam 6 mês(es) para o prazo de Viagem. (Já guardado: € 100,00, Alvo: € 2.000,00)"),
    ],
    acao: { tipo: "contribuirFundo", fundoId: "F1", nomeFundo: "Viagem", valor: 31667 },
  },
  // ---- Outras perguntas ----
  {
    // Com um teto de Mercado de 150,00, gastou 200,00: passou 33%. O passo do teto vem antes do
    // fundo e não traz ação.
    nome: "plano sem ação: o teto estourado vem antes do fundo",
    pergunta: "o que eu devo fazer?",
    conta: "planoComTeto",
    resposta:
      "<b>Travar Mercado até ao fim do mês</b>. Já passou o teto de Mercado em 33%. (Teto do mês: € 150,00, Já gasto: € 200,00)",
    segmentos: [
      g("Travar Mercado até ao fim do mês"),
      n(". Já passou o teto de Mercado em 33%. (Teto do mês: € 150,00, Já gasto: € 200,00)"),
    ],
  },
  {
    // Mercado em julho: 200,00 + 50,00 = 250,00; 250,00 / 960,00 = 26%.
    nome: "quanto gastei em mercado",
    pergunta: "quanto gastei em mercado?",
    conta: "base",
    resposta:
      "Gastou <b>€ 250,00</b> em <b>Mercado</b> em julho 2026 — 26% do total de despesas do mês.",
    segmentos: [
      n("Gastou "),
      g("€ 250,00"),
      n(" em "),
      g("Mercado"),
      n(" em julho 2026 — 26% do total de despesas do mês."),
    ],
  },
  {
    // A mesma pergunta com a variante 1: a segunda frase.
    nome: "variante 1: a segunda frase da mesma pergunta",
    pergunta: "quanto gastei em mercado?",
    conta: "base",
    variante: 1,
    resposta: "<b>Mercado</b> levou <b>€ 250,00</b> em julho 2026, 26% de tudo o que saiu no mês.",
    segmentos: [
      g("Mercado"),
      n(" levou "),
      g("€ 250,00"),
      n(" em julho 2026, 26% de tudo o que saiu no mês."),
    ],
  },
  {
    // Junho: Mercado 180,00 + Lazer 30,00 + a esquisita 10,00 + Casa 150,00 (no Visa) + Renda
    // 600,00 + a parcela paga de 300,00 = 1270,00.
    nome: "mês passado",
    pergunta: "quanto gastei no mês passado?",
    conta: "base",
    resposta: "Gastou <b>€ 1.270,00</b> em junho 2026.",
    segmentos: [n("Gastou "), g("€ 1.270,00"), n(" em junho 2026.")],
  },
  {
    // Com o seletor em junho, «mês passado» é maio: Mercado 100,00 + Lazer 20,00 + a esquisita
    // 10,00 + Renda 600,00 = 730,00.
    nome: "mês passado ancorado no mês visível (junho)",
    pergunta: "quanto gastei no mês passado?",
    conta: "base",
    mesVisivel: "2026-06",
    resposta: "Gastou <b>€ 730,00</b> em maio 2026.",
    segmentos: [n("Gastou "), g("€ 730,00"), n(" em maio 2026.")],
  },
  {
    // Junho: recebeu 2000,00, gastou 1270,00, saldo 730,00; Casa 750,00 (150,00 + Renda 600,00). A
    // Renda não tem data de início, por isso conta em todos os meses anteriores: Casa tem 600,00 em
    // cada um dos 6 meses da média (dezembro a maio) e 750,00 é 25% acima.
    nome: "o mês visível é junho (e não o de hoje)",
    pergunta: "resumo do mês",
    conta: "base",
    mesVisivel: "2026-06",
    resposta:
      "Em junho 2026 recebeu <b>€ 2.000,00</b> e gastou <b>€ 1.270,00</b> — saldo de <b>€ 730,00</b>. Maior categoria: <b>Casa</b> (€ 750,00). <b>Casa</b> está 25% acima da média dos últimos 6 meses.",
    segmentos: [
      n("Em junho 2026 recebeu "),
      g("€ 2.000,00"),
      n(" e gastou "),
      g("€ 1.270,00"),
      n(" — saldo de "),
      g("€ 730,00"),
      n(". Maior categoria: "),
      g("Casa"),
      n(" (€ 750,00). "),
      g("Casa"),
      n(" está 25% acima da média dos últimos 6 meses."),
    ],
  },
  {
    // Telemóvel: 900,00 em 3 de 300,00; a de junho está paga, faltam 2 (julho e agosto): 600,00.
    nome: "uma parcela pelo nome",
    pergunta: "quanto falta do telemóvel?",
    conta: "base",
    resposta:
      "Faltam <b>2</b> parcela(s) de <b>Telemóvel</b>, no total de <b>€ 600,00</b>. Próxima em <b>julho 2026</b>.",
    segmentos: [
      n("Faltam "),
      g("2"),
      n(" parcela(s) de "),
      g("Telemóvel"),
      n(", no total de "),
      g("€ 600,00"),
      n(". Próxima em "),
      g("julho 2026"),
      n("."),
    ],
  },
  {
    nome: "parcelas em aberto",
    pergunta: "tenho parcelas?",
    conta: "base",
    resposta: "Tem <b>2</b> parcela(s) por pagar, no total de <b>€ 600,00</b>.",
    segmentos: [n("Tem "), g("2"), n(" parcela(s) por pagar, no total de "), g("€ 600,00"), n(".")],
  },
  {
    // A fatura de julho do Visa é a dos gastos de junho: 150,00, sem nenhum pagamento. Mais a
    // parcela de julho por pagar.
    nome: "fatura pendente",
    pergunta: "tenho fatura pendente?",
    conta: "base",
    resposta: "Tem 1 parcela(s) e fatura(s) em <b>€ 150,00</b> por pagar/lançar em julho 2026.",
    segmentos: [
      n("Tem 1 parcela(s) e fatura(s) em "),
      g("€ 150,00"),
      n(" por pagar/lançar em julho 2026."),
    ],
  },
  {
    // Viagem: 100,00 de 2000,00 = 5%; faltam 1900,00; de julho a dezembro são 6 meses; 1900,00 / 6 =
    // 316,67 por mês (arredondado para cima).
    nome: "fundo pelo nome",
    pergunta: "falta muito para a viagem?",
    conta: "base",
    resposta:
      "O fundo <b>Viagem</b> está em <b>€ 100,00</b> de <b>€ 2.000,00</b> (5%). Faltam <b>€ 1.900,00</b>. Até <b>dezembro 2026</b> são <b>6</b> mês(es) — dá cerca de <b>€ 316,67</b> por mês.",
    segmentos: [
      n("O fundo "),
      g("Viagem"),
      n(" está em "),
      g("€ 100,00"),
      n(" de "),
      g("€ 2.000,00"),
      n(" (5%). Faltam "),
      g("€ 1.900,00"),
      n(". Até "),
      g("dezembro 2026"),
      n(" são "),
      g("6"),
      n(" mês(es) — dá cerca de "),
      g("€ 316,67"),
      n(" por mês."),
    ],
  },
  {
    // Folga 3600,00: conservador 25% = 900,00; equilibrado 50% = 1800,00 (a meta é 0); acelerar é o
    // maior entre o que o fundo pede (316,67) e o equilibrado, e nunca mais do que a folga: 1800,00.
    nome: "os três cenários",
    pergunta: "quanto posso poupar?",
    conta: "plano",
    resposta:
      "<b>Cenários para este mês</b>: Conservador: € 900,00, Equilibrado: € 1.800,00, Acelerar metas: € 1.800,00.",
    segmentos: [
      g("Cenários para este mês"),
      n(": Conservador: € 900,00, Equilibrado: € 1.800,00, Acelerar metas: € 1.800,00."),
    ],
  },
  // ---- Perguntas que apanham mais de uma camada: a ordem da cascata (camada 1, depois o plano, depois
  // os cenários) decide qual resposta se vê. Trocá-la tem de falhar nestes três casos. ----
  {
    // Conta do plano: receitas de julho 2000,00 menos a despesa de 200,00 = saldo 1800,00. A pergunta
    // também pede o plano, mas a camada 1 responde primeiro e, por isso, não há ação de separar.
    nome: "cascata: o saldo (camada 1) vem antes do plano e não traz ação",
    pergunta: "qual meu saldo e o que devo fazer?",
    conta: "plano",
    resposta: "O saldo de julho 2026 é <b>€ 1.800,00</b> (receitas menos despesas).",
    segmentos: [n("O saldo de julho 2026 é "), g("€ 1.800,00"), n(" (receitas menos despesas).")],
  },
  {
    // Viagem: 100,00 de 2000,00 = 5%; faltam 1900,00; 6 meses (julho a dezembro); 1900,00 / 6 =
    // 316,67. A pergunta também pede cenários de poupança, mas o fundo (camada 1) responde primeiro.
    nome: "cascata: o fundo (camada 1) vem antes dos cenários",
    pergunta: "quanto devo poupar para a viagem?",
    conta: "plano",
    resposta:
      "O fundo <b>Viagem</b> está em <b>€ 100,00</b> de <b>€ 2.000,00</b> (5%). Faltam <b>€ 1.900,00</b>. Até <b>dezembro 2026</b> são <b>6</b> mês(es) — dá cerca de <b>€ 316,67</b> por mês.",
    segmentos: [
      n("O fundo "),
      g("Viagem"),
      n(" está em "),
      g("€ 100,00"),
      n(" de "),
      g("€ 2.000,00"),
      n(" (5%). Faltam "),
      g("€ 1.900,00"),
      n(". Até "),
      g("dezembro 2026"),
      n(" são "),
      g("6"),
      n(" mês(es) — dá cerca de "),
      g("€ 316,67"),
      n(" por mês."),
    ],
  },
  {
    // A camada 1 não sabe; o plano e os cenários sabem os dois. O plano vem primeiro e traz a ação
    // (a mesma conta do caso «o que eu devo fazer?»: Viagem, 316,67 por mês); os cenários não se veem.
    nome: "cascata: o plano vem antes dos cenários e traz a ação",
    pergunta: "o que devo fazer? quanto posso poupar?",
    conta: "plano",
    resposta:
      "<b>Separar para Viagem</b>. Faltam 6 mês(es) para o prazo de Viagem. (Já guardado: € 100,00, Alvo: € 2.000,00)",
    segmentos: [
      g("Separar para Viagem"),
      n(". Faltam 6 mês(es) para o prazo de Viagem. (Já guardado: € 100,00, Alvo: € 2.000,00)"),
    ],
    acao: { tipo: "contribuirFundo", fundoId: "F1", nomeFundo: "Viagem", valor: 31667 },
  },
  {
    // Receitas 1000,00, despesas 100,00 (só a categoria R&lt;D), saldo 900,00. Sem meses anteriores
    // não há média, por isso a frase acaba na maior categoria. O nome leva as letras `&lt;` à letra:
    // escapado dá `R&amp;lt;D` e lê-se `R&lt;D` (descodificar o `&amp;` primeiro dava `R<D`).
    nome: "categoria com &lt; à letra no nome (ordem de descodificação das entidades)",
    pergunta: "resumo do mês",
    conta: "entidadeLiteral",
    resposta:
      "Em julho 2026 recebeu <b>€ 1.000,00</b> e gastou <b>€ 100,00</b> — saldo de <b>€ 900,00</b>. Maior categoria: <b>R&amp;lt;D</b> (€ 100,00).",
    segmentos: [
      n("Em julho 2026 recebeu "),
      g("€ 1.000,00"),
      n(" e gastou "),
      g("€ 100,00"),
      n(" — saldo de "),
      g("€ 900,00"),
      n(". Maior categoria: "),
      g(ENTIDADE_LITERAL),
      n(" (€ 100,00)."),
    ],
  },
  {
    // O nome «R&D Silva»: só a primeira palavra, escapada (`R&amp;D`) e descodificada ao ler. O tom
    // acolhedor tem uma só frase para o saldo.
    nome: "vocativo com nome (e um & escapado)",
    pergunta: "qual meu saldo?",
    conta: "base",
    copiloto: { nome: "R&D Silva", tom: "acolhedor" },
    resposta:
      "R&amp;D, o seu saldo em julho 2026 está em <b>€ 1.340,00</b>, já descontadas as despesas.",
    segmentos: [
      n("R&D, o seu saldo em julho 2026 está em "),
      g("€ 1.340,00"),
      n(", já descontadas as despesas."),
    ],
  },
  {
    nome: "pergunta que a camada local não sabe (sem IA)",
    pergunta: "qual é a capital de França?",
    conta: "base",
    resposta: RESPOSTA_DESCONHECIDA,
    segmentos: [n(RESPOSTA_DESCONHECIDA)],
  },
];
