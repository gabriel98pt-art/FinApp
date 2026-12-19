// Os textos e as contas curtas que as abas Orçamento e Metas do Planeamento fazem à mão dentro do
// JSX (`pages/Planejamento.tsx`, `components/OrcamentoCard.tsx`, `components/ResumoAnual.tsx`), em
// funções puras para a app nativa (`movel/`) as usar sem repetir conta. A web mantém as suas cópias:
// passar a usar estas é um passo à parte (ver `PENDENCIAS.md`). Os números base vêm de
// `statusOrcamentoMes`, `calcularMetaMensal`, `taxaPoupanca`, `totalFundos` e `poupancaMeses`.
//
// Todo o dinheiro entra por `formatar` (cêntimos para texto): quem chama decide se mostra o valor,
// as bolinhas do modo discreto ou «valor oculto» para o leitor de ecrã.

import type {
  Cents,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  Fundo,
  IsoDate,
  Parcela,
  Receita,
  YearMonth,
} from "../../types";
import type { Cartoes } from "../lancamentos/contagemCartoes";
import { VALOR_OCULTO_LIDO, type Formatar } from "../analise/textosAnalise";
import { formatCents } from "../dinheiro/money";
import { diasDoMes, diasEntre, rotuloMes } from "../lancamentos/calculos";
import { janelaResumoAnual, resultadoDoMes } from "../lancamentos/resumoMensal";
import type { TomKpi } from "./kpis";
import type { MetaMensal, TotalFundos } from "./metas";
import { LIMIAR_PERTO_ORCAMENTO, type StatusOrcamento } from "./orcamento";

/** Um KPI como a web o desenha (`KpiCard`). `semEuros`: o valor não é dinheiro («Sem teto», «Definir», uma
 *  percentagem), por isso o modo discreto não o esconde. */
export interface KpiTexto {
  rotulo: string;
  /** Só quando o rótulo não é a chave da escolha do número em destaque (`constants/kpis.ts`). */
  chave?: string;
  valor: string;
  sub?: string;
  tom: TomKpi;
  semEuros: boolean;
}

// ---------------------------------------------------------------------------------------------
// Orçamento
// ---------------------------------------------------------------------------------------------

export interface ResumoOrcamento {
  /** O gasto das categorias QUE TÊM TETO (não o do mês todo). */
  gastoTotal: Cents;
  somaTetos: Cents;
  /** Há total mensal definido (maior que zero). */
  definido: boolean;
  /** O total mensal; 0 sem total. */
  total: Cents;
  /** Total menos gasto; 0 sem total. Negativo quando passou do plano. */
  restam: Cents;
  /** Gasto sobre o total, em %; 0 sem total. Passa de 100 quando estoura. */
  pctUsado: number;
  /** O total repartido pelos dias do mês, arredondado ao cêntimo; `null` sem total. */
  valorPorDia: Cents | null;
  diasNoMes: number;
}

/** As contas dos quatro cartões do Orçamento (`Planejamento.tsx`). */
export function resumoDoOrcamento(
  status: StatusOrcamento[],
  totalPlanejado: Cents | undefined,
  ym: YearMonth,
): ResumoOrcamento {
  const gastoTotal = status.reduce((s, c) => s + c.gasto, 0);
  const somaTetos = status.reduce((s, c) => s + c.teto, 0);
  const definido = totalPlanejado !== undefined && totalPlanejado > 0;
  const total = definido ? totalPlanejado : 0;
  const diasNoMes = diasDoMes(ym);
  return {
    gastoTotal,
    somaTetos,
    definido,
    total,
    restam: definido ? total - gastoTotal : 0,
    pctUsado: definido ? Math.round((gastoTotal / total) * 100) : 0,
    valorPorDia: definido ? Math.round(total / diasNoMes) : null,
    diasNoMes,
  };
}

/** Os quatro KPIs do Orçamento, com os mesmos rótulos, chaves e tons da web. Sem total definido, os
 *  três que dependem dele dizem «Sem teto» e o primeiro convida a definir. */
export function kpisDoOrcamento(r: ResumoOrcamento, formatar: Formatar): KpiTexto[] {
  const passou = r.definido && r.restam < 0;
  return [
    {
      rotulo: "Total dos tetos",
      chave: "Total",
      valor: r.definido ? formatar(r.total) : "Definir",
      // Com o teto definido o número já diz tudo; sem ele, o convite fica.
      sub: r.definido ? undefined : "Quanto pretende gastar por mês",
      tom: "acento",
      semEuros: !r.definido,
    },
    {
      rotulo: "Restam",
      valor: r.definido ? formatar(r.restam) : "Sem teto",
      sub: passou ? "passou do plano" : undefined,
      tom: passou ? "vermelho" : "verde",
      semEuros: !r.definido,
    },
    {
      rotulo: "% usado",
      valor: r.definido ? `${r.pctUsado}%` : "Sem teto",
      tom: r.definido && r.pctUsado > 100 ? "vermelho" : "neutro",
      semEuros: true,
    },
    {
      rotulo: "Valor/dia",
      valor:
        r.valorPorDia === null ? (r.definido ? "Sem dados" : "Sem teto") : formatar(r.valorPorDia),
      tom: "neutro",
      semEuros: !r.definido,
    },
  ];
}

/** O aviso de quando os tetos das categorias somam mais do que o total (o plano contradiz-se). */
export function avisoDoTotal(r: ResumoOrcamento, formatar: Formatar): string | null {
  return r.definido && r.somaTetos > r.total
    ? `Passou do total em ${formatar(r.somaTetos - r.total)}`
    : null;
}

export interface LinhaOrcamento {
  /** A largura do preenchimento da barra, 0 a 100 (a percentagem pode passar de 100). */
  larguraBarra: number;
  estourou: boolean;
  /** «Estourou», «Perto do limite» (a partir de `LIMIAR_PERTO_ORCAMENTO`) ou nada. */
  selo: "Estourou" | "Perto do limite" | null;
  pct: string;
}

/** O que a linha de uma categoria do orçamento desenha além dos valores. */
export function linhaDoOrcamento(s: StatusOrcamento): LinhaOrcamento {
  const perto = !s.estourado && s.pct >= LIMIAR_PERTO_ORCAMENTO;
  return {
    larguraBarra: Math.min(100, s.pct),
    estourou: s.estourado,
    selo: s.estourado ? "Estourou" : perto ? "Perto do limite" : null,
    pct: `${s.pct}%`,
  };
}

/** «€ 80,00 / € 100,00»: o gasto e o teto da categoria. */
export const textoGastoTeto = (s: Pick<StatusOrcamento, "gasto" | "teto">, formatar: Formatar) =>
  `${formatar(s.gasto)} / ${formatar(s.teto)}`;

/** O que o leitor de ecrã diz de uma linha do orçamento, de uma só vez:
 *  «Lazer, € 180,00 / € 50,00, 360%, Estourou». */
export function leituraDaLinhaOrcamento(
  categoria: string,
  s: StatusOrcamento,
  formatar: Formatar,
): string {
  const l = linhaDoOrcamento(s);
  return [categoria, textoGastoTeto(s, formatar), l.pct, l.selo].filter(Boolean).join(", ");
}

/** O texto de quando nenhuma categoria tem teto. */
export const TEXTO_SEM_TETOS = "Sem tetos. Toque em + para definir";

// ---------------------------------------------------------------------------------------------
// Metas
// ---------------------------------------------------------------------------------------------

export interface SeloMeta {
  texto: "Atingido" | "Não atingido" | "Ainda não começou" | "Na meta" | "Fora da meta";
  /** Mês fechado é veredicto (ícone e palavra); mês em curso é só palavra. */
  icone: "atingido" | "nao-atingido" | null;
  /** Verde (a meta foi atingida) ou vermelho (não). */
  ok: boolean;
}

/** O selo do cartão da meta: mês fechado (Atingido, Não atingido), mês futuro (Ainda não começou) e
 *  mês em curso (Na meta, Fora da meta). */
export function seloDaMeta(
  meta: Pick<MetaMensal, "fechado" | "atingiu">,
  ym: YearMonth,
  mesReal: YearMonth,
): SeloMeta {
  const ok = meta.atingiu;
  if (meta.fechado) {
    return ok
      ? { texto: "Atingido", icone: "atingido", ok }
      : { texto: "Não atingido", icone: "nao-atingido", ok };
  }
  if (ym > mesReal) return { texto: "Ainda não começou", icone: null, ok };
  return { texto: ok ? "Na meta" : "Fora da meta", icone: null, ok };
}

/** A taxa de poupança como texto: «Sem dados» sem receitas (não um 0% que se lê como «não poupou»). */
export const textoDaTaxa = (taxa: number | null) => (taxa === null ? "Sem dados" : `${taxa}%`);

/** Os quatro KPIs das Metas, com os mesmos rótulos, chaves e tons da web. */
export function kpisDasMetas(
  d: { meta: Cents; taxa: number | null; fundosAtual: Cents; poupado12m: Cents },
  formatar: Formatar,
): KpiTexto[] {
  return [
    {
      rotulo: "Meta mensal",
      chave: "Meta Mensal",
      valor: formatar(d.meta),
      tom: "acento",
      semEuros: false,
    },
    {
      rotulo: "Taxa de poupança",
      chave: "Taxa de Poupança",
      valor: textoDaTaxa(d.taxa),
      tom: "verde",
      semEuros: true,
    },
    {
      rotulo: "Total em fundos",
      chave: "Total em Fundos",
      valor: formatar(d.fundosAtual),
      tom: "acento",
      semEuros: false,
    },
    // `poupancaMeses` nunca é negativo (soma só os meses com saldo positivo): verde fixo.
    { rotulo: "Poupado (12m)", valor: formatar(d.poupado12m), tom: "verde", semEuros: false },
  ];
}

/** «Meta de julho 2026». O ecrã põe as iniciais em maiúscula (a web faz-o com CSS). */
export const tituloDaMeta = (ym: YearMonth) => `Meta de ${rotuloMes(ym)}`;

/** «de € 1.000,00 · 100%». */
export const subDaMeta = (meta: Pick<MetaMensal, "meta" | "pct">, formatar: Formatar) =>
  `de ${formatar(meta.meta)} · ${meta.pct}%`;

// ---------------------------------------------------------------------------------------------
// Fundos
// ---------------------------------------------------------------------------------------------

/** O título do cartão dos fundos: «Fundos» e, havendo fundos, «Fundos · € 400,00 / € 790,00» (sem
 *  «/ alvo» quando os alvos somam zero). */
export function tituloDosFundos(totais: TotalFundos, quantos: number, formatar: Formatar): string {
  if (quantos === 0) return "Fundos";
  return `Fundos · ${formatar(totais.atual)}${totais.alvo > 0 ? ` / ${formatar(totais.alvo)}` : ""}`;
}

/** O texto de quando ainda não há fundos. */
export const TEXTO_SEM_FUNDOS = "Ainda não há fundos";

export interface ProgressoFundo {
  /** 0 a 100 (com teto de 100 quando passou do alvo; 0 com alvo zero). */
  pct: number;
  falta: Cents;
  /** Nada em falta: «Meta atingida!» (também com alvo zero). */
  atingido: boolean;
  /** «dd/mm» do prazo, ou `null` sem prazo. */
  prazoCurto: string | null;
  /** O que falta por mês até ao prazo (meses de 30 dias, no mínimo 1, arredondado para cima);
   *  `null` sem prazo, com o prazo já passado ou sem nada em falta. */
  projecaoMensal: Cents | null;
}

/** As contas de um fundo (`Planejamento.tsx`): percentagem, o que falta e a projeção. */
export function progressoDoFundo(f: Fundo, hoje: IsoDate): ProgressoFundo {
  const pct = f.alvo > 0 ? Math.min(100, Math.round((f.atual / f.alvo) * 100)) : 0;
  const falta = Math.max(0, f.alvo - f.atual);
  const dias = f.prazo ? diasEntre(hoje, f.prazo) : null;
  let projecaoMensal: Cents | null = null;
  if (dias !== null && dias > 0 && falta > 0) {
    projecaoMensal = Math.ceil(falta / Math.max(1, Math.ceil(dias / 30)));
  }
  return {
    pct,
    falta,
    atingido: falta <= 0,
    prazoCurto: f.prazo ? `${f.prazo.slice(8, 10)}/${f.prazo.slice(5, 7)}` : null,
    projecaoMensal,
  };
}

/** «Em falta: € 1.500,00 · 31/12». */
export const textoEmFalta = (p: Pick<ProgressoFundo, "falta" | "prazoCurto">, formatar: Formatar) =>
  `Em falta: ${formatar(p.falta)}${p.prazoCurto ? ` · ${p.prazoCurto}` : ""}`;

/** «€ 250,00 por mês até ao prazo», ou `null` sem projeção. */
export const textoDaProjecao = (p: Pick<ProgressoFundo, "projecaoMensal">, formatar: Formatar) =>
  p.projecaoMensal === null ? null : `${formatar(p.projecaoMensal)} por mês até ao prazo`;

// ---------------------------------------------------------------------------------------------
// Resumo dos últimos meses
// ---------------------------------------------------------------------------------------------

const MESES_ABREV = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export interface CelulaResumo {
  ym: YearMonth;
  /** Depois de hoje: sem valor e fora dos totais. */
  futuro: boolean;
  receitas: Cents;
  despesas: Cents;
  saldo: Cents;
  /** «Jan». */
  rotulo: string;
  /** «·» no futuro, «Sem dados» a zero, ou o saldo com sinal: «+1.750,00», «−300,00» (U+2212). */
  texto: string;
  /** A célula mostra um valor em euros (mês passado ou atual com saldo diferente de zero). */
  temValor: boolean;
  tom: "futura" | "positiva" | "negativa" | "neutra";
}

/** As células do resumo mensal: os `meses` recentes até `ate` (o mês de hoje, se não vier). Cada
 *  mês é o «Resultado do mês» do Início (`resultadoDoMes`, pelo que de facto saiu). */
export function celulasDoResumo(
  dados: {
    receitas: Receita[];
    despesas: DespesaCorrente[];
    fixas: DespesaFixa[];
    veiculo: DadosVeiculo;
    /** Opcional: tira o espelho de um mês dividido no cartão (ver `resultadoDoMes`). */
    parcelas?: Parcela[];
    /** Com os cartões, o cartão conta pela fatura paga. */
    cartoes?: Cartoes;
  },
  meses: number,
  ate: YearMonth | undefined,
  mesReal: YearMonth,
  hoje: IsoDate,
): CelulaResumo[] {
  return janelaResumoAnual(meses, ate ?? mesReal, mesReal).map(({ ym, futuro }) => {
    const { receitas, despesas } = futuro
      ? { receitas: 0, despesas: 0 }
      : resultadoDoMes(
          dados.receitas,
          dados.despesas,
          dados.fixas,
          dados.veiculo,
          ym,
          mesReal,
          hoje,
          dados.parcelas,
          undefined,
          dados.cartoes,
        );
    const saldo = receitas - despesas;
    const temValor = !futuro && saldo !== 0;
    return {
      ym,
      futuro,
      receitas,
      despesas,
      saldo,
      rotulo: MESES_ABREV[Number(ym.slice(5, 7)) - 1],
      texto: futuro
        ? "·"
        : saldo === 0
          ? "Sem dados"
          : `${saldo > 0 ? "+" : "−"}${formatCents(Math.abs(saldo))}`,
      temValor,
      tom: futuro ? "futura" : saldo > 0 ? "positiva" : saldo < 0 ? "negativa" : "neutra",
    };
  });
}

/** O que o leitor de ecrã diz de uma célula: «Fev: +1.750,00», «Mar: valor oculto» (modo discreto),
 *  «Ago: sem saldo» (Sem dados) ou «Set: ainda não chegou» (futuro). */
export function leituraDaCelula(c: CelulaResumo, oculto: boolean): string {
  const valor = c.futuro
    ? "ainda não chegou"
    : c.saldo === 0
      ? "sem saldo"
      : oculto
        ? VALOR_OCULTO_LIDO
        : c.texto;
  return `${c.rotulo}: ${valor}`;
}

export interface TotaisResumo {
  receitas: Cents;
  despesas: Cents;
  saldo: Cents;
}

/** O rodapé do resumo: soma dos meses que já aconteceram. */
export function totaisDoResumo(celulas: CelulaResumo[]): TotaisResumo {
  const feitas = celulas.filter((c) => !c.futuro);
  const receitas = feitas.reduce((s, c) => s + c.receitas, 0);
  const despesas = feitas.reduce((s, c) => s + c.despesas, 0);
  return { receitas, despesas, saldo: receitas - despesas };
}

/** As três partes do rodapé: «Receitas € 12.250,00», «Pago ...», «Saldo ...». */
export function partesDoRodape(t: TotaisResumo, formatar: Formatar) {
  return [
    { rotulo: "Receitas", valor: formatar(t.receitas), tom: "verde" as const },
    { rotulo: "Pago", valor: formatar(t.despesas), tom: "vermelho" as const },
    {
      rotulo: "Saldo",
      valor: formatar(t.saldo),
      tom: t.saldo >= 0 ? ("verde" as const) : ("vermelho" as const),
    },
  ];
}
