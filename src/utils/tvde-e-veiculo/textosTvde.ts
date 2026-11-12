// O que o ecrã TVDE mostra, em funções puras, para a app nativa (P8b, só leitura). A web faz as
// mesmas contas e monta os mesmos textos dentro de `pages/Tvde.tsx` (que NÃO usa este ficheiro e
// mantém as suas cópias; ver `PENDENCIAS.md`): aqui estão copiados de lá, com a ordem, as frases e
// os separadores iguais. A prova de que os dois dão o mesmo é `testes/casosTvde.ts`.
//
// Nada aqui grava nem muda a fórmula: os números vêm de `tvde.ts` (a fórmula é da folha de cálculo
// do Gabriel e não se toca). `calcularSemana` dá FRAÇÕES de cêntimo e os totais somam essas
// frações; só `eurTvde` arredonda, e só para mostrar. Por isso nada aqui arredonda antes de somar
// e nunca se usa `formatMoney` com estes valores (escreve mal as frações e trata o -0 de outra
// maneira). O TVDE é SEMPRE em euros, mesmo que a conta use outra moeda.
//
// O dinheiro chega aos montadores já pelos `Formatadores` de quem chama (`ver` é o que se desenha,
// `ler` o que o leitor de ecrã diz): o modo discreto da nativa troca os euros por `••••` e por
// «valor oculto» sem mexer aqui. Horas, viagens, números de semana, datas e percentagens nunca se
// escondem.

import type { Cents, ConfigConta, DadosTvde, IsoDate, SemanaTvde, YearMonth } from "../../types";
import { nomeAtualDoMetodo } from "../cartoes-e-parcelas/instituicoes";
import { semQuebra } from "../dinheiro/money";
import { rotuloMes } from "../lancamentos/calculos";
import {
  calcularSemana,
  dadosPorMes,
  dadosPorPeriodo,
  numerosDasSemanas,
  rotuloDaSemana,
  rotuloDoPeriodo,
  semanaDeHoje,
  totaisPerformance,
} from "./tvde";
import type { Formatadores } from "./textosVeiculo";

export type { Formatadores };

/** Moeda FIXA em EUR (seção 4.4): este módulo NÃO segue a moeda da conta. Cópia literal do `eur`
 *  de `pages/Tvde.tsx`. Arredonda ANTES de tirar o sinal, por isso um valor entre -0,5 e 0
 *  cêntimos dá «−€ 0,00»; e `Math.round` leva os meios para cima (-12,5 dá 12, «−€ 0,12»). */
export function eurTvde(cents: number): string {
  const negativo = cents < 0;
  const abs = Math.abs(Math.round(cents));
  const unidades = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativo ? "−" : ""}€ ${unidades},${(abs % 100).toString().padStart(2, "0")}`;
}

/** O dinheiro como a web o mostra: sempre `eurTvde`, para ver e para ler. */
export const FORMATADORES_TVDE: Formatadores = { ver: eurTvde, ler: eurTvde };

export type AbaTvde = "semanas" | "meses" | "periodos" | "extras";

/** As 4 abas pela ordem da web. */
export const ABAS_TVDE = [
  ["semanas", "Semanas"],
  ["meses", "Meses"],
  ["periodos", "Períodos"],
  ["extras", "Extras"],
] as const satisfies readonly (readonly [AbaTvde, string])[];

/** «Hoje» como a data de calendário que `semanaDeHoje` espera, a partir de `hojeIso` (a única
 *  fonte da data de hoje). `semanaDeHoje` só usa o dia, por isso é igual ao `new Date()` da web. */
export function hojeComoData(hoje: IsoDate): Date {
  const [a, m, d] = hoje.split("-").map(Number);
  return new Date(a, m - 1, d);
}

/** As frases fixas, as da web. */
export const NOTA_EUR = "Valores sempre em EUR — este módulo não segue a moeda da conta.";
export const NOTA_MESES = "Semanas de teste contam aqui (dinheiro real); só ficam fora das médias.";
export const VAZIO_MESES = "Sem meses ainda.";
export const VAZIO_PERIODOS = "Sem períodos ainda.";

/** O destaque no topo: a semana de hoje se estiver registada, senão a MAIS RECENTE registada (a de
 *  número mais alto, mesmo que seja no futuro). Sem nenhuma semana, nada. */
export interface DestaqueTvde {
  n: number;
  rotulo: string;
  valor: string;
  valorLido: string;
  /** Horas, €/h, viagens e €/viagem, por esta ordem; «—» quando não há horas ou viagens. */
  chips: string[];
  chipsLidos: string[];
}

export function destaqueDoTvde(
  dados: DadosTvde,
  hoje: Date,
  f: Formatadores,
): DestaqueTvde | null {
  const { cfg, semanas } = dados;
  const numeros = numerosDasSemanas(semanas);
  const semanaAtualN = semanaDeHoje(cfg.inicioSemana1, hoje);
  const ultima = numeros.length ? numeros[numeros.length - 1] : null;
  const n = semanas[String(semanaAtualN)] ? semanaAtualN : ultima;
  if (n === null) return null;
  const w = semanas[String(n)];
  const c = calcularSemana(w, cfg.pctFrota);
  const horas = `${w.horas || 0}h`;
  const viagens = `${w.viag || 0} viagens`;
  const porHora = (g: (c: Cents) => string) =>
    c.ganhosPorHora !== null ? `${g(c.ganhosPorHora)}/h` : "—";
  const porViagem = (g: (c: Cents) => string) =>
    c.eurPorViagem !== null ? `${g(c.eurPorViagem)}/viag.` : "—";
  return {
    n,
    rotulo: `Lucro — Semana ${n} (${rotuloDaSemana(cfg.inicioSemana1, n)})${w.teste ? " · TESTE" : ""}`,
    valor: f.ver(c.lucro),
    valorLido: f.ler(c.lucro),
    chips: [horas, porHora(f.ver), viagens, porViagem(f.ver)],
    chipsLidos: [horas, porHora(f.ler), viagens, porViagem(f.ler)],
  };
}

/** Um dos 4 quadros. `semEuros`: o valor não é dinheiro («—»), o modo discreto não o esconde. */
export interface KpiTvde {
  rotulo: string;
  valor: string;
  tom?: "tvde";
  semEuros?: boolean;
}

/** Os 4 quadros pela ordem da web. Semanas de teste ficam fora (`totaisPerformance`). */
export function kpisDoTvde(dados: DadosTvde, formatar: (cents: Cents) => string): KpiTvde[] {
  const { cfg, semanas, segPorMes } = dados;
  const t = totaisPerformance(semanas, segPorMes, cfg.inicioSemana1, cfg.pctFrota);
  return [
    { rotulo: "Lucro (sem testes)", valor: formatar(t.lucro), tom: "tvde" },
    { rotulo: "Média/semana", valor: formatar(t.mediaSemana) },
    {
      rotulo: "Média €/hora",
      valor: t.mediaPorHora ? formatar(t.mediaPorHora) : "—",
      semEuros: !t.mediaPorHora,
    },
    { rotulo: "Líquido", valor: formatar(t.lucroLiquido) },
  ];
}

export interface Vazio {
  mensagem: string;
  sub: string;
}

export interface LinhaSemana {
  n: number;
  nome: string;
  teste: boolean;
  detalhe: string;
  detalheLido: string;
  valor: string;
  valorLido: string;
}

/** As semanas da mais recente para a mais antiga (por número, não por texto), as primeiras
 *  `visiveis`. `total` é quantas há (para o «Ver mais»). Sem nenhuma, `vazio` diz a semana atual. */
export function linhasDasSemanas(entrada: {
  dados: DadosTvde;
  hoje: Date;
  formatadores: Formatadores;
  visiveis: number;
}): { linhas: LinhaSemana[]; total: number; vazio: Vazio | null } {
  const { dados, hoje, formatadores: f, visiveis } = entrada;
  const { cfg, semanas } = dados;
  const desc = [...numerosDasSemanas(semanas)].reverse();
  const detalhe = (w: SemanaTvde, g: (c: Cents) => string) => {
    const c = calcularSemana(w, cfg.pctFrota);
    return [`Fat. ${g(w.fat)}`, `Receita ${g(c.receita)}`, `Custos ${g(c.custos)}`]
      .map(semQuebra)
      .join(" · ");
  };
  const linhas = desc.slice(0, visiveis).map((n): LinhaSemana => {
    const w = semanas[String(n)];
    const c = calcularSemana(w, cfg.pctFrota);
    return {
      n,
      nome: `Semana ${n} · ${rotuloDaSemana(cfg.inicioSemana1, n)}`,
      teste: w.teste ?? false,
      detalhe: detalhe(w, f.ver),
      detalheLido: detalhe(w, f.ler),
      valor: f.ver(c.lucro),
      valorLido: f.ler(c.lucro),
    };
  });
  const atual = semanaDeHoje(cfg.inicioSemana1, hoje);
  return {
    linhas,
    total: desc.length,
    vazio:
      desc.length === 0
        ? {
            mensagem: "Nenhuma semana registada",
            sub: `A semana atual é a ${atual} (${rotuloDaSemana(cfg.inicioSemana1, atual)}).`,
          }
        : null,
  };
}

/** Uma linha das tabelas de Meses e Períodos: o nome e três colunas, a última em destaque (o
 *  Líquido ou o Lucro, a negrito na web). */
export interface ColunaTabela {
  rotulo: string;
  valor: string;
  lido: string;
}
export interface LinhaTabela {
  id: string;
  nome: string;
  /** O mês escolhido no cabeçalho (só nos Meses). */
  destacada: boolean;
  colunas: ColunaTabela[];
}

/** Os meses de pagamento (dinheiro real: as semanas de teste contam), do mais antigo para o mais
 *  recente. «—» quando o mês não tem Seg. Social. */
export function linhasDosMeses(
  dados: DadosTvde,
  f: Formatadores,
  mesVisivel: YearMonth,
): LinhaTabela[] {
  const { cfg, semanas, segPorMes } = dados;
  return dadosPorMes(semanas, segPorMes, cfg.inicioSemana1, cfg.pctFrota).map((m) => ({
    id: m.mes,
    nome: rotuloMes(m.mes),
    destacada: m.mes === mesVisivel,
    colunas: [
      { rotulo: "Lucro", valor: f.ver(m.lucro), lido: f.ler(m.lucro) },
      {
        rotulo: "Seg. Social",
        valor: m.seg ? `− ${f.ver(m.seg)}` : "—",
        lido: m.seg ? `− ${f.ler(m.seg)}` : "—",
      },
      { rotulo: "Líquido", valor: f.ver(m.liquido), lido: f.ler(m.liquido) },
    ],
  }));
}

/** Os períodos de 4 semanas (dinheiro real), do primeiro para o último: «P{n} · intervalo». */
export function linhasDosPeriodos(dados: DadosTvde, f: Formatadores): LinhaTabela[] {
  const { cfg, semanas } = dados;
  return dadosPorPeriodo(semanas, cfg.pctFrota).map((p) => ({
    id: String(p.periodo),
    nome: `P${p.periodo} · ${rotuloDoPeriodo(cfg.inicioSemana1, p.periodo)}`,
    destacada: false,
    colunas: [
      { rotulo: "Faturação", valor: f.ver(p.fat), lido: f.ler(p.fat) },
      { rotulo: "Receita", valor: f.ver(p.receita), lido: f.ler(p.receita) },
      { rotulo: "Lucro", valor: f.ver(p.lucro), lido: f.ler(p.lucro) },
    ],
  }));
}

export interface ItemExtra {
  id: string;
  nome: string;
  valor: string;
  valorLido: string;
}

/** A aba Extras: o que a web deixa escolher e escrever, aqui só para ver. */
export interface ExtrasTvde {
  conta: {
    titulo: string;
    nota: string;
    /** A frase quando a conta não tem contas configuradas (e então não há `valor`). */
    aviso?: string;
    /** O nome ATUAL da conta destino, ou «—» sem conta escolhida ou se ela já não está na lista. */
    valor?: string;
  };
  fonte: { titulo: string; nota: string; valor: string };
  segSocial: { titulo: string; nota: string; itens: ItemExtra[] };
  despesas: { titulo: string; nota: string; itens: ItemExtra[] };
}

export function extrasDoTvde(entrada: {
  dados: DadosTvde;
  cfgConta: Pick<ConfigConta, "contasCartoes" | "instituicoes">;
  formatadores: Formatadores;
}): ExtrasTvde {
  const { dados, cfgConta, formatadores: f } = entrada;
  const { cfg, segPorMes, despesas } = dados;
  const { contasCartoes, instituicoes } = cfgConta;
  const destino = cfg.contaReceita;
  const conta: ExtrasTvde["conta"] = {
    titulo: "Conta destino da receita",
    nota: "Onde a receita registada da semana (aba Semanas) entra nas finanças.",
  };
  if (contasCartoes.length === 0) {
    conta.aviso =
      "Configure suas contas em Definições antes de escolher a conta destino da receita do TVDE.";
  } else {
    conta.valor =
      destino && contasCartoes.includes(destino)
        ? nomeAtualDoMetodo({ instituicoes }, destino)
        : "—";
  }
  return {
    conta,
    fonte: {
      titulo: "Fonte da receita",
      nota: "Qual fonte usar ao registar a receita da semana (TVDE) nas finanças — evita duplicar categoria com uma fonte que já usa.",
      valor: cfg.fonteReceita ?? "TVDE",
    },
    segSocial: {
      titulo: "Segurança Social (por mês de pagamento)",
      nota: "Registar no mês em que o valor saiu da conta — normalmente o trimestre anterior.",
      // Do mês mais recente para o mais antigo, como a web.
      itens: Object.entries(segPorMes)
        .sort(([a], [b]) => (a < b ? 1 : -1))
        .map(([m, v]) => ({
          id: m,
          nome: rotuloMes(m),
          valor: f.ver(v),
          valorLido: f.ler(v),
        })),
    },
    despesas: {
      titulo: "Despesas do TVDE",
      nota: "Separadas das Despesas gerais — específicas do trabalho de motorista.",
      // Pela ordem em que estão guardadas.
      itens: despesas.map((d) => ({
        id: d.id,
        nome: `${d.descricao} · ${d.data.slice(8, 10)}/${d.data.slice(5, 7)}`,
        valor: f.ver(d.valor),
        valorLido: f.ler(d.valor),
      })),
    },
  };
}
