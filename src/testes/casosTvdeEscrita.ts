// Prova de paridade do que o ecrã TVDE ESCREVE (fase P8e): registar, editar e apagar uma semana, a
// Segurança Social por mês, as despesas do TVDE, a conta destino e a fonte. NADA aqui regista a
// receita nas finanças (P8f). Os mesmos casos correm em três sítios:
//  - na web de verdade (`pages/TvdeEscritaParidade.test.tsx`: monta a página `Tvde`, serviços a
//    sério e só o ponto de escrita simulado);
//  - na app nativa (`movel/ecras/EcraTvdeEscrita.test.tsx`, jest, também com os serviços);
//  - na lógica (`services/tvdeEscrita.test.ts`): as funções puras de `montarSemanaTvde.ts` mais os
//    serviços do TVDE.
//
// Cada pacote esperado está escrito À MÃO, caminho a caminho, em CÊNTIMOS (e `pct` e `horas` como
// número decimal): nunca se obtém chamando as funções sob teste. O `push` do Firebase é simulado com
// ids que se contam desde 1 (`ID_1`). «Hoje» é 15/07/2026. Os três têm de dar o MESMO pacote
// (`canonico`, chaves por ordem; os decimais escrevem-se «12.5» nos três). Onde a web e a nativa
// DIFEREM de propósito, o caso diz-o: `naWeb` (o que a web grava) e `semMensagemNaWeb` (o HTML trava
// antes: o campo é obrigatório). A nativa é mais estrita que a web (pergunta 39).
//
// Só guardamos as ENTRADAS: as frações de cêntimo só nascem em `calcularSemana` (a partir da % frota)
// e só o `eurTvde` arredonda, para mostrar. Por isso os casos com fração dizem também o lucro que a
// lista mostra DEPOIS de gravar (`lucroDepois`), escrito à mão.
//
// A CONTA (fictícia). A semana 1 começa em 02/03/2026, por isso a semana N começa em 02/03 + 7(N-1)
// dias: a 16 é de 15/06 a 21/06, a 17 de 22/06 a 28/06, a 18 de 29/06 a 05/07, a 19 de 06/07 a 12/07
// e a 20 (a de hoje) de 13/07 a 19/07. cfg: pctFrota 6, aluguel 260,00, conta destino «conta-azul»,
// fonte «TVDE».
//  Semanas (fat, port, alu, recF, extra, gorj, recP, horas, viag, pct)
//   16  300,00 0 260,00 0 0 0 0      15h 30v pct 6      sem lançamento (apaga-se)
//   17  350,00 0 260,00 0 0 0 0      18h 36v pct 6      REGISTADA nas finanças (não se apaga)
//   18  400,00 0 260,00 0 0 0 SEM recP  20h 40v pct 6, sem `teste` (uma semana antiga)
//   19  520,00 15,00 260,00 0 10,00 5,00 recP 0  22,5h 44v pct 12,5, DE TESTE
//  Seg. Social: junho de 2026 120,00. Despesas do TVDE: d1 «Lavagem» 02/07 12,50.
//  Cargas do veículo (a recarga própria sugerida é a soma das suas, fora as da frota):
//   18: 30/06 12,00 e 03/07 8,00 = 20,00;  19: 10/07 7,00 (não conta para a 18 nem para a 20)
//   20: 14/07 15,00 e 16/07 20,50 = 35,50, mais 17/07 30,00 da FROTA (fica de fora)
//  Contas: «conta-azul» (Banco Azul), «cartao-verde» (Banco Verde · Crédito), «conta-verde» (Banco
//  Verde · Débito); fontes TVDE, Vencimento e Extra.

import type {
  ConfigConta,
  ConfigTvde,
  DadosTvde,
  DadosVeiculo,
  IsoDate,
  SemanaTvde,
} from "../types";
import type { CampoDinheiroSemana } from "../utils/tvde-e-veiculo/montarSemanaTvde";
import { cfgContaTvde, cfgTvde, INSTITUICOES_TVDE } from "./casosTvde";

export const HOJE_TVDE_ESCRITA: IsoDate = "2026-07-15";

/** A configuração da CONTA: as três contas, as instituições e as três fontes. */
export function cfgContaTvdeEscrita(): ConfigConta {
  return {
    ...cfgContaTvde,
    contasCartoes: ["conta-azul", "cartao-verde", "conta-verde"],
    instituicoes: INSTITUICOES_TVDE,
    fontesReceita: ["TVDE", "Vencimento", "Extra"],
    modoDiscreto: false,
  };
}

const sem = (parte: Partial<SemanaTvde>): SemanaTvde => ({
  fat: 0,
  port: 0,
  alu: 26000,
  recF: 0,
  extra: 0,
  gorj: 0,
  recP: 0,
  horas: 0,
  viag: 0,
  pct: 6,
  ...parte,
});

/** A conta TVDE de um caso (cópia: os testes escrevem nela). `cfg` muda a configuração do TVDE. */
export function contaTvdeEscrita(cfg: Partial<ConfigTvde> = {}): DadosTvde {
  // A 18 é uma semana ANTIGA: sem `recP` e sem `teste` (as que se guardaram antes de existirem).
  const antiga: Partial<SemanaTvde> = sem({ fat: 40000, horas: 20, viag: 40 });
  delete antiga.recP;
  return structuredClone<DadosTvde>({
    cfg: { ...cfgTvde, contaReceita: "conta-azul", fonteReceita: "TVDE", ...cfg },
    semanas: {
      "16": sem({ fat: 30000, horas: 15, viag: 30 }),
      "17": sem({ fat: 35000, horas: 18, viag: 36 }),
      "18": antiga as SemanaTvde,
      "19": sem({
        fat: 52000,
        port: 1500,
        extra: 1000,
        gorj: 500,
        horas: 22.5,
        viag: 44,
        pct: 12.5,
        teste: true,
      }),
    },
    segPorMes: { "2026-06": 12000 },
    lancamentos: { "17": "recA" },
    despesas: [{ id: "d1", data: "2026-07-02", descricao: "Lavagem", valor: 1250 }],
  });
}

/** O veículo: só as cargas contam (a recarga própria sugerida). */
export function veiculoTvdeEscrita(): DadosVeiculo {
  const carga = (id: string, data: IsoDate, custo: number, frota?: boolean) => ({
    id,
    data,
    kwh: 10,
    precoKwh: 100,
    custo,
    local: "Hub Norte",
    ...(frota ? { frota: true } : {}),
  });
  return structuredClone<DadosVeiculo>({
    cargas: [
      carga("cA", "2026-06-30", 1200),
      carga("cB", "2026-07-03", 800),
      carga("cX", "2026-07-10", 700),
      carga("c1", "2026-07-14", 1500),
      carga("c2", "2026-07-16", 2050),
      carga("cF", "2026-07-17", 3000, true),
    ],
    despesas: [],
    despesasFixas: [],
    quilometragem: [],
  });
}

// ---------------------------------------------------------------------------------------------
// As operações
// ---------------------------------------------------------------------------------------------

/** O que a pessoa escreve na folha da semana. Em DÍGITOS os campos de euros («48000» é 480,00;
 *  «» limpa o campo). Omitido, o campo fica como a folha o trouxe. Horas, viagens e % são texto. */
export interface PassosSemana {
  digitos?: Partial<Record<CampoDinheiroSemana, string>>;
  horas?: string;
  viag?: string;
  pct?: string;
}

/** O que a folha mostra ao abrir. O dinheiro é igual nas duas apps («260,00»; «» é vazio). Horas e
 *  % a web escreve com ponto («22.5») e a nativa com vírgula («22,5», pergunta 27). */
export interface AoAbrirSemana {
  dinheiro?: Partial<Record<CampoDinheiroSemana, string>>;
  horas?: { nativa: string; web: string };
  pct?: { nativa: string; web: string };
}

export type OperacaoTvdeEscrita =
  | { tipo: "criarSemana"; n: number; passos: PassosSemana; aoAbrir?: AoAbrirSemana }
  | { tipo: "editarSemana"; n: number; passos: PassosSemana; aoAbrir?: AoAbrirSemana }
  | { tipo: "apagarSemana"; n: number }
  /** `mes` omitido é o de hoje (julho de 2026). `digitos` vazio deixa o campo vazio. */
  | { tipo: "segSocial"; mes?: string; digitos: string }
  | { tipo: "criarDespesa"; digitos: string; descricao: string }
  | { tipo: "apagarDespesa"; id: string }
  /** `nome` é o que a lista mostra (o nome atual da conta). */
  | { tipo: "escolherConta"; conta: string; nome: string }
  | { tipo: "escolherFonte"; fonte: string };

/** O que se espera: UM pacote (caminho e valor; `null` apaga) ou a frase de uma recusa, sem pacote. */
export type EsperadoTvdeEscrita = { pacote: Record<string, unknown> } | { recusado: string };

export interface CasoTvdeEscrita {
  nome: string;
  operacao: OperacaoTvdeEscrita;
  esperado: EsperadoTvdeEscrita;
  /** Muda a configuração do TVDE da conta do caso (a conta destino ou a fonte guardada). */
  cfgTvde?: Partial<ConfigTvde>;
  /** O aviso que a pessoa vê quando grava (a web e a nativa dizem o mesmo). */
  aviso?: string;
  /** A pergunta de apagar (a web e a nativa dizem a mesma). */
  pergunta?: string;
  /** Recusou-se antes de perguntar: nenhuma pergunta aparece. */
  semPergunta?: boolean;
  /** O que a lista de semanas mostra como lucro DEPOIS de gravar (o `eurTvde`, que arredonda), escrito à mão. */
  lucroDepois?: { n: number; texto: string };
  /** O que a WEB faz de diferente, de propósito: outro pacote ou outra frase. */
  naWeb?: EsperadoTvdeEscrita;
  /** A web trava antes, sem frase (o campo é obrigatório no HTML): nada se grava nem se diz. */
  semMensagemNaWeb?: boolean;
  /** Uma recusa em que a web diz a mesma frase e também não grava (a única outra opção, além de
   *  `naWeb` e `semMensagemNaWeb`). */
  igualNaWeb?: boolean;
}

const S = (n: number) => `tvde/semanas/${n}`;
const semana = (n: number, s: Record<string, unknown>) => ({ pacote: { [S(n)]: s } });

/** A semana 20 NOVA como a folha a traz (aluguel 260,00, recarga sugerida 35,50, % da configuração)
 *  com 480,00 de faturação, e o que o caso muda. */
const nova20 = (muda: Record<string, unknown> = {}) => ({
  fat: 48000,
  port: 0,
  alu: 26000,
  recF: 0,
  extra: 0,
  gorj: 0,
  recP: 3550,
  horas: 0,
  viag: 0,
  pct: 6,
  teste: false,
  ...muda,
});
const criar20 = (passos: PassosSemana): OperacaoTvdeEscrita => ({
  tipo: "criarSemana",
  n: 20,
  passos: { ...passos, digitos: { fat: "48000", ...passos.digitos } },
});

const SEG = (mes: string) => `tvde/segPorMes/${mes}`;
const FRASE_PCT_VAZIA = "Escreva a % frota.";

export const CASOS_TVDE_ESCRITA: CasoTvdeEscrita[] = [
  // ---- semana nova ----
  {
    nome: "semana nova 20: o aluguel da configuração e a recarga sugerida (35,50), com horas 7,5 e % 12,5",
    operacao: {
      tipo: "criarSemana",
      n: 20,
      aoAbrir: {
        dinheiro: { alu: "260,00", recP: "35,50", fat: "" },
        pct: { nativa: "6", web: "6" },
      },
      passos: { digitos: { fat: "48000" }, horas: "7,5", viag: "42", pct: "12,5" },
    },
    esperado: semana(20, nova20({ horas: 7.5, viag: 42, pct: 12.5 })),
    aviso: "Semana 20 guardada",
    // frota 480,00 x 12,5 % = 60,00; receita 480,00 - 60,00 - 260,00 = 160,00; lucro 160,00 - 35,50 = 124,50
    lucroDepois: { n: 20, texto: "€ 124,50" },
  },
  {
    nome: "semana nova 20 com a % «12.5» e as horas «7.5» escritas com ponto, e zero viagens",
    operacao: criar20({ horas: "7.5", viag: "0", pct: "12.5" }),
    esperado: semana(20, nova20({ horas: 7.5, viag: 0, pct: 12.5 })),
    aviso: "Semana 20 guardada",
    lucroDepois: { n: 20, texto: "€ 124,50" },
  },
  {
    nome: "horas e viagens vazias valem 0; aluguel e recarga limpos valem 0",
    operacao: criar20({ digitos: { fat: "10000", alu: "", recP: "" }, horas: "", viag: "" }),
    esperado: semana(20, nova20({ fat: 10000, alu: 0, recP: 0 })),
    aviso: "Semana 20 guardada",
    // frota 100,00 x 6 % = 6,00; receita 100,00 - 6,00 = 94,00; lucro 94,00
    lucroDepois: { n: 20, texto: "€ 94,00" },
  },
  // ---- semana editada ----
  {
    nome: "editar a 19: mantém a recarga 0 e o teste (o aluguel e a % não voltam à configuração)",
    operacao: {
      tipo: "editarSemana",
      n: 19,
      aoAbrir: {
        dinheiro: { fat: "520,00", alu: "260,00", recP: "" },
        horas: { nativa: "22,5", web: "22.5" },
        pct: { nativa: "12,5", web: "12.5" },
      },
      passos: { digitos: { fat: "50000" } },
    },
    esperado: semana(19, {
      fat: 50000,
      port: 1500,
      alu: 26000,
      recF: 0,
      extra: 1000,
      gorj: 500,
      recP: 0,
      horas: 22.5,
      viag: 44,
      pct: 12.5,
      teste: true,
    }),
    aviso: "Semana 19 guardada",
    // frota 500,00 x 12,5 % = 62,50; receita 500,00 - 62,50 - 15,00 - 260,00 = 162,50; lucro 162,50 - 0 + 10,00 = 172,50
    lucroDepois: { n: 19, texto: "€ 172,50" },
  },
  {
    nome: "editar a 18 (antiga, sem recarga própria): o campo em falta leva a sugestão (20,00)",
    operacao: {
      tipo: "editarSemana",
      n: 18,
      aoAbrir: { dinheiro: { recP: "20,00" } },
      passos: {},
    },
    esperado: semana(18, {
      fat: 40000,
      port: 0,
      alu: 26000,
      recF: 0,
      extra: 0,
      gorj: 0,
      recP: 2000,
      horas: 20,
      viag: 40,
      pct: 6,
      teste: false,
    }),
    aviso: "Semana 18 guardada",
    // frota 400,00 x 6 % = 24,00; receita 400,00 - 24,00 - 260,00 = 116,00; lucro 116,00 - 20,00 = 96,00
    lucroDepois: { n: 18, texto: "€ 96,00" },
  },
  {
    nome: "editar a 18 e limpar a recarga: fica 0, não volta à sugestão",
    operacao: { tipo: "editarSemana", n: 18, passos: { digitos: { recP: "" } } },
    esperado: semana(18, {
      fat: 40000,
      port: 0,
      alu: 26000,
      recF: 0,
      extra: 0,
      gorj: 0,
      recP: 0,
      horas: 20,
      viag: 40,
      pct: 6,
      teste: false,
    }),
    aviso: "Semana 18 guardada",
  },
  // ---- frações de cêntimo: o pacote guarda as entradas; o lucro mostrado é o do `eurTvde` ----
  {
    nome: "fração: % 12,5 sobre uma faturação ímpar (101,01): guarda 10101 e 12.5, e o lucro mostrado arredonda",
    operacao: criar20({ digitos: { fat: "10101", alu: "", recP: "" }, pct: "12,5" }),
    esperado: semana(20, nova20({ fat: 10101, alu: 0, recP: 0, pct: 12.5 })),
    aviso: "Semana 20 guardada",
    // frota 101,01 x 12,5 % = 12,62625 (1262,625 cêntimos); lucro 88,38375 (8838,375 cêntimos), mostra 8838 = € 88,38
    lucroDepois: { n: 20, texto: "€ 88,38" },
  },
  {
    nome: "fração: 5 % de 10,10: guarda 1010 e 5, e o lucro 9,595 mostra-se € 9,60",
    operacao: criar20({ digitos: { fat: "1010", alu: "", recP: "" }, pct: "5" }),
    esperado: semana(20, nova20({ fat: 1010, alu: 0, recP: 0, pct: 5 })),
    aviso: "Semana 20 guardada",
    // frota 50,5 cêntimos; lucro 959,5 cêntimos, o meio arredonda para cima: 960 = € 9,60
    lucroDepois: { n: 20, texto: "€ 9,60" },
  },
  // ---- apagar semana ----
  {
    nome: "apagar a semana 16 (sem lançamento): pergunta e apaga",
    operacao: { tipo: "apagarSemana", n: 16 },
    esperado: { pacote: { [S(16)]: null } },
    pergunta: "Apagar a semana 16?",
    aviso: "Semana apagada",
  },
  {
    nome: "recusa: apagar a semana 17, que já está registada nas finanças (nem pergunta)",
    operacao: { tipo: "apagarSemana", n: 17 },
    esperado: { recusado: "Desfaça o lançamento antes de apagar a semana." },
    semPergunta: true,
    igualNaWeb: true,
  },
  // ---- Segurança Social ----
  {
    nome: "Seg. Social: registar 150,00 no mês de hoje (julho)",
    operacao: { tipo: "segSocial", digitos: "15000" },
    esperado: { pacote: { [SEG("2026-07")]: 15000 } },
    aviso: "Seg. Social registada",
  },
  {
    nome: "Seg. Social: substituir a de junho (120,00 passa a 135,50)",
    operacao: { tipo: "segSocial", mes: "2026-06", digitos: "13550" },
    esperado: { pacote: { [SEG("2026-06")]: 13550 } },
    aviso: "Seg. Social registada",
  },
  {
    nome: "Seg. Social: 0 apaga a de junho",
    operacao: { tipo: "segSocial", mes: "2026-06", digitos: "0" },
    esperado: { pacote: { [SEG("2026-06")]: null } },
    aviso: "Seg. Social apagada",
  },
  {
    nome: "recusa: Seg. Social com o campo vazio",
    operacao: { tipo: "segSocial", digitos: "" },
    esperado: { recusado: "Escreva o valor." },
    semMensagemNaWeb: true,
  },
  // ---- despesas do TVDE ----
  {
    nome: "despesa «Pneus» de 89,90, com a data de hoje",
    operacao: { tipo: "criarDespesa", digitos: "8990", descricao: "Pneus" },
    esperado: {
      pacote: { "tvde/despesas/ID_1": { data: "2026-07-15", descricao: "Pneus", valor: 8990 } },
    },
    aviso: "Despesa TVDE registada",
  },
  {
    nome: "despesa com espaços nas pontas: a nativa apara, a web grava-os",
    operacao: { tipo: "criarDespesa", digitos: "1250", descricao: "  Lavagem completa  " },
    esperado: {
      pacote: {
        "tvde/despesas/ID_1": { data: "2026-07-15", descricao: "Lavagem completa", valor: 1250 },
      },
    },
    naWeb: {
      pacote: {
        "tvde/despesas/ID_1": {
          data: "2026-07-15",
          descricao: "  Lavagem completa  ",
          valor: 1250,
        },
      },
    },
    aviso: "Despesa TVDE registada",
  },
  {
    nome: "apagar a despesa «Lavagem»: pergunta e apaga",
    operacao: { tipo: "apagarDespesa", id: "d1" },
    esperado: { pacote: { "tvde/despesas/d1": null } },
    pergunta: "Apagar Lavagem?",
    aviso: "Despesa apagada",
  },
  {
    nome: "recusa: despesa com valor 0",
    operacao: { tipo: "criarDespesa", digitos: "0", descricao: "Pneus" },
    esperado: { recusado: "Valor inválido." },
    igualNaWeb: true,
  },
  {
    nome: "recusa: despesa sem valor",
    operacao: { tipo: "criarDespesa", digitos: "", descricao: "Pneus" },
    esperado: { recusado: "Valor inválido." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: despesa sem descrição",
    operacao: { tipo: "criarDespesa", digitos: "1250", descricao: "" },
    esperado: { recusado: "Descrição obrigatória." },
    semMensagemNaWeb: true,
  },
  {
    nome: "recusa: despesa com a descrição só de espaços (a web grava-a tal e qual)",
    operacao: { tipo: "criarDespesa", digitos: "1250", descricao: "   " },
    esperado: { recusado: "Descrição obrigatória." },
    naWeb: {
      pacote: { "tvde/despesas/ID_1": { data: "2026-07-15", descricao: "   ", valor: 1250 } },
    },
  },
  // ---- conta destino e fonte ----
  {
    nome: "conta destino: escolher «Banco Verde · Crédito»",
    operacao: { tipo: "escolherConta", conta: "cartao-verde", nome: "Banco Verde · Crédito" },
    esperado: { pacote: { "tvde/cfg/contaReceita": "cartao-verde" } },
    aviso: "Conta destino guardada",
  },
  {
    nome: "conta destino: com a guardada já apagada da lista, escolher outra grava",
    operacao: { tipo: "escolherConta", conta: "cartao-verde", nome: "Banco Verde · Crédito" },
    cfgTvde: { contaReceita: "conta-velha" },
    esperado: { pacote: { "tvde/cfg/contaReceita": "cartao-verde" } },
    aviso: "Conta destino guardada",
  },
  {
    nome: "fonte da receita: escolher «Vencimento»",
    operacao: { tipo: "escolherFonte", fonte: "Vencimento" },
    esperado: { pacote: { "tvde/cfg/fonteReceita": "Vencimento" } },
    aviso: "Fonte da receita guardada",
  },
  {
    nome: "fonte da receita: com a guardada («Antiga») fora da lista, escolher «Extra» grava",
    operacao: { tipo: "escolherFonte", fonte: "Extra" },
    cfgTvde: { fonteReceita: "Antiga" },
    esperado: { pacote: { "tvde/cfg/fonteReceita": "Extra" } },
    aviso: "Fonte da receita guardada",
  },
  // ---- recusas da semana: a nativa é mais estrita; a web grava o que lê (pergunta 39) ----
  {
    nome: "recusa: % frota vazia (a web grava 0 %, o que muda o dinheiro em silêncio)",
    operacao: criar20({ pct: "" }),
    esperado: { recusado: FRASE_PCT_VAZIA },
    naWeb: semana(20, nova20({ pct: 0 })),
  },
  {
    nome: "recusa: % frota acima de 100",
    operacao: criar20({ pct: "101" }),
    esperado: { recusado: "A % frota vai de 0 a 100." },
    naWeb: semana(20, nova20({ pct: 101 })),
  },
  {
    nome: "recusa: % frota «12abc» (a web lê 12)",
    operacao: criar20({ pct: "12abc" }),
    esperado: { recusado: "% frota inválida." },
    naWeb: semana(20, nova20({ pct: 12 })),
  },
  {
    nome: "recusa: horas «12abc» (a web lê 12)",
    operacao: criar20({ horas: "12abc" }),
    esperado: { recusado: "Horas inválidas." },
    naWeb: semana(20, nova20({ horas: 12 })),
  },
  {
    nome: "recusa: horas «1e2» (a web lê 100)",
    operacao: criar20({ horas: "1e2" }),
    esperado: { recusado: "Horas inválidas." },
    naWeb: semana(20, nova20({ horas: 100 })),
  },
  {
    nome: "recusa: horas negativas",
    operacao: criar20({ horas: "-1" }),
    esperado: { recusado: "Horas inválidas." },
    naWeb: semana(20, nova20({ horas: -1 })),
  },
  {
    nome: "recusa: horas com mais de 10 caracteres",
    operacao: criar20({ horas: "1234567890,5" }),
    esperado: { recusado: "Horas inválidas." },
    naWeb: semana(20, nova20({ horas: 1234567890.5 })),
  },
  {
    nome: "recusa: viagens «7,5» (a web lê 7)",
    operacao: criar20({ viag: "7,5" }),
    esperado: { recusado: "Viagens inválidas." },
    naWeb: semana(20, nova20({ viag: 7 })),
  },
  {
    nome: "recusa: viagens «12abc» (a web lê 12)",
    operacao: criar20({ viag: "12abc" }),
    esperado: { recusado: "Viagens inválidas." },
    naWeb: semana(20, nova20({ viag: 12 })),
  },
];

// ---------------------------------------------------------------------------------------------
// A conta depois de um pacote
// ---------------------------------------------------------------------------------------------

/** A conta TVDE depois de aplicar os pacotes pela ordem, como o RTDB a guardaria (caminhos
 *  `tvde/semanas/{n}`, `tvde/segPorMes/{mês}`, `tvde/despesas/{id}` e `tvde/cfg/{campo}`; `null`
 *  apaga). Serve para ver o que o ecrã mostra depois de gravar. */
export function dadosDepois(dados: DadosTvde, pacotes: Record<string, unknown>[]): DadosTvde {
  const novo = structuredClone(dados);
  for (const pacote of pacotes) {
    for (const [caminho, valor] of Object.entries(pacote)) {
      const [raiz, parte, chave, ...resto] = caminho.split("/");
      if (raiz !== "tvde" || chave === undefined || resto.length > 0)
        throw new Error(`Caminho fora do TVDE: ${caminho}`);
      if (parte === "semanas") {
        if (valor === null) delete novo.semanas[chave];
        else novo.semanas[chave] = structuredClone(valor as SemanaTvde);
      } else if (parte === "segPorMes") {
        if (valor === null) delete novo.segPorMes[chave];
        else novo.segPorMes[chave] = valor as number;
      } else if (parte === "cfg") {
        (novo.cfg as unknown as Record<string, unknown>)[chave] = valor;
      } else if (parte === "despesas") {
        novo.despesas = novo.despesas.filter((d) => d.id !== chave);
        if (valor !== null) {
          novo.despesas.push({
            ...(valor as { data: IsoDate; descricao: string; valor: number }),
            id: chave,
          });
        }
      } else {
        throw new Error(`Parte do TVDE desconhecida: ${caminho}`);
      }
    }
  }
  return novo;
}
