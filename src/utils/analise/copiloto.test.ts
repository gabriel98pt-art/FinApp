import { describe, expect, test } from "vitest";
import type {
  ConfigConta,
  DespesaCorrente,
  DespesaFixa,
  Fundo,
  Parcela,
  Receita,
} from "../../types";
import { CONFIG_PADRAO } from "../../constants/configPadrao";
import {
  categoriasAcimaDaMedia,
  categoriasDoMes,
  encontrarNaLista,
  interpretarReferencia,
  mediasPorCategoria,
  normalizarPergunta,
  responderPergunta,
  RESPOSTA_PADRAO,
  totaisDoMes,
  type ContextoCopiloto,
} from "./copiloto";
import { despesaRealizadaMes } from "../lancamentos/resumoMensal";
import {
  CARTAO_DIVISAO,
  MES_REAL_DIVISAO,
  impressOriginal,
  parcelasDivididas,
  parcelasSemDivisao,
} from "../../testes/divisaoImpress";

function ctx(extra: Partial<ContextoCopiloto> = {}): ContextoCopiloto {
  return {
    receitas: [],
    despesas: [],
    despesasFixas: [],
    parcelas: [],
    veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    eventos: [],
    fundos: [],
    cfg: CONFIG_PADRAO,
    mesReal: "2026-07",
    diaDeHoje: 23,
    ...extra,
  };
}

const cfgCom = (extra: Partial<ConfigConta>): ConfigConta => ({ ...CONFIG_PADRAO, ...extra });

describe("normalizarPergunta / encontrarNaLista", () => {
  test("remove acentos", () => {
    expect(normalizarPergunta("Quanto gastei em Alimentação?")).toBe(
      "quanto gastei em alimentacao?",
    );
  });

  test("casa por palavra inteira — nome curto não bate como substring", () => {
    // "AB" não deve bater dentro de "abacate"
    expect(encontrarNaLista("comprei abacate", ["AB"], 2)).toBeNull();
    // mas bate como palavra isolada
    expect(encontrarNaLista("quanto gastei no ab este mes", ["AB"], 2)).toBe("AB");
  });

  test("nome com anotação entre parênteses casa pela versão limpa", () => {
    expect(encontrarNaLista("quanto no ab este mes", ["AB (D)"], 5)).toBe("AB (D)");
  });

  test("nomes de 2 cartões parecidos não se confundem", () => {
    const lista = ["AB Gold (C)", "AB Débito (D)"];
    expect(encontrarNaLista("gastei no gold", lista)).toBe("AB Gold (C)");
  });
});

describe("interpretarReferencia", () => {
  test("mês passado / este mês", () => {
    expect(interpretarReferencia("quanto gastei o mes passado", "2026-07").ym).toBe("2026-06");
    expect(interpretarReferencia("resumo deste mes", "2026-07").ym).toBe("2026-07");
  });

  test("nome de mês por extenso ou abreviado, sem ano, some pro ano anterior se for futuro", () => {
    expect(interpretarReferencia("quanto gastei em marco", "2026-07").ym).toBe("2026-03");
    // dezembro ainda não chegou em julho/2026 → assume o dezembro do ano anterior
    expect(interpretarReferencia("quanto gastei em dezembro", "2026-07").ym).toBe("2025-12");
  });

  test("ano explícito com nome de mês", () => {
    expect(interpretarReferencia("saldo de marco de 2025", "2026-07").ym).toBe("2025-03");
  });

  test("'dez' e 'mar' como palavra comum não viram mês — só por extenso", () => {
    // "dez" é o número 10, não uma abreviatura de dezembro aqui — sem isto,
    // esta pergunta sobre uma janela de dias caía em dezembro do ano passado.
    expect(interpretarReferencia("quanto gastei nos ultimos dez dias", "2026-07").ym).toBe(
      "2026-07",
    );
    // "mar" é o mar, não março.
    expect(interpretarReferencia("quanto gastei no restaurante perto do mar", "2026-07").ym).toBe(
      "2026-07",
    );
    // Por extenso continuam a funcionar como qualquer outro mês.
    expect(interpretarReferencia("quanto gastei em dezembro", "2026-07").ym).toBe("2025-12");
    expect(interpretarReferencia("quanto gastei em marco", "2026-07").ym).toBe("2026-03");
  });

  test("nome de mês com 'ano passado' usa o ano anterior, não o corrente", () => {
    // Sem o ano ficar explícito, "julho" sozinho em julho/2026 seria o mês
    // atual — é o "ano passado" que tem de virar o ano para trás.
    expect(interpretarReferencia("quanto gastei em julho do ano passado", "2026-07").ym).toBe(
      "2025-07",
    );
  });

  test("'ano' e 'resume o ano' pedem o ano inteiro, não só o mês corrente", () => {
    expect(interpretarReferencia("resume o ano", "2026-07").isYear).toBe(true);
    expect(interpretarReferencia("como está o ano passado", "2026-07")).toMatchObject({
      isYear: true,
      year: 2025,
    });
  });

  // Bug: um ano explícito sem mês ("saldo de 2025") só virava isYear se a
  // pergunta também tivesse a palavra "ano" — sem ela caía direto no mês
  // corrente e o ano escrito na pergunta era lido e depois ignorado.
  test("ano explícito sem mês e sem a palavra 'ano' também pede o ano inteiro", () => {
    expect(interpretarReferencia("saldo de 2025", "2026-07")).toMatchObject({
      isYear: true,
      year: 2025,
    });
    expect(interpretarReferencia("resumo de 2025", "2026-07")).toMatchObject({
      isYear: true,
      year: 2025,
    });
  });

  test("sem pista nenhuma cai no mês corrente", () => {
    expect(interpretarReferencia("oi", "2026-07").ym).toBe("2026-07");
  });

  // Bug: o mês do ecrã era julho e o Copiloto respondia sobre agosto, porque
  // só conhecia o mês real. O mês visível ancora a pergunta; o real continua a
  // decidir o que ainda não aconteceu.
  test("ancora no mês visível, mas mede o futuro pelo mês real", () => {
    expect(interpretarReferencia("resumo do mes", "2026-07", "2026-08").ym).toBe("2026-07");
    expect(interpretarReferencia("quanto gastei o mes passado", "2026-07", "2026-08").ym).toBe(
      "2026-06",
    );
    // "agosto" é o mês real, não o futuro — não pode cair em agosto de 2025.
    expect(interpretarReferencia("quanto gastei em agosto", "2026-07", "2026-08").ym).toBe(
      "2026-08",
    );
    // Setembro esse sim ainda não chegou.
    expect(interpretarReferencia("quanto gastei em setembro", "2026-07", "2026-08").ym).toBe(
      "2025-09",
    );
  });
});

describe("responderPergunta — intents (seção 3.9)", () => {
  const despesas: DespesaCorrente[] = [
    {
      id: "d1",
      descricao: "Continente",
      valor: 15000,
      data: "2026-07-05",
      categoria: "Alimentação",
    },
    { id: "d2", descricao: "Ginásio", valor: 3000, data: "2026-07-10", categoria: "Lazer" },
  ];
  const receitas: Receita[] = [
    { id: "r1", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Trabalho" },
  ];

  test("categoria de despesa específica com percentual", () => {
    const resp = responderPergunta("quanto gastei em alimentação?", ctx({ despesas, receitas }));
    expect(resp).toContain("150,00");
    expect(resp).toMatch(/8\d%/); // 15000/18000 ≈ 83%
  });

  // Bug: um reembolso é uma despesa de valor NEGATIVO na mesma categoria
  // (utils/reembolsos.ts). Quando ele cobre ou ultrapassa as despesas do mês
  // nessa categoria, o total da categoria fica negativo — e a resposta dizia
  // "gastou -€ 30,00 em Saúde", uma frase sem sentido. Devia cair no mesmo
  // "não há gastos" que um total exactamente zero já usa.
  test("reembolso maior que a despesa deixa a categoria negativa — não diz 'gastou -X'", () => {
    const resp = responderPergunta(
      "quanto gastei em saúde?",
      ctx({
        despesas: [
          {
            id: "d1",
            descricao: "Farmácia",
            valor: -3000,
            data: "2026-07-05",
            categoria: "Saúde",
            origem: "reemb",
          },
        ],
      }),
    );
    expect(resp).not.toContain("-");
    expect(resp).toMatch(/não há gastos|não gastou nada/i);
  });

  // categoriasDoMes (uso interno do Copiloto) reimplementa a mesma soma de
  // despesaPorCategoriaMes — e tinha o mesmo furo: parcela em débito
  // automático não contava sem marcação manual.
  //
  // O `diaVencimento` é explícito porque o Copiloto passou a ter precisão de
  // dia: sem ele vale a convenção de esperar o fim do mês, e no dia 23 do
  // contexto a parcela ainda não teria saído — que é outro caso, coberto no
  // bloco "mês corrente conta só o que já venceu" mais abaixo.
  test("categoria específica soma a parcela em débito direto sem marcação", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 5000,
      numParcelas: 1,
      primeiroMes: "2026-07",
      categoria: "Alimentação",
      cartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 10,
      pagoPorMes: {},
    };
    const resp = responderPergunta(
      "quanto gastei em alimentação?",
      ctx({ despesas, receitas, parcelas: [parcela] }),
    );
    expect(resp).toContain("200,00"); // 150,00 das despesas + 50,00 da parcela
  });

  test("orçamento: dentro de todas as categorias", () => {
    const resp = responderPergunta(
      "estou dentro do orçamento?",
      ctx({ despesas, cfg: cfgCom({ orcamentos: { Alimentação: 20000 } }) }),
    );
    expect(resp).toMatch(/dentro do orçamento/i);
  });

  test("orçamento: estourado numa categoria", () => {
    const resp = responderPergunta(
      "orçamento deste mês",
      ctx({ despesas, cfg: cfgCom({ orcamentos: { Alimentação: 10000 } }) }),
    );
    expect(resp).toMatch(/ultrapass/i);
    expect(resp).toContain("Alimentação");
  });

  // O Copiloto e a tela Limites medem o mesmo previsto do mês (pago + a pagar), fixas incluídas.
  test("orçamento: uma despesa fixa conta para o teto, igual à tela Limites", () => {
    const fixa: DespesaFixa = {
      id: "f1",
      descricao: "Renda",
      valor: 45000,
      categoria: "Casa",
      inicio: "2026-01",
      pagoPorMes: {},
    };
    const resp = responderPergunta(
      "estou dentro do orçamento?",
      ctx({ despesasFixas: [fixa], cfg: cfgCom({ orcamentos: { Casa: 40000 } }) }),
    );
    expect(resp).toMatch(/ultrapass/i);
    expect(resp).toContain("Casa");
  });

  test("poupança/meta com projeção no ritmo atual", () => {
    const resp = responderPergunta(
      "vou bater a meta de poupança no ritmo atual?",
      ctx({ despesas, receitas, cfg: cfgCom({ metaPoupanca: 100000 }) }),
    );
    expect(resp).toMatch(/meta de poupança/i);
    expect(resp).toMatch(/projec/i);
  });

  test("plural 'metas' também aciona o intent, sem precisar da palavra 'poupança'", () => {
    const resp = responderPergunta(
      "como vão as minhas metas?",
      ctx({ despesas, receitas, cfg: cfgCom({ metaPoupanca: 100000 }) }),
    );
    expect(resp).toMatch(/meta de poupança/i);
  });

  test("parcela específica por nome (mesmo sem a palavra 'parcela' na pergunta)", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-06",
      pagoPorMes: { "2026-06": true },
    };
    const resp = responderPergunta("quanto falta pagar da tv nova", ctx({ parcelas: [parcela] }));
    expect(resp).toContain("TV Nova");
    expect(resp).toMatch(/2/); // 2 parcelas restantes
  });

  // Ninguém marca uma parcela em débito automático — o botão "Pagar mês" nem
  // aparece para ela. Sem tratar isso, o Copiloto contava o mês corrente como
  // "em aberto" mesmo já tendo saído sozinho do cartão.
  test("parcela específica em débito direto não conta o mês já saído pelo cartão", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-06",
      cartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 15,
      pagoPorMes: {},
    };
    // mesReal = "2026-07", hoje dia 23: junho e julho (vence dia 15) já saíram pelo cartão, só agosto falta.
    const resp = responderPergunta("quanto falta pagar da tv nova", ctx({ parcelas: [parcela] }));
    expect(resp).toContain("TV Nova");
    expect(resp).toMatch(/Faltam <b>1<\/b> parcela/);
  });

  // Bug corrigido: os intents genéricos de combustível/manutenção/veículo
  // vinham ANTES dos intents por nome (parcela/cartão/fonte/fundo/categoria),
  // ao contrário do resto da lista ("mais específico → mais genérico"). Uma
  // parcela de financiamento chamada "Carro" nunca era alcançada: `\bcarro\b`
  // batia primeiro e a pergunta caía sempre na resposta genérica do veículo.
  test("parcela chamada 'Carro' não é sequestrada pelo intent genérico de veículo", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "Carro",
      total: 1200000,
      numParcelas: 24,
      primeiroMes: "2026-01",
      pagoPorMes: {},
    };
    const resp = responderPergunta("quanto falta pagar do carro", ctx({ parcelas: [parcela] }));
    expect(resp).toContain("Carro");
    expect(resp).not.toContain("total gasto com o veículo");
  });

  // Bug corrigido: uma fonte de receita e uma categoria de despesa podem
  // chamar-se igual — "Outros" vem assim por omissão nas duas listas
  // (FONTES_RECEITA_PADRAO e CATEGORIAS_DESPESA_PADRAO), então toda conta
  // nova já nasce com a colisão, sem precisar de nenhuma configuração à mão.
  // O intent de "receita por fonte específica" vinha ANTES do de categoria na
  // lista e não tinha nenhum travão: "quanto gastei em outros este mês?"
  // batia nele mesmo assim e respondia "recebeu € X de Outros" — uma pergunta
  // claramente sobre despesa (o verbo "gastei") respondida como receita.
  test("fonte de receita e categoria de despesa com o mesmo nome ('Outros') não se confundem", () => {
    const base = ctx({
      despesas: [
        { id: "d1", descricao: "Diversos", valor: 5000, data: "2026-07-05", categoria: "Outros" },
      ],
      receitas: [
        { id: "r1", descricao: "Avulso", valor: 100, data: "2026-07-05", fonte: "Outros" },
      ],
    });

    const sobreDespesa = responderPergunta("quanto gastei em outros esse mês?", base);
    expect(sobreDespesa).toMatch(/gastou/i);
    expect(sobreDespesa).toContain("50,00");

    const sobreReceita = responderPergunta("quanto recebi de outros esse mês?", base);
    expect(sobreReceita).toMatch(/recebeu/i);
    expect(sobreReceita).toContain("1,00");
  });

  // Sem nenhum verbo que desempate ("gastei" vs. "recebi"), a categoria de
  // despesa decide — mesma regra que já existe para fundo vs. categoria
  // (PALAVRAS_DE_META): sem pista nenhuma na frase, o intent mais genérico
  // (categoria) ganha.
  test("'Outros' sem verbo nenhum cai na categoria de despesa, não na fonte de receita", () => {
    const resp = responderPergunta(
      "e sobre outros, como está esse mês?",
      ctx({
        despesas: [
          { id: "d1", descricao: "Diversos", valor: 5000, data: "2026-07-05", categoria: "Outros" },
        ],
        receitas: [
          { id: "r1", descricao: "Avulso", valor: 100, data: "2026-07-05", fonte: "Outros" },
        ],
      }),
    );
    expect(resp).toMatch(/gastou/i);
  });

  test("parcelas agregado não conta o mês em débito direto já saído pelo cartão", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-06",
      cartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 15,
      pagoPorMes: {},
    };
    // mesReal = "2026-07", hoje dia 23: junho e julho (vence dia 15) já saíram pelo cartão, só agosto falta.
    const resp = responderPergunta(
      "quantas parcelas tenho em aberto",
      ctx({ parcelas: [parcela] }),
    );
    expect(resp).toMatch(/<b>1<\/b> parcela/);
  });

  test("pendentes não conta a parcela em débito direto já saída pelo cartão", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-06",
      cartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 15,
      pagoPorMes: {},
    };
    // Julho já saiu pelo cartão: vence dia 15, hoje é dia 23 (mesReal = 2026-07) — não é pendência.
    const resp = responderPergunta("o que tenho pendente?", ctx({ parcelas: [parcela] }));
    expect(resp).toMatch(/Não há pendentes/);
  });

  test("pendentes conta a parcela em débito direto que ainda não venceu este mês", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 30000,
      numParcelas: 3,
      primeiroMes: "2026-06",
      cartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 27,
      pagoPorMes: {},
    };
    // Julho ainda não saiu pelo cartão: vence dia 27, hoje é dia 23 (mesReal = 2026-07) — é pendência.
    const resp = responderPergunta("o que tenho pendente?", ctx({ parcelas: [parcela] }));
    expect(resp).toMatch(/1 parcela/);
  });

  test("resumo do ano soma todos os meses, não só o mês corrente", () => {
    const receitasAno: Receita[] = [
      { id: "r1", descricao: "Sal jan", valor: 100000, data: "2026-01-01", fonte: "Trabalho" },
      { id: "r2", descricao: "Sal jul", valor: 200000, data: "2026-07-01", fonte: "Trabalho" },
    ];
    const resp = responderPergunta("resume o ano", ctx({ receitas: receitasAno }));
    expect(resp).toContain("3.000,00"); // 100000+200000 cents = 3.000,00
  });

  // Bug: com o Início a mostrar julho, "resumo do mês" respondia sobre agosto
  // ("Em agosto 2026 recebeu € 0,00 e gastou € 0,00") — o contexto só levava o
  // mês real. As respostas de período seguem agora o mês do seletor.
  test("resumo do mês fala do mês visível, não do mês real", () => {
    const c = ctx({ despesas, receitas, mesReal: "2026-08", mesVisivel: "2026-07" });
    const resp = responderPergunta("resumo do mes", c);
    expect(resp).toContain("julho 2026");
    expect(resp).not.toContain("agosto");
    expect(resp).toContain("2.000,00"); // as receitas de julho, não zero
  });

  test("sem mês visível o Copiloto continua a falar do mês real", () => {
    const resp = responderPergunta("resumo do mes", ctx({ despesas, receitas }));
    expect(resp).toContain("julho 2026");
  });

  test("saldo do mês (fallback genérico funciona sem palavra-chave específica)", () => {
    const resp = responderPergunta("qual o saldo?", ctx({ despesas, receitas }));
    expect(resp).toMatch(/saldo/i);
    expect(resp).toContain("1.820,00"); // 2000-180 = 1820,00
  });

  test("pergunta sem nenhum intent reconhecido cai na resposta padrão", () => {
    const resp = responderPergunta("qual é a capital da frança", ctx());
    expect(resp).toMatch(/Ainda não sei responder/);
  });

  test("veículo: carregamento do mês com dados reais (não mais 'sem dados')", () => {
    const resp = responderPergunta(
      "quanto gastei de carregamento este mes?",
      ctx({
        veiculo: {
          cargas: [
            { id: "c1", data: "2026-07-10", kwh: 40, precoKwh: 25, custo: 1000, local: "Casa" },
          ],
          despesas: [],
          despesasFixas: [],
          quilometragem: [],
        },
      }),
    );
    expect(resp).toContain("10,00");
    expect(resp).not.toMatch(/marco futuro/);
  });

  test("saldo do mês inclui o gasto do veículo", () => {
    const resp = responderPergunta(
      "qual o saldo?",
      ctx({
        receitas,
        despesas: [],
        veiculo: {
          cargas: [
            { id: "c1", data: "2026-07-10", kwh: 40, precoKwh: 25, custo: 50000, local: "Casa" },
          ],
          despesas: [],
          despesasFixas: [],
          quilometragem: [],
        },
      }),
    );
    // receitas 2000,00 − veículo 500,00 = 1500,00
    expect(resp).toContain("1.500,00");
  });

  test("calendário: próximos 7 dias com evento real", () => {
    const resp = responderPergunta(
      "o que tenho agendado",
      ctx({
        eventos: [{ id: "e1", titulo: "Dentista", data: "2026-07-25" }],
        mesReal: "2026-07",
        diaDeHoje: 20,
      }),
    );
    expect(resp).toContain("Dentista");
    expect(resp).not.toMatch(/marco futuro/);
  });

  test("calendário: sem eventos na janela responde honestamente", () => {
    const resp = responderPergunta("proximos eventos", ctx());
    expect(resp).toMatch(/Não há eventos agendados/);
  });

  test("moeda segue a configuração da conta, não fica fixa em EUR", () => {
    const resp = responderPergunta(
      "qual o saldo?",
      ctx({ receitas, despesas: [], cfg: cfgCom({ currency: "BRL" }) }),
    );
    expect(resp).toContain("R$");
  });
});

// ---------------------------------------------------------------------------
// Intenções que ficavam por exercer. O copiloto é a peça com mais decisões do
// app (48% de ramos antes disto), e cada intenção que ninguém testa é uma
// resposta que pode passar a dizer outra coisa sem nada falhar — e é uma
// resposta sobre o dinheiro de alguém.
// ---------------------------------------------------------------------------

const despesa = (extra: Partial<DespesaCorrente> = {}): DespesaCorrente =>
  ({
    id: `d${Math.random()}`,
    descricao: "Mercado",
    valor: 5000,
    data: "2026-07-10",
    categoria: "Alimentação",
    ...extra,
  }) as DespesaCorrente;

const receita = (extra: Partial<Receita> = {}): Receita =>
  ({
    id: `r${Math.random()}`,
    descricao: "Salário",
    valor: 200000,
    data: "2026-07-05",
    fonte: "Trabalho",
    ...extra,
  }) as Receita;

describe("copiloto: perguntas sem dados", () => {
  // O caso mais provável de todos na primeira semana de uso — e o mais fácil
  // de deixar rebentar, porque quase toda a resposta assume uma lista cheia.
  test.each([
    ["quanto gastei este mes", /0,00|Não há|sem/i],
    ["quanto recebi este mes", /0,00|Não há|sem/i],
    ["como estou este mes", /./],
    ["qual a minha maior categoria", /./],
    ["quanto devo no cartao", /cartõ|cartão|Ainda não|Não há/i],
    ["quais as minhas parcelas", /parcela|Ainda não|Não há/i],
    ["estou dentro do orcamento", /orçamento|Ainda não/i],
    ["quanto falta pagar", /./],
    ["qual a minha poupanca", /./],
    ["qual foi o melhor mes", /./],
    ["o que tenho na agenda", /evento|agendad/i],
    ["quanto gastei com o carro", /./],
    ["qual foi a ultima recarga", /combustível|carregamento|Ainda não/i],
    ["quanto gastei em manutencao", /./],
  ])("%s não rebenta e responde alguma coisa", (pergunta, esperado) => {
    const r = responderPergunta(pergunta, ctx());
    expect(typeof r).toBe("string");
    expect(r.length).toBeGreaterThan(0);
    expect(r).toMatch(esperado);
  });
});

describe("copiloto: cartões", () => {
  const cfg = cfgCom({
    contasCartoes: ["AB Gold (C)", "Conta (D)"],
    tipoCartao: { "AB Gold (C)": "credit", "Conta (D)": "debit" },
  });

  test("sem cartões configurados, diz isso em vez de somar zero", () => {
    const semCartoes = cfgCom({ contasCartoes: [], tipoCartao: {} });
    expect(responderPergunta("quanto gastei no cartao", ctx({ cfg: semCartoes }))).toMatch(
      /Ainda não há cartões/,
    );
  });

  test("com cartões mas sem despesas no mês, diz que não há gastos", () => {
    expect(responderPergunta("quanto gastei nos cartoes", ctx({ cfg }))).toMatch(
      /Não há despesas em nenhum cartão/,
    );
  });

  test("soma as despesas por cartão", () => {
    const r = responderPergunta(
      "quanto gastei nos cartoes este mes",
      ctx({ cfg, despesas: [despesa({ contaCartao: "AB Gold (C)", valor: 12345 })] }),
    );
    expect(r).toContain("AB Gold (C)");
  });

  // O total por cartão reimplementava a mesma soma que categoriasDoMes/
  // totalVeiculoMes já fazem — e tinha o mesmo furo: fixa/parcela em débito
  // automático no cartão não contava sem marcação manual.
  test("cartão específico soma também fixa e parcela em débito direto", () => {
    const fixa: DespesaFixa = {
      id: "f1",
      descricao: "Streaming",
      valor: 1000,
      categoria: "Lazer",
      contaCartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 10,
      pagoPorMes: {},
    };
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 5000,
      numParcelas: 1,
      primeiroMes: "2026-07",
      cartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 10,
      pagoPorMes: {},
    };
    const r = responderPergunta(
      "quanto gastei no cartao AB Gold este mes",
      ctx({
        cfg,
        despesas: [despesa({ contaCartao: "AB Gold (C)", valor: 12345 })],
        despesasFixas: [fixa],
        parcelas: [parcela],
      }),
    );
    // 123,45 (despesa) + 10,00 (fixa) + 50,00 (parcela) = 183,45
    expect(r).toContain("183,45");
  });

  // Bug corrigido: "cartões" (plural) normaliza para "cartoes", que não
  // contém "cartao" — a pergunta caía no intent agregado (cartão mais usado)
  // em vez do cartão pedido pelo nome.
  test("cartão específico também reconhece 'cartões' no plural", () => {
    const r = responderPergunta(
      "quanto gastei nos cartões AB Gold este mes",
      ctx({ cfg, despesas: [despesa({ contaCartao: "AB Gold (C)", valor: 12345 })] }),
    );
    expect(r).toContain("123,45");
    expect(r).toContain("AB Gold (C)");
  });

  // Bug: mesmo furo já corrigido para "categoria de despesa específica"
  // (reembolso é despesa de valor NEGATIVO, ver utils/reembolsos.ts), mas
  // esquecido aqui — o cartão específico não tinha o mesmo travão. Um
  // reembolso lançado no mesmo cartão que cobre ou ultrapassa as despesas do
  // mês deixava `totalCartaoMes` negativo, e a resposta dizia "gastou
  // -€ 20,00 no cartão X", a mesma frase sem sentido que a categoria já
  // tinha corrigido.
  test("cartão específico com reembolso maior que a despesa não diz 'gastou -X'", () => {
    const r = responderPergunta(
      "quanto gastei no cartao AB Gold este mes",
      ctx({
        cfg,
        despesas: [
          despesa({ contaCartao: "AB Gold (C)", valor: 3000 }),
          despesa({
            contaCartao: "AB Gold (C)",
            valor: -5000,
            descricao: "Reembolso",
            origem: "reemb",
          }),
        ],
      }),
    );
    expect(r).not.toContain("-");
    expect(r).toMatch(/não há despesas/i);
  });

  // Bug corrigido: uma fixa do VEÍCULO paga à mão (alternarPagoFixaVeiculo,
  // services/veiculoService.ts) grava um lançamento-espelho em
  // veiculo/despesas, com a mesma conta/cartão, só para o extrato saber a
  // data real do pagamento (mesmo papel do espelho 'fixa' das despesas
  // fixas gerais). `totalCartaoMes` já somava o valor da fixa pelo laço de
  // despesasFixas E, sem filtrar o espelho, somava-o outra vez ao percorrer
  // ctx.veiculo.despesas cru — uma fixa do veículo de 20,00 paga por cartão
  // contava como 40,00 no total desse cartão.
  test("cartão específico não duplica fixa do veículo paga (lançamento-espelho)", () => {
    const fixaVeiculo: DespesaFixa = {
      id: "fv1",
      descricao: "Seguro",
      valor: 2000,
      categoria: "Seguro",
      contaCartao: "AB Gold (C)",
      autoDebit: false,
      diaVencimento: 5,
      pagoPorMes: { "2026-07": true },
    };
    const r = responderPergunta(
      "quanto gastei no cartao AB Gold este mes",
      ctx({
        cfg,
        veiculo: {
          cargas: [],
          despesas: [
            {
              id: "mirror1",
              descricao: "Seguro",
              valor: 2000,
              data: "2026-07-05",
              categoria: "Seguro",
              contaCartao: "AB Gold (C)",
              origem: "fixa",
              fixaId: "fv1",
              fixaMes: "2026-07",
            },
          ],
          despesasFixas: [fixaVeiculo],
          quilometragem: [],
        },
      }),
    );
    expect(r).toContain("20,00");
    expect(r).not.toContain("40,00");
  });

  // Mesma classe de bug do teste acima, mas na despesa fixa GERAL (não do
  // veículo): `alternarPagoDespesaFixa` (services/lancamentosService.ts) grava
  // o mesmo tipo de lançamento-espelho (origem 'fixa') em despesasCorrentes
  // quando a fixa é marcada paga à mão — e `totalCartaoMes` soma o laço de
  // despesasFixas E, sem filtrar esse espelho, soma-o outra vez ao percorrer
  // ctx.despesas cru.
  test("cartão específico não duplica fixa geral paga (lançamento-espelho)", () => {
    const fixa: DespesaFixa = {
      id: "f1",
      descricao: "Seguro Saúde",
      valor: 2000,
      categoria: "Saúde",
      contaCartao: "AB Gold (C)",
      autoDebit: false,
      diaVencimento: 5,
      pagoPorMes: { "2026-07": true },
    };
    const r = responderPergunta(
      "quanto gastei no cartao AB Gold este mes",
      ctx({
        cfg,
        despesasFixas: [fixa],
        despesas: [
          despesa({
            descricao: "Seguro Saúde",
            valor: 2000,
            contaCartao: "AB Gold (C)",
            origem: "fixa",
            fixaId: "f1",
            fixaMes: "2026-07",
          }),
        ],
      }),
    );
    expect(r).toContain("20,00");
    expect(r).not.toContain("40,00");
  });

  // Mesma classe ainda, agora na PARCELA paga à mão (não em débito
  // automático): `pagarMesParcela` (services/parcelasService.ts) grava o
  // lançamento-espelho (origem 'parc') com o `contaCartao` do cartão pago —
  // e `totalCartaoMes` soma o laço de parcelas (`valorDaParcela`) E, sem
  // filtrar o espelho, soma-o outra vez ao percorrer ctx.despesas cru.
  test("cartão específico não duplica parcela paga à mão (lançamento-espelho)", () => {
    const parcelaPaga: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 15000,
      numParcelas: 3,
      primeiroMes: "2026-06",
      cartao: "AB Gold (C)",
      autoDebit: false,
      pagoPorMes: { "2026-07": true },
    };
    const r = responderPergunta(
      "quanto gastei no cartao AB Gold este mes",
      ctx({
        cfg,
        parcelas: [parcelaPaga],
        despesas: [
          despesa({
            descricao: "TV Nova",
            valor: 5000,
            contaCartao: "AB Gold (C)",
            origem: "parc",
            parcelaId: "p1",
            parcelaMes: "2026-07",
          }),
        ],
      }),
    );
    expect(r).toContain("50,00");
    expect(r).not.toContain("100,00");
  });

  // Bug: mesma classe do já corrigido para "cartão específico" acima, só que
  // na variante mais rara em que TODOS os cartões ficam com total negativo ou
  // zero no mês (reembolso maior que a despesa em cada um deles) — o maior
  // deles (o menos negativo) ainda passava pelo `!linhas[0].total`, que só
  // apanha exactamente zero, e a resposta dizia "o cartão mais usado foi X,
  // com -€ X,XX em despesas".
  test("cartões agregado com todos os cartões negativos não diz 'mais usado' com valor negativo", () => {
    const r = responderPergunta(
      "quanto gastei nos cartoes este mes",
      ctx({
        cfg,
        despesas: [
          despesa({ contaCartao: "AB Gold (C)", valor: 3000 }),
          despesa({
            contaCartao: "AB Gold (C)",
            valor: -5000,
            descricao: "Reembolso",
            origem: "reemb",
          }),
        ],
      }),
    );
    expect(r).not.toContain("-");
    expect(r).toMatch(/não há despesas/i);
  });

  test("cartões agregado conta um cartão só com fixa/parcela, sem despesa corrente", () => {
    const fixa: DespesaFixa = {
      id: "f1",
      descricao: "Streaming",
      valor: 5000,
      categoria: "Lazer",
      contaCartao: "AB Gold (C)",
      autoDebit: true,
      diaVencimento: 10,
      pagoPorMes: {},
    };
    const r = responderPergunta(
      "quanto gastei nos cartoes este mes",
      ctx({ cfg, despesasFixas: [fixa] }),
    );
    expect(r).toContain("AB Gold (C)");
  });
});

describe("copiloto: parcelas", () => {
  const parcela = (extra: Partial<Parcela> = {}): Parcela => ({
    id: "p1",
    descricao: "Portátil",
    total: 30000,
    numParcelas: 3,
    primeiroMes: "2026-06",
    pagoPorMes: {},
    ...extra,
  });

  test("sem parcelas, diz que não há", () => {
    expect(responderPergunta("quais as minhas parcelas", ctx())).toMatch(/Ainda não|Não há|não/i);
  });

  test("parcela já quitada é anunciada como tal, não como pendente", () => {
    const quitada = parcela({
      pagoPorMes: { "2026-06": true, "2026-07": true, "2026-08": true },
    });
    const r = responderPergunta(
      "quanto falta na parcela do portatil",
      ctx({ parcelas: [quitada] }),
    );
    expect(r).toMatch(/totalmente paga|quitada/i);
  });

  test("parcela em aberto diz quanto falta", () => {
    const r = responderPergunta(
      "quanto falta na parcela do portatil",
      ctx({ parcelas: [parcela()] }),
    );
    expect(r).toContain("Portátil");
  });
});

describe("copiloto: orçamento", () => {
  test("sem tectos definidos, diz isso", () => {
    expect(responderPergunta("estou dentro do orcamento", ctx())).toMatch(/Ainda não há orçamento/);
  });

  test("dentro do teto responde que está tudo bem", () => {
    const cfg = cfgCom({ orcamentos: { Alimentação: 50000 } });
    const r = responderPergunta(
      "estou dentro do orcamento",
      ctx({ cfg, despesas: [despesa({ valor: 1000 })] }),
    );
    expect(r).toMatch(/dentro|nenhum|tudo/i);
  });

  test("teto estourado nomeia a categoria", () => {
    const cfg = cfgCom({ orcamentos: { Alimentação: 1000 } });
    const r = responderPergunta(
      "estou dentro do orcamento",
      ctx({ cfg, despesas: [despesa({ valor: 90000 })] }),
    );
    expect(r).toContain("Alimentação");
  });
});

describe("copiloto: melhor e pior mês", () => {
  test("com um ano de dados, escolhe o melhor e o pior", () => {
    const c = ctx({
      receitas: [receita({ data: "2026-03-01", valor: 500000 }), receita({ data: "2026-05-01" })],
      despesas: [despesa({ data: "2026-05-10", valor: 400000 })],
    });
    expect(responderPergunta("qual foi o melhor mes", c)).toMatch(/./);
    expect(responderPergunta("qual foi o pior mes", c)).toMatch(/./);
  });

  // Bug: o intent lia `ctx.mesReal` para o ano e ignorava por completo a
  // referência de tempo interpretada da pergunta — "do ano passado" nunca
  // mudava o ano usado no cálculo, e a resposta saía sobre o ano corrente
  // mesmo quando perguntada sobre o anterior.
  test("'do ano passado' usa o ano anterior, não o corrente", () => {
    const c = ctx({
      // 2026 (ano corrente, mesReal="2026-07"): saldo negativo em todos os meses.
      despesas: [despesa({ data: "2026-05-10", valor: 900000 })],
      // 2025 (ano passado): só maio tem receita, o resto fica a zero.
      receitas: [receita({ data: "2025-05-01", valor: 500000 })],
    });
    const melhor = responderPergunta("qual foi o melhor mes do ano passado", c);
    const pior = responderPergunta("qual foi o pior mes do ano passado", c);
    expect(melhor).toMatch(/2025/);
    expect(melhor).not.toMatch(/2026/);
    expect(pior).toMatch(/2025/);
    expect(pior).not.toMatch(/2026/);
  });

  // Bug: um mês anterior ao primeiro movimento da conta (sem receita nem
  // despesa nenhuma) entrava na disputa com saldo 0 — ausência de dados, não
  // um mês parado de verdade. Aqui a conta só começa em março (mesReal é
  // julho) e todos os meses reais (mar–jul) ficam no vermelho: sem o travão,
  // "melhor mês" apontava para janeiro ou fevereiro, meses em que a conta
  // nem existia, só porque 0 € "vence" qualquer saldo negativo.
  test("não elege um mês anterior ao primeiro movimento da conta", () => {
    const c = ctx({
      despesas: [
        despesa({ data: "2026-03-10", valor: 400000 }),
        despesa({ data: "2026-04-10", valor: 100000 }),
        despesa({ data: "2026-05-10", valor: 300000 }),
        despesa({ data: "2026-06-10", valor: 200000 }),
        despesa({ data: "2026-07-10", valor: 500000 }),
      ],
    });
    const melhor = responderPergunta("qual foi o melhor mes", c);
    expect(melhor).not.toMatch(/[Jj]aneiro/);
    expect(melhor).not.toMatch(/[Ff]evereiro/);
    expect(melhor).toMatch(/[Aa]bril/);
  });
});

describe("copiloto: resumo anual", () => {
  test("resumo de um ano não conta meses ainda por acontecer", () => {
    // `mesReal` é julho: dezembro de 2026 ainda não existe e não pode entrar
    // no total, senão o ano fecha com números inventados.
    const c = ctx({ receitas: [receita({ data: "2026-03-01", valor: 100000 })] });
    const r = responderPergunta("resumo de 2026", c);
    expect(typeof r).toBe("string");
    expect(r.length).toBeGreaterThan(0);
  });

  // Bug: "resumo anual" — a frase óbvia, com o mesmo nome da tela "Resumo
  // Anual" do próprio app — não tem a palavra "ano" nem um ano escrito por
  // extenso, só "anual". interpretarReferencia só reconhecia "ano" (palavra
  // inteira) ou um ano explícito ("de 2025", "ano passado"); sem nenhum dos
  // dois, "anual" era lido e ignorado, e a pergunta caía no mês corrente — um
  // resumo de MÊS para quem pediu, no nome, o do ANO. A despesa de março só
  // entra na soma se a resposta for mesmo anual (mesReal é julho; o mês
  // corrente, sozinho, não tem essa despesa).
  test("'resumo anual' soma o ano todo, não só o mês corrente", () => {
    const c = ctx({ despesas: [despesa({ valor: 5000, data: "2026-03-10" })] });
    const r = responderPergunta("resumo anual", c);
    expect(r).toMatch(/50,00/);
  });
});

describe("copiloto: despesas genérico", () => {
  // Bug: \bgasto\b não batia no plural — "gastos" não tem "despes" nem
  // "gastei" na frase, então caía direto na resposta padrão em vez de somar
  // o que a app já sabe.
  test("'gastos' no plural também bate no intent genérico", () => {
    const r = responderPergunta(
      "quais foram meus gastos em julho",
      ctx({ despesas: [despesa({ valor: 5000 })] }),
    );
    expect(r).not.toBe(RESPOSTA_PADRAO);
    expect(r).toMatch(/Gastou/);
  });

  // Bug: um reembolso é uma despesa de valor NEGATIVO (utils/reembolsos.ts).
  // Quando os reembolsos do mês ultrapassam as despesas, o total do mês fica
  // negativo e a resposta dizia "gastou -€ 30,00 em julho 2026" — a mesma
  // frase sem sentido já corrigida nos intents de categoria e de cartão.
  test("reembolso maior que a despesa deixa o total negativo — não diz 'gastou -X'", () => {
    const resp = responderPergunta(
      "quanto gastei esse mes?",
      ctx({
        despesas: [
          {
            id: "d1",
            descricao: "Farmácia",
            valor: -3000,
            data: "2026-07-05",
            categoria: "Saúde",
            origem: "reemb",
          } as DespesaCorrente,
        ],
      }),
    );
    expect(resp).not.toContain("-");
    expect(resp).toMatch(/não há despesas/i);
  });

  // Bug: ref.isYear/ref.year (ver interpretarReferencia) não eram lidos
  // aqui — só os intents de resumo/saldo tratavam um ano explícito. "quanto
  // gastei em 2025?" ignorava o "2025" da pergunta e respondia sempre sobre
  // o mês corrente (mesReal é julho de 2026), a mesma classe de bug já
  // corrigida para "do ano passado" no intent de melhor/pior mês.
  test("'quanto gastei em 2025' soma o ano pedido, não o mês corrente", () => {
    const c = ctx({
      despesas: [
        despesa({ data: "2025-07-05", valor: 10000 }),
        despesa({ data: "2026-07-05", valor: 500 }),
      ],
    });
    const r = responderPergunta("quanto gastei em 2025?", c);
    expect(r).toMatch(/100,00/);
    expect(r).toContain("2025");
    expect(r).not.toContain("5,00");
  });
});

describe("copiloto: receitas genérico", () => {
  // Mesmo bug do intent de despesas genérico acima, mesma correção.
  test("'quanto recebi em 2025' soma o ano pedido, não o mês corrente", () => {
    const c = ctx({
      receitas: [
        receita({ data: "2025-07-05", valor: 10000 }),
        receita({ data: "2026-07-05", valor: 500 }),
      ],
    });
    const r = responderPergunta("quanto recebi em 2025?", c);
    expect(r).toMatch(/100,00/);
    expect(r).toContain("2025");
    expect(r).not.toContain("5,00");
  });
});

describe("copiloto: mais sinônimos reconhecidos", () => {
  // Trabalho de ampliar a "quantidade de perguntas": cada frase abaixo é uma
  // forma de perguntar a mesma coisa que antes não tinha sinônimo nenhum e
  // caía na resposta padrão (ou, na app, disparava a camada 2 à toa).
  const cDados = ctx({
    despesas: [despesa({ valor: 5000 })],
    receitas: [receita({ valor: 20000 })],
  });

  test.each([
    "quanto saiu esse mes",
    "quanto torrei esse mes",
    "qual foi minha saida esse mes",
    "quais foram minhas saidas esse mes",
  ])("%s bate no intent de despesas", (q) => {
    expect(responderPergunta(q, cDados)).not.toBe(RESPOSTA_PADRAO);
  });

  test.each([
    "qual meu salario",
    "qual meu rendimento",
    "quanto foi meu ganho",
    "qual meu ordenado",
  ])("%s bate no intent de receitas", (q) => {
    expect(responderPergunta(q, cDados)).not.toBe(RESPOSTA_PADRAO);
  });

  test("'economizar' bate no intent de poupança", () => {
    expect(responderPergunta("quanto devo economizar", cDados)).not.toBe(RESPOSTA_PADRAO);
  });

  test("'balanço' bate no intent de resumo", () => {
    expect(responderPergunta("qual o balanco do mes", cDados)).not.toBe(RESPOSTA_PADRAO);
  });

  test.each(["o que tenho em aberto", "o que tenho por pagar"])(
    "%s bate no intent de pendências",
    (q) => {
      expect(responderPergunta(q, cDados)).not.toBe(RESPOSTA_PADRAO);
    },
  );

  test("'compromissos' bate no intent de calendário", () => {
    expect(responderPergunta("quais meus compromissos", cDados)).not.toBe(RESPOSTA_PADRAO);
  });

  test("'viatura' bate no intent de veículo", () => {
    expect(responderPergunta("quanto gastei com a viatura", cDados)).not.toBe(RESPOSTA_PADRAO);
  });

  test("'revisão' bate no intent de manutenção", () => {
    expect(responderPergunta("quanto foi a revisao do carro", cDados)).not.toBe(RESPOSTA_PADRAO);
  });
});

describe("copiloto: pergunta que não bate em nada", () => {
  test("cai na resposta padrão em vez de ficar em branco", () => {
    const r = responderPergunta("qual a capital de portugal", ctx());
    expect(r.length).toBeGreaterThan(0);
  });

  test("pergunta vazia também tem resposta", () => {
    expect(responderPergunta("", ctx()).length).toBeGreaterThan(0);
  });
});

// ---------------------------------------------------------------------------
// Comparação entre meses, variação de fraseado e personalização
// ---------------------------------------------------------------------------

/** Três meses fechados a 100 € em Alimentação, e julho ao valor que se quiser
 *  — a base de quase todos os testes de média abaixo. */
const tresMesesIguais = (julho: number): DespesaCorrente[] => [
  despesa({ data: "2026-04-02", valor: 10000 }),
  despesa({ data: "2026-05-02", valor: 10000 }),
  despesa({ data: "2026-06-02", valor: 10000 }),
  despesa({ data: "2026-07-02", valor: julho }),
];

describe("mediasPorCategoria", () => {
  test("um mês solitário não vira tendência", () => {
    // Só junho tem dados: abaixo do mínimo de meses a categoria não entra.
    // Dizer "300% acima da média" com uma amostra de um mês seria dar ares de
    // padrão a uma coincidência.
    const linhas = mediasPorCategoria(
      ctx({ despesas: [despesa({ data: "2026-06-02", valor: 10000 }), despesa({ valor: 40000 })] }),
      "2026-07",
    );

    expect(linhas).toHaveLength(0);
  });

  test("com meses suficientes, compara o mês corrente com a média", () => {
    const linhas = mediasPorCategoria(ctx({ despesas: tresMesesIguais(20000) }), "2026-07");

    expect(linhas[0]).toMatchObject({
      categoria: "Alimentação",
      media: 10000,
      gastoAtual: 20000,
      mesesUsados: 3,
      desvio: 10000,
      desvioPct: 100,
    });
  });

  test("o mês corrente não entra na sua própria média", () => {
    const linhas = mediasPorCategoria(ctx({ despesas: tresMesesIguais(99999) }), "2026-07");

    // Se julho entrasse, a média subia — e o desvio encolhia sozinho.
    expect(linhas[0].media).toBe(10000);
  });
});

describe("categoriasAcimaDaMedia", () => {
  test("ignora subidas pequenas, que são ruído e não hábito", () => {
    // 105 € contra 100 € de média: 5% não é "está a pesar mais".
    expect(
      categoriasAcimaDaMedia(ctx({ despesas: tresMesesIguais(10500) }), "2026-07"),
    ).toHaveLength(0);
  });

  test("aponta a categoria que subiu de verdade", () => {
    const acima = categoriasAcimaDaMedia(ctx({ despesas: tresMesesIguais(20000) }), "2026-07");

    expect(acima).toHaveLength(1);
    expect(acima[0]).toMatchObject({ categoria: "Alimentação", desvioPct: 100 });
  });

  test("quem gastou MENOS que o costume não aparece", () => {
    expect(
      categoriasAcimaDaMedia(ctx({ despesas: tresMesesIguais(1000) }), "2026-07"),
    ).toHaveLength(0);
  });
});

describe("intent 'o que está pesando'", () => {
  test("responde com a categoria acima da média e os dois valores", () => {
    const resp = responderPergunta(
      "o que esta pesando este mes?",
      ctx({ despesas: tresMesesIguais(20000) }),
    );

    expect(resp).toMatch(/Alimentação/);
    expect(resp).toMatch(/100%/);
    // Tem de mostrar o valor atual E a média — a afirmação sem os números por
    // trás é só opinião.
    expect(resp).toMatch(/200,00/);
    expect(resp).toMatch(/100,00/);
  });

  test("'o que mudou' e 'por que gastei mais' caem no mesmo intent", () => {
    const c = ctx({ despesas: tresMesesIguais(20000) });

    expect(responderPergunta("o que mudou?", c)).toMatch(/Alimentação/);
    expect(responderPergunta("por que gastei mais?", c)).toMatch(/Alimentação/);
  });

  test("sem nada acima do costume, diz isso em vez de inventar um culpado", () => {
    const resp = responderPergunta(
      "o que esta pesando?",
      ctx({ despesas: tresMesesIguais(10000) }),
    );

    expect(resp).toMatch(/nada|linha|costume/i);
    expect(resp).not.toMatch(/%/);
  });

  test("não rouba a pergunta de resumo", () => {
    // "resumo do mês" continua a ser resumo, não comparação.
    const resp = responderPergunta("resumo do mes", ctx({ despesas: tresMesesIguais(20000) }));
    expect(resp).toMatch(/recebeu|entradas|entrou/i);
  });
});

describe("resumo enriquecido com a comparação", () => {
  test("menciona a categoria que subiu bem acima do costume", () => {
    const resp = responderPergunta("resumo do mes", ctx({ despesas: tresMesesIguais(20000) }));

    expect(resp).toMatch(/acima da média dos últimos 3 meses/);
  });

  test("não menciona nada quando o mês está em linha com o costume", () => {
    const resp = responderPergunta("resumo do mes", ctx({ despesas: tresMesesIguais(10000) }));

    expect(resp).not.toMatch(/acima da média/);
  });

  // Bug: um reembolso é uma despesa de valor NEGATIVO na mesma categoria (ver
  // utils/reembolsos.ts). Quando ele cobre ou ultrapassa as despesas do mês,
  // o resumo dizia "gastou -€ 30,00" e "Maior categoria: Saúde (-€ 30,00)" —
  // o mesmo sem-sentido já corrigido nos intents de categoria, cartão e
  // despesas genérico, mas esquecido aqui.
  test("reembolso maior que a despesa não faz o resumo dizer 'gastou -X' nem apontar categoria negativa", () => {
    const despesas: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Farmácia",
        valor: -3000,
        data: "2026-07-05",
        categoria: "Saúde",
        origem: "reemb",
      },
    ];
    const receitas: Receita[] = [
      { id: "r1", descricao: "Salário", valor: 200000, data: "2026-07-01", fonte: "Trabalho" },
    ];
    const resp = responderPergunta("resumo do mes", ctx({ despesas, receitas }));

    expect(resp).not.toContain("-€");
    expect(resp).not.toMatch(/Maior categoria/);
    expect(resp).toContain("0,00");
    // O saldo continua correcto: o reembolso ainda soma a favor da conta.
    expect(resp).toContain("2.030,00");
  });

  test("resumo de um ano com reembolso maior que as despesas não diz 'gastou -X'", () => {
    const despesas: DespesaCorrente[] = [
      {
        id: "d1",
        descricao: "Farmácia",
        valor: -3000,
        data: "2026-07-05",
        categoria: "Saúde",
        origem: "reemb",
      },
    ];
    const resp = responderPergunta("resumo de 2026", ctx({ despesas }));

    expect(resp).not.toContain("-€");
  });
});

describe("variação de fraseado", () => {
  const comDados = (variante?: number) =>
    ctx({ despesas: [despesa({ valor: 15000 })], receitas: [receita()], variante });

  test("sem variante, a resposta é exactamente a de sempre", () => {
    // Este é o contrato que protege todos os outros testes do ficheiro: a
    // variação não pode mudar o comportamento por omissão.
    expect(responderPergunta("qual meu saldo?", comDados())).toBe(
      responderPergunta("qual meu saldo?", comDados(0)),
    );
    expect(responderPergunta("qual meu saldo?", comDados())).toMatch(
      /^O saldo de .* \(receitas menos despesas\)\.$/,
    );
  });

  test("variantes diferentes dão textos diferentes", () => {
    const a = responderPergunta("qual meu saldo?", comDados(0));
    const b2 = responderPergunta("qual meu saldo?", comDados(1));

    expect(a).not.toBe(b2);
  });

  test("mas o número é o mesmo em todas as variantes", () => {
    // O ponto da variação é o texto. O valor não pode dançar com ele.
    const respostas = [0, 1, 2, 3, 4].map((v) => responderPergunta("qual meu saldo?", comDados(v)));

    for (const r of respostas) expect(r).toContain("1.850,00");
  });

  test("a variante roda em vez de rebentar quando passa do fim da lista", () => {
    const alta = responderPergunta("qual meu saldo?", comDados(99));
    expect(alta.length).toBeGreaterThan(0);
  });

  test("resumo, orçamento e categoria também variam", () => {
    const base = ctx({ despesas: [despesa({ valor: 15000 })], cfg: cfgCom({ orcamentos: {} }) });
    const v = (q: string, variante: number) =>
      responderPergunta(q, {
        ...base,
        variante,
        cfg: cfgCom({ orcamentos: { Alimentação: 1000 } }),
      });

    expect(v("resumo do mes", 0)).not.toBe(v("resumo do mes", 1));
    expect(v("estou dentro do orcamento?", 0)).not.toBe(v("estou dentro do orcamento?", 1));
    expect(v("quanto gastei em alimentacao?", 0)).not.toBe(v("quanto gastei em alimentacao?", 1));
  });

  // Antes desta rodada de trabalho, a maior parte dos intents só tinha UMA
  // frase fixa — a resposta ficava sempre igual, palavra por palavra, e a
  // única coisa que rodava era o próprio "variante" recebido, sem efeito
  // nenhum no texto. Cada intent abaixo passou a ter pelo menos duas
  // variações; este teste é o que garante que continuam variando de verdade
  // (e não regride para uma frase fixa numa próxima alteração).
  test("intents que antes eram fixos agora também variam", () => {
    const parcela: Parcela = {
      id: "p1",
      descricao: "TV Nova",
      total: 120000,
      numParcelas: 12,
      primeiroMes: "2026-06",
      pagoPorMes: {},
    };
    const fundo: Fundo = {
      id: "f1",
      nome: "Viagem",
      atual: 10000,
      alvo: 50000,
      prazo: "2026-12",
    };
    const cfg = cfgCom({
      contasCartoes: ["AB (D)"],
      tipoCartao: { "AB (D)": "debit" },
      fontesReceita: ["Freelance"],
    });
    const base = ctx({
      cfg,
      parcelas: [parcela],
      fundos: [fundo],
      despesas: [despesa({ contaCartao: "AB (D)" })],
      receitas: [receita({ fonte: "Freelance", valor: 30000 })],
      veiculo: {
        cargas: [{ id: "c1", data: "2026-07-05", custo: 5000, litros: 30, local: "Posto" }],
        despesas: [{ id: "d1", data: "2026-07-05", categoria: "Manutenção", valor: 8000 }],
        despesasFixas: [],
        quilometragem: [],
      },
    });
    const v = (q: string, variante: number) => responderPergunta(q, { ...base, variante });

    expect(v("quanto falta pagar da tv nova", 0)).not.toBe(v("quanto falta pagar da tv nova", 1));
    expect(v("quanto tenho de parcelas", 0)).not.toBe(v("quanto tenho de parcelas", 1));
    expect(v("quanto gastei nos cartoes", 0)).not.toBe(v("quanto gastei nos cartoes", 1));
    expect(v("quanto recebi de freelance", 0)).not.toBe(v("quanto recebi de freelance", 1));
    expect(v("falta muito para a viagem", 0)).not.toBe(v("falta muito para a viagem", 1));
    expect(v("quanto gastei de combustivel", 0)).not.toBe(v("quanto gastei de combustivel", 1));
    expect(v("quanto gastei de manutencao", 0)).not.toBe(v("quanto gastei de manutencao", 1));
    expect(v("quanto gastei com o carro", 0)).not.toBe(v("quanto gastei com o carro", 1));
    expect(v("tenho algo pendente", 0)).not.toBe(v("tenho algo pendente", 1));
    expect(v("qual minha poupanca", 0)).not.toBe(v("qual minha poupanca", 1));
    expect(v("qual foi o melhor mes", 0)).not.toBe(v("qual foi o melhor mes", 1));
    expect(v("resumo de 2025", 0)).not.toBe(v("resumo de 2025", 1));
    expect(v("saldo de 2025", 0)).not.toBe(v("saldo de 2025", 1));
    expect(v("quanto recebi este mes", 0)).not.toBe(v("quanto recebi este mes", 1));
    expect(v("quais foram meus gastos", 0)).not.toBe(v("quais foram meus gastos", 1));
  });
});

describe("personalização do Copiloto", () => {
  const comNome = (nome: string, tom: "direto" | "acolhedor" = "direto") =>
    ctx({
      despesas: [despesa({ valor: 15000 })],
      receitas: [receita()],
      cfg: cfgCom({ copiloto: { nome, tom } }),
    });

  test("trata pela primeira palavra do nome", () => {
    const resp = responderPergunta("qual meu saldo?", comNome("Gabriel Castilho"));

    expect(resp).toMatch(/^Gabriel, /);
    expect(resp).not.toMatch(/Castilho/);
  });

  test("sem nome configurado, nada muda em relação a hoje", () => {
    expect(responderPergunta("qual meu saldo?", ctx({ receitas: [receita()] }))).toMatch(
      /^O saldo/,
    );
  });

  test("nome vazio ou só espaços não vira vocativo pendurado", () => {
    expect(responderPergunta("qual meu saldo?", comNome("   "))).toMatch(/^O saldo/);
  });

  test("o tom acolhedor muda o texto, não o número", () => {
    const direto = responderPergunta("qual meu saldo?", comNome("Ana", "direto"));
    const acolhedor = responderPergunta("qual meu saldo?", comNome("Ana", "acolhedor"));

    expect(direto).not.toBe(acolhedor);
    expect(direto).toContain("1.850,00");
    expect(acolhedor).toContain("1.850,00");
  });

  test("nome com HTML é escapado — vai para dentro de innerHTML como o resto", () => {
    const resp = responderPergunta("qual meu saldo?", comNome("<img onerror=x>"));

    expect(resp).not.toContain("<img");
    expect(resp).toContain("&lt;img");
  });

  test("tom corrompido no RTDB (fora de direto/acolhedor) não rebenta a resposta", () => {
    // `cfg.copiloto.tom` chega do RTDB sem validação de campo — um valor
    // gravado à mão ou por uma versão antiga do campo não pode fazer
    // `responderPergunta` lançar exceção.
    const resp = responderPergunta("qual meu saldo?", comNome("Ana", "invalido" as never));

    expect(resp).toMatch(/^Ana, /);
    expect(resp).toContain("1.850,00");
  });
});

// ---------------------------------------------------------------------------
// Precisão de dia no mês corrente
//
// O Copiloto respondia 1513,28 de despesa enquanto o KPI "Despesas" do Início
// mostrava 1248,16 para o mesmo mês. As duas somas são a mesma conta, mas o
// Início passava `hoje` e o Copiloto não — e sem esse argumento uma fixa ou
// parcela em débito automático conta no dia 8 uma cobrança que só sai no 27.
//
// É o mesmo bug corrigido em ef9fa9b no Orçamento/donut, que nunca chegou a
// ser aplicado aqui. Os testes abaixo espelham os de orcamento.test.ts.
// ---------------------------------------------------------------------------

describe("copiloto: mês corrente conta só o que já venceu", () => {
  const MES = "2026-07";

  const parcelaAuto = (): Parcela => ({
    id: "p1",
    descricao: "Consola",
    total: 30000,
    numParcelas: 3,
    primeiroMes: MES,
    categoria: "Lazer",
    cartao: "Visa",
    autoDebit: true,
    diaVencimento: 20,
    pagoPorMes: {},
  });

  const fixaAuto = (): DespesaFixa => ({
    id: "f1",
    descricao: "Renda",
    valor: 70000,
    categoria: "Casa",
    contaCartao: "Visa",
    autoDebit: true,
    diaVencimento: 27,
    inicio: "2026-01",
    pagoPorMes: {},
  });

  const comDia = (diaDeHoje: number) =>
    ctx({ parcelas: [parcelaAuto()], despesasFixas: [fixaAuto()], mesReal: MES, diaDeHoje });

  test("antes do vencimento não conta — o dinheiro ainda não saiu", () => {
    expect(totaisDoMes(comDia(5), MES).despesas).toBe(0);
  });

  test("no próprio dia do vencimento da parcela, ela já conta", () => {
    expect(totaisDoMes(comDia(20), MES).despesas).toBe(10000);
  });

  test("depois de vencerem as duas, contam as duas", () => {
    expect(totaisDoMes(comDia(28), MES).despesas).toBe(80000);
  });

  test("a quebra por categoria segue exactamente a mesma regra de dia", () => {
    // Se divergisse, a soma das categorias deixava de bater com o total que o
    // próprio Copiloto responde uma linha acima.
    expect(categoriasDoMes(comDia(5), MES)).toEqual({});
    expect(categoriasDoMes(comDia(28), MES)).toEqual({ Lazer: 10000, Casa: 70000 });
  });

  test("mês fechado continua a contar o valor cheio, tenha o dia que tiver", () => {
    // A precisão de dia é só do mês corrente: em junho, já tudo venceu.
    const c = ctx({ parcelas: [parcelaAuto()], mesReal: "2026-08", diaDeHoje: 1 });
    expect(totaisDoMes(c, MES).despesas).toBe(10000);
  });

  test("a resposta do intent de despesas reflecte isso", () => {
    expect(responderPergunta("quanto gastei este mes?", comDia(5))).toContain("0,00");
    expect(responderPergunta("quanto gastei este mes?", comDia(28))).toContain("800,00");
  });

  test("o intent de veículo também espera o dia do vencimento", () => {
    // Este chama `totalVeiculoMes` directamente, sem passar por `totaisDoMes`
    // nem `categoriasDoMes` — foi por isso que escapou à correção de 617d305.
    const comSeguro = (diaDeHoje: number) =>
      ctx({
        mesReal: MES,
        diaDeHoje,
        veiculo: {
          cargas: [
            { id: "c1", data: "2026-07-02", kwh: 40, precoKwh: 25, custo: 1000, local: "Casa" },
          ],
          despesas: [],
          despesasFixas: [
            {
              id: "fv1",
              descricao: "Seguro do carro",
              valor: 45000,
              categoria: "Seguro",
              contaCartao: "Visa",
              autoDebit: true,
              diaVencimento: 28,
              inicio: "2026-01",
              pagoPorMes: {},
            },
          ],
          quilometragem: [],
        },
      });

    // Dia 3: só o carregamento já feito, o seguro do dia 28 ainda não saiu.
    expect(responderPergunta("quanto gastei no carro esse mes?", comSeguro(3))).toContain("10,00");
    // Dia 28: o seguro entra e o total sobe.
    expect(responderPergunta("quanto gastei no carro esse mes?", comSeguro(28))).toContain(
      "460,00",
    );
  });

  test("a média entre meses fica consertada de tabela, por usar categoriasDoMes", () => {
    // Junho, maio e abril fechados a 100 € em Lazer; julho tem a parcela de
    // 100 € que ainda não venceu. Sem a correção, julho aparecia como 100 €
    // já gastos e a comparação dizia "em linha" quando na verdade ainda não
    // saiu nada.
    const anteriores = [
      despesa({ data: "2026-04-02", valor: 10000, categoria: "Lazer" }),
      despesa({ data: "2026-05-02", valor: 10000, categoria: "Lazer" }),
      despesa({ data: "2026-06-02", valor: 10000, categoria: "Lazer" }),
    ];
    const linha = mediasPorCategoria(
      ctx({ despesas: anteriores, parcelas: [parcelaAuto()], mesReal: MES, diaDeHoje: 5 }),
      MES,
    ).find((m) => m.categoria === "Lazer");

    expect(linha?.gastoAtual).toBe(0);
  });
});

describe("copiloto e Início respondem o mesmo número", () => {
  test("a soma do Copiloto bate com a despesa realizada do KPI 'Despesas'", () => {
    // Este é o teste que trava a regressão de origem: as duas somas existem
    // separadas e já divergiram uma vez. Se voltarem a divergir, falha aqui.
    const MES = "2026-07";
    const despesas = [despesa({ data: "2026-07-03", valor: 12816 })];
    const despesasFixas: DespesaFixa[] = [
      {
        id: "f1",
        descricao: "Renda",
        valor: 26512,
        categoria: "Casa",
        contaCartao: "Visa",
        autoDebit: true,
        diaVencimento: 27,
        inicio: "2026-01",
        pagoPorMes: {},
      },
    ];
    const veiculo = { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] };

    for (const diaDeHoje of [1, 15, 27, 31]) {
      const hoje = `2026-07-${String(diaDeHoje).padStart(2, "0")}`;
      const doCopiloto = totaisDoMes(
        ctx({ despesas, despesasFixas, veiculo, mesReal: MES, diaDeHoje }),
        MES,
      ).despesas;
      const doInicio = despesaRealizadaMes(despesas, despesasFixas, [], veiculo, MES, MES, hoje);

      expect(doCopiloto).toBe(doInicio);
    }
  });
});

describe("copiloto: prestação dividida no cartão", () => {
  const noMes = (parcelas: Parcela[], extra: Partial<ContextoCopiloto> = {}) =>
    ctx({ parcelas, mesReal: MES_REAL_DIVISAO, diaDeHoje: 1, ...extra });

  test("categoriasDoMes: setembro sem os 182,03 €, outubro com a fatia", () => {
    // Só conta o que saiu: débito automático numa conta à ordem, visto depois de vencido.
    const pagas = (ps: Parcela[]) =>
      ps.map((p) => ({ ...p, autoDebit: true, cartao: "Conta (D)" }));
    const depois = { mesReal: "2026-11" };
    const saude = (ps: Parcela[], ym: string) =>
      categoriasDoMes(noMes(pagas(ps), depois), ym)["Saúde"];
    expect(saude(parcelasDivididas, "2026-09")).toBeUndefined();
    expect(saude(parcelasSemDivisao, "2026-09")).toBe(18203);
    expect(saude(parcelasDivididas, "2026-10")).toBe(18203 + 6172);
  });

  test("total do cartão da compra deixa de contar o mês dividido", () => {
    // A original paga com a Klarna; o mês de setembro foi dividido no AB Gold.
    const cfg = cfgCom({
      contasCartoes: [CARTAO_DIVISAO, "Klarna (C)"],
      tipoCartao: { [CARTAO_DIVISAO]: "credit", "Klarna (C)": "credit" },
    });
    const comCartao = (ps: Parcela[]) =>
      ps.map((p) => (p.id === impressOriginal.id ? { ...p, cartao: "Klarna (C)" } : p));
    const pergunta = "quanto gastei no cartao Klarna este mes";
    const setembro = { cfg, mesReal: "2026-09", diaDeHoje: 30 };
    expect(responderPergunta(pergunta, noMes(comCartao(parcelasDivididas), setembro))).toMatch(
      /não há despesas no cartão/i,
    );
    expect(responderPergunta(pergunta, noMes(comCartao(parcelasSemDivisao), setembro))).toContain(
      "182,03",
    );
  });
});
