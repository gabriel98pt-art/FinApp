// Prova de paridade do que o ecrã TVDE faz com a RECEITA da semana nas finanças (fase P8f, dinheiro):
// registar a receita e desfazer o lançamento. Os mesmos casos correm em três sítios:
//  - na web de verdade (`pages/TvdeLancamentoParidade.test.tsx`: monta a página `Tvde`, serviços a
//    sério e só o ponto de escrita simulado);
//  - na app nativa (`movel/ecras/EcraTvdeLancamento.test.tsx`, jest, também com os serviços);
//  - na lógica (`services/tvdeLancamento.test.ts`): `receitaParaLancar` mais o serviço da web.
//
// Cada pacote esperado está escrito À MÃO, caminho a caminho, em CÊNTIMOS: nunca se obtém chamando as
// funções sob teste. O `push` do Firebase é simulado com ids que se contam desde 1 (`ID_1`). «Hoje» é
// 15/07/2026. Os três têm de dar o MESMO pacote (`canonico`, chaves por ordem), escrito pelo
// `update` da raiz da conta: nada vai pela caixa de saída (`gravarPatch`). Onde a web e a nativa
// DIFEREM de propósito, o caso diz-o: `naWeb` (o que a web faz) e `soNativa` (a página da web não
// chega lá: o menu só oferece «Desfazer lançamento» a uma semana registada e nunca oferece
// «Registar receita» a uma semana que não existe).
//
// A CONTA (fictícia). A semana 1 começa em 02/03/2026, por isso a 16 é de 15/06 a 21/06 e a 17 de
// 22/06 a 28/06. cfg do TVDE: pctFrota 6, aluguel 260,00, conta destino «conta-azul», fonte «TVDE».
//  Semana 16 (SEM lançamento): fat 480,00, port 0, alu 260,00, recF 0, extra 10,00, gorj 5,00, recP
//   35,50, pct 6. Receita = 480,00 - 6 % (28,80) - 260,00 = 191,20. O extra, as gorjetas e a recarga
//   própria NÃO entram: são coisa do lucro (que seria 191,20 - 35,50 + 10,00 = 165,70).
//  Semana 17: REGISTADA nas finanças com a receita «recA» (a que se desfaz).
//  Contas: «conta-azul» (Banco Azul), «cartao-verde» e «conta-verde» (Banco Verde); fontes TVDE,
//  Vencimento e Extra.
//
// Os casos com fração usam a % frota 50 (ou 60), que o binário escreve sem erro, para o ,5 ser exato:
// `Math.round` leva o meio para cima (100,5 dá 101) e nos negativos para zero (-0,5 dá -0, -1,5 dá
// -1, -12,5 dá -12). A nativa recusa o que arredonda a 0 ou menos («Esta semana não tem receita
// para registar.»); a web lança de qualquer maneira (pergunta 41), por isso esses casos têm `naWeb`.

import type { ConfigConta, ConfigTvde, DadosTvde, IsoDate, SemanaTvde } from "../types";
import { cfgContaTvde, cfgTvde, INSTITUICOES_TVDE } from "./casosTvde";

export const HOJE_TVDE_LANCAMENTO: IsoDate = "2026-07-15";

/** A configuração da CONTA: as três contas, as instituições e as três fontes. */
export function cfgContaTvdeLancamento(parte: Partial<ConfigConta> = {}): ConfigConta {
  return {
    ...cfgContaTvde,
    contasCartoes: ["conta-azul", "cartao-verde", "conta-verde"],
    instituicoes: INSTITUICOES_TVDE,
    fontesReceita: ["TVDE", "Vencimento", "Extra"],
    modoDiscreto: false,
    ...parte,
  };
}

const sem = (parte: Partial<SemanaTvde>): SemanaTvde => ({
  fat: 0,
  port: 0,
  alu: 0,
  recF: 0,
  extra: 0,
  gorj: 0,
  recP: 0,
  horas: 0,
  viag: 0,
  pct: 6,
  ...parte,
});

/** A semana 16 como a conta a tem; `parte` muda o que o caso precisa. */
const SEMANA_16: SemanaTvde = sem({ fat: 48000, alu: 26000, extra: 1000, gorj: 500, recP: 3550 });

/** A conta TVDE de um caso (cópia: os testes escrevem nela). */
export function contaTvdeLancamento(
  c: Pick<CasoTvdeLancamento, "semana16" | "cfgTvde">,
): DadosTvde {
  return structuredClone<DadosTvde>({
    cfg: { ...cfgTvde, contaReceita: "conta-azul", fonteReceita: "TVDE", ...c.cfgTvde },
    semanas: {
      "16": { ...SEMANA_16, ...c.semana16 },
      "17": sem({ fat: 35000, alu: 26000 }),
    },
    segPorMes: {},
    lancamentos: { "17": "recA" },
    despesas: [],
  });
}

export type OperacaoTvdeLancamento =
  { tipo: "registar"; n: number } | { tipo: "desfazer"; n: number };

/** O que se espera: UM pacote (caminho e valor; `null` apaga) ou a frase de uma recusa, sem pacote. */
export type EsperadoTvdeLancamento = { pacote: Record<string, unknown> } | { recusado: string };

export interface CasoTvdeLancamento {
  nome: string;
  operacao: OperacaoTvdeLancamento;
  esperado: EsperadoTvdeLancamento;
  /** Muda a semana 16 da conta do caso. */
  semana16?: Partial<SemanaTvde>;
  /** Muda a configuração do TVDE (a conta destino ou a fonte guardada). */
  cfgTvde?: Partial<ConfigTvde>;
  /** Muda a configuração da conta (as instituições). */
  cfgConta?: Partial<ConfigConta>;
  /** O aviso que a pessoa vê quando dá certo (a web e a nativa dizem o mesmo). */
  aviso?: string;
  /** A pergunta de registar, com o valor arredondado (a web e a nativa dizem a mesma). */
  pergunta?: string;
  /** A nativa recusou antes de perguntar: nenhuma pergunta aparece. */
  semPergunta?: boolean;
  /** O que a WEB faz de diferente, de propósito. */
  naWeb?: EsperadoTvdeLancamento;
  /** A pergunta da web quando é diferente (a web pergunta mesmo do que a nativa recusa). */
  perguntaNaWeb?: string;
  /** A página da web não chega a este caso. */
  soNativa?: boolean;
  /** A receita já não está na lista de receitas (outro aparelho apagou-a): desfazer apaga a marca na mesma. */
  semReceitaNaLista?: boolean;
  /** A conta muda depois de a pessoa decidir e antes de a escrita (outro aparelho): só a nativa o vê. */
  entretanto?: (dados: DadosTvde) => DadosTvde;
}

const RECEITA = "receitas/ID_1";
const MARCA_16 = "tvde/lancamentos/16";
const DESCRICAO_16 = "TVDE — Semana 16 (15/06 – 21/06)";

/** O pacote de registar a semana 16: a receita nova e a marca, juntas. */
const registo16 = (valor: number, parte: { conta?: string; fonte?: string } = {}) => ({
  pacote: {
    [RECEITA]: {
      conta: parte.conta ?? "conta-azul",
      data: HOJE_TVDE_LANCAMENTO,
      descricao: DESCRICAO_16,
      fonte: parte.fonte ?? "TVDE",
      valor,
    },
    [MARCA_16]: "ID_1",
  },
});

const REGISTAR_16: OperacaoTvdeLancamento = { tipo: "registar", n: 16 };
const FRASE_SEM_RECEITA = "Esta semana não tem receita para registar.";
const AVISO_REGISTAR = "Receita registada nas finanças";
const AVISO_DESFAZER = "↩ Lançamento desfeito";
const perguntaDe = (valor: string) =>
  `Registar ${valor} como receita nas finanças?\n\nSemana 16 (15/06 – 21/06).`;

export const CASOS_TVDE_LANCAMENTO: CasoTvdeLancamento[] = [
  // ---- registar ----
  {
    nome: "receita inteira: 191,20 (o extra, as gorjetas e a recarga própria ficam de fora)",
    operacao: REGISTAR_16,
    esperado: registo16(19120),
    pergunta: perguntaDe("€ 191,20"),
    aviso: AVISO_REGISTAR,
  },
  {
    nome: "fração ,5 sobe: 100,5 cêntimos registam-se como 101",
    operacao: REGISTAR_16,
    // frota 201 x 50 % = 100,5; receita 201 - 100,5 = 100,5 cêntimos
    semana16: { fat: 201, port: 0, alu: 0, extra: 0, gorj: 0, recP: 0, pct: 50 },
    esperado: registo16(101),
    pergunta: perguntaDe("€ 1,01"),
    aviso: AVISO_REGISTAR,
  },
  {
    nome: "fração ,4 desce: 4000,4 cêntimos registam-se como 4000",
    operacao: REGISTAR_16,
    // frota 10001 x 60 % = 6000,6; receita 10001 - 6000,6 = 4000,4 cêntimos
    semana16: { fat: 10001, port: 0, alu: 0, extra: 0, gorj: 0, recP: 0, pct: 60 },
    esperado: registo16(4000),
    pergunta: perguntaDe("€ 40,00"),
    aviso: AVISO_REGISTAR,
  },
  {
    nome: "fonte vazia na configuração: a receita vai para «TVDE»",
    operacao: REGISTAR_16,
    cfgTvde: { fonteReceita: "" },
    esperado: registo16(19120, { fonte: "TVDE" }),
    pergunta: perguntaDe("€ 191,20"),
    aviso: AVISO_REGISTAR,
  },
  {
    nome: "fonte «Extra» escolhida: a receita vai para «Extra»",
    operacao: REGISTAR_16,
    cfgTvde: { fonteReceita: "Extra" },
    esperado: registo16(19120, { fonte: "Extra" }),
    pergunta: perguntaDe("€ 191,20"),
    aviso: AVISO_REGISTAR,
  },
  {
    nome: "conta renomeada (a instituição passou a «Banco Azul Novo»): a receita leva o id da conta, que não mudou",
    operacao: REGISTAR_16,
    cfgConta: {
      instituicoes: [
        { id: "i1", nome: "Banco Azul Novo", metodos: [{ id: "conta-azul", tipo: "debito" }] },
        INSTITUICOES_TVDE[1],
      ],
    },
    esperado: registo16(19120, { conta: "conta-azul" }),
    pergunta: perguntaDe("€ 191,20"),
    aviso: AVISO_REGISTAR,
  },
  // ---- receita 0 ou negativa: a nativa recusa, a web lança (pergunta 41) ----
  {
    nome: "recusa: receita 0 (a web lança 0,00)",
    operacao: REGISTAR_16,
    semana16: { fat: 26000, alu: 26000, extra: 0, gorj: 0, recP: 0, pct: 0 },
    esperado: { recusado: FRASE_SEM_RECEITA },
    semPergunta: true,
    // 26000 - 0 - 26000 = 0
    naWeb: registo16(0),
    perguntaNaWeb: perguntaDe("€ 0,00"),
  },
  {
    nome: "recusa: receita -0,5 cêntimos arredonda a -0 (a web grava 0)",
    operacao: REGISTAR_16,
    // frota 1 x 50 % = 0,5; receita 1 - 0,5 - 1 = -0,5
    semana16: { fat: 1, alu: 1, extra: 0, gorj: 0, recP: 0, pct: 50 },
    esperado: { recusado: FRASE_SEM_RECEITA },
    semPergunta: true,
    naWeb: registo16(0),
    perguntaNaWeb: perguntaDe("€ 0,00"),
  },
  {
    nome: "recusa: receita -1,5 cêntimos arredonda a -1 (a web grava -1)",
    operacao: REGISTAR_16,
    // receita 1 - 0,5 - 2 = -1,5
    semana16: { fat: 1, alu: 2, extra: 0, gorj: 0, recP: 0, pct: 50 },
    esperado: { recusado: FRASE_SEM_RECEITA },
    semPergunta: true,
    naWeb: registo16(-1),
    perguntaNaWeb: perguntaDe("−€ 0,01"),
  },
  {
    nome: "recusa: receita -12,5 cêntimos arredonda a -12 (a web grava -12)",
    operacao: REGISTAR_16,
    // receita 1 - 0,5 - 13 = -12,5
    semana16: { fat: 1, alu: 13, extra: 0, gorj: 0, recP: 0, pct: 50 },
    esperado: { recusado: FRASE_SEM_RECEITA },
    semPergunta: true,
    naWeb: registo16(-12),
    perguntaNaWeb: perguntaDe("−€ 0,12"),
  },
  // ---- outras recusas ----
  {
    nome: "recusa: a semana 17 já está registada nas finanças",
    operacao: { tipo: "registar", n: 17 },
    esperado: { recusado: "Semana já registada nas finanças." },
    semPergunta: true,
    soNativa: true,
  },
  {
    nome: "recusa: a semana 21 não existe",
    operacao: { tipo: "registar", n: 21 },
    esperado: { recusado: "Semana inexistente." },
    semPergunta: true,
    soNativa: true,
  },
  {
    nome: "recusa: sem conta destino configurada",
    operacao: REGISTAR_16,
    cfgTvde: { contaReceita: "" },
    esperado: {
      recusado: "Configure a conta destino da receita (aba Extras) antes de registar.",
    },
    semPergunta: true,
    // A web pergunta primeiro e só depois diz o mesmo; não grava.
    naWeb: { recusado: "Configure a conta destino da receita (aba Extras) antes de registar." },
    perguntaNaWeb: perguntaDe("€ 191,20"),
  },
  {
    nome: "recusa: a conta destino guardada já não existe na lista de contas (a web lança nela mesmo assim)",
    operacao: REGISTAR_16,
    cfgTvde: { contaReceita: "conta-velha" },
    esperado: { recusado: "A conta destino já não existe. Escolha outra na aba Extras." },
    semPergunta: true,
    naWeb: registo16(19120, { conta: "conta-velha" }),
    perguntaNaWeb: perguntaDe("€ 191,20"),
  },
  {
    nome: "recusa: a semana mudou entretanto (outro aparelho a editou depois da pergunta)",
    operacao: REGISTAR_16,
    // Depois da pergunta a faturação passa a 500,00: a receita seria 210,00 e não os 191,20 vistos.
    entretanto: (d) => ({
      ...d,
      semanas: { ...d.semanas, "16": { ...d.semanas["16"], fat: 50000 } },
    }),
    esperado: { recusado: "A semana mudou entretanto. Veja os valores e tente de novo." },
    pergunta: perguntaDe("€ 191,20"),
    soNativa: true,
  },
  // ---- desfazer ----
  {
    nome: "desfazer o lançamento da semana 17: apaga a receita e a marca, juntas",
    operacao: { tipo: "desfazer", n: 17 },
    esperado: { pacote: { "receitas/recA": null, "tvde/lancamentos/17": null } },
    aviso: AVISO_DESFAZER,
  },
  {
    nome: "desfazer quando a receita já foi apagada da lista (outro aparelho): apaga a marca na mesma",
    operacao: { tipo: "desfazer", n: 17 },
    semReceitaNaLista: true,
    esperado: { pacote: { "receitas/recA": null, "tvde/lancamentos/17": null } },
    aviso: AVISO_DESFAZER,
  },
  {
    nome: "recusa: o lançamento mudou entretanto (outro aparelho desfez e lançou outra vez: a marca já é «recB»)",
    operacao: { tipo: "desfazer", n: 17 },
    entretanto: (d) => ({ ...d, lancamentos: { ...d.lancamentos, "17": "recB" } }),
    esperado: { recusado: "O lançamento mudou entretanto. Veja a semana e tente de novo." },
    soNativa: true,
  },
];
