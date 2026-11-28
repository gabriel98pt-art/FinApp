// Os textos e as medidas que a página Análise calcula à mão dentro do JSX, em funções puras para a
// app nativa (`movel/`) os usar sem repetir conta. A web (`pages/Analise.tsx`, `Graficos.tsx`)
// mantém as suas cópias: passar a usar estas é um passo à parte (ver `PENDENCIAS.md`).
//
// Todo o dinheiro entra por `formatar` (cêntimos para texto): quem chama decide se mostra o
// valor, as bolinhas do modo discreto ou «valor oculto» para o leitor de ecrã.

import type { Cents, IsoDate, YearMonth } from "../../types";
import { MESES_CURTOS_PT, nomeDoMes } from "../lancamentos/calculos";
import type { BarraSemana, Comparacao, PontoMes, Variacao } from "./analise";
import type { Ponto } from "./graficos";

export type Formatar = (cents: Cents) => string;

/** O que o leitor de ecrã diz no lugar de um valor no modo discreto (o que se vê é à parte, em cada app). */
export const VALOR_OCULTO_LIDO = "valor oculto";

/** "−53%", com o menos de verdade (U+2212) como no resto do app. */
export const rotuloPct = (n: number) => `${n < 0 ? "−" : ""}${Math.abs(n)}%`;

/** "5 jul". */
export const diaCurto = (iso: IsoDate) =>
  `${Number(iso.slice(8, 10))} ${MESES_CURTOS_PT[Number(iso.slice(5, 7)) - 1]}`;

/** "jul": o nome curto do mês de um `YYYY-MM`. */
export const mesCurto = (ym: YearMonth) => MESES_CURTOS_PT[Number(ym.slice(5, 7)) - 1];

/** O texto do chip de variação: a percentagem (sem sinal; a seta diz o lado), ou a diferença em
 *  euros quando a base é pequena, ou nada quando não há média. */
export function textoDoChip(v: Variacao, formatar: Formatar): string {
  return v.pct !== null ? `${Math.abs(v.pct)}%` : v.euros !== null ? formatar(v.euros) : "";
}

/** "▲ 19%", "▼ € 88" ou só o texto quando a variação é nula. */
export function textoVisivelDoChip(sentido: -1 | 0 | 1, texto: string): string {
  const seta = sentido > 0 ? "▲" : sentido < 0 ? "▼" : "";
  return seta ? `${seta} ${texto}` : texto;
}

/** O que o leitor de ecrã diz do chip. `pior: null` é neutro. */
export function leituraDoChip(sentido: -1 | 0 | 1, texto: string, pior: boolean | null): string {
  return sentido === 0
    ? "igual à média"
    : `${texto} ${sentido > 0 ? "acima" : "abaixo"} da média${pior === null ? "" : pior ? ", pior" : ", melhor"}`;
}

/** A frase do cartão da taxa de poupança. */
export function fraseDaTaxa(
  t: { atual: number | null; gastouAMais: Cents; guardou: Cents; receitas: Cents },
  formatar: Formatar,
): string {
  if (t.atual === null) return "Sem receitas neste mês";
  if (t.gastouAMais > 0) return `Gastou ${formatar(t.gastouAMais)} a mais do que recebeu`;
  return `Guardou ${formatar(t.guardou)} de ${formatar(t.receitas)}`;
}

/** "Média dos 5 meses: 27%". */
export const notaDaMediaDaTaxa = (media: number, nMeses: number) =>
  `Média dos ${nMeses} ${nMeses === 1 ? "mês" : "meses"}: ${rotuloPct(media)}`;

/** O período do gráfico de linhas (2 meses ou mais): "últimos 5 meses". A nativa mostra-o numa
 *  segunda linha, por baixo de "Receitas e despesas". */
export const periodoDasLinhas = (nMeses: number) => `últimos ${nMeses} meses`;

/** O título do gráfico de linhas com o período que mostra (2 meses ou mais):
 *  "Receitas e despesas · últimos 5 meses". */
export const tituloDasLinhas = (nMeses: number) =>
  `Receitas e despesas · ${periodoDasLinhas(nMeses)}`;

/** "Julho vs a sua média". */
export function tituloVsMedia(mes: YearMonth): string {
  const nome = nomeDoMes(mes);
  return `${nome.charAt(0).toUpperCase()}${nome.slice(1)} vs a sua média`;
}

/** Por baixo do nome de uma linha de comparação: "média € 1.648" ou "sem média". */
export const subDaComparacao = (c: Pick<Comparacao, "media">, formatar: Formatar) =>
  c.media === null ? "sem média" : `média ${formatar(c.media)}`;

/** O apoio do cartão das semanas, ou `null` sem média. */
export const apoioDasSemanas = (media: Cents | null, formatar: Formatar) =>
  media === null ? null : `média ${formatar(media)}`;

/** "5 jul · Casa" (sem categoria, só a data). */
export const subDoMaiorGasto = (g: { data: IsoDate; categoria: string | undefined }) =>
  `${diaCurto(g.data)}${g.categoria ? ` · ${g.categoria}` : ""}`;

/** O texto do anel: "—" sem receitas, "41%", "−15%". */
export const textoDoAnel = (pct: number | null) => (pct === null ? "—" : rotuloPct(pct));

/** O nome acessível do anel. */
export const leituraDoAnel = (pct: number | null) =>
  pct === null ? "Taxa de poupança: sem receitas" : `Taxa de poupança: ${textoDoAnel(pct)}`;

/** Quanto do anel se preenche, de 0 a 100: uma taxa negativa deixa-o vazio e o número diz o resto. */
export const preenchimentoDoAnel = (pct: number | null) =>
  pct === null ? 0 : Math.max(0, Math.min(100, pct));

/** O resumo em texto do gráfico de linhas (pede 2 meses ou mais). */
export function resumoDoGraficoDeLinhas(meses: PontoMes[], formatar: Formatar): string {
  const receitas = meses.map((m) => m.receitas);
  const despesas = meses.map((m) => m.despesas);
  const ultimo = meses[meses.length - 1];
  return (
    `Receitas e despesas de ${mesCurto(meses[0].mes)} a ${mesCurto(ultimo.mes)}. ` +
    `No último mês, receitas ${formatar(ultimo.receitas)} e despesas ${formatar(ultimo.despesas)}. ` +
    `As receitas foram de ${formatar(Math.min(...receitas))} a ${formatar(Math.max(...receitas))}, ` +
    `as despesas de ${formatar(Math.min(...despesas))} a ${formatar(Math.max(...despesas))}.`
  );
}

/** O resumo em texto das barras por semana. */
export function resumoDasBarrasDeSemana(barras: BarraSemana[], formatar: Formatar): string {
  return (
    "Gasto por semana. " +
    barras
      .map(
        (b) =>
          `${b.rotulo} (${b.intervalo}): ${formatar(b.valor)}${b.estado === "atual" ? ", semana atual" : b.estado === "futura" ? ", ainda não começou" : ""}`,
      )
      .join("; ") +
    "."
  );
}

/** Os meses que levam rótulo no eixo do gráfico de linhas: todos até 6 meses, de 2 em 2 acima
 *  disso, acabando sempre no último. `posicao` é de 0 (primeiro) a 1 (último). */
export function rotulosDoEixo(
  meses: PontoMes[],
): { mes: YearMonth; rotulo: string; posicao: number }[] {
  const passo = meses.length > 6 ? 2 : 1;
  return meses.flatMap((m, i) => {
    const noFim = i === meses.length - 1;
    if (!noFim && (meses.length - 1 - i) % passo !== 0) return [];
    return [{ mes: m.mes, rotulo: mesCurto(m.mes), posicao: i / (meses.length - 1) }];
  });
}

/** Largura e altura da área do gráfico de linhas (o `viewBox` da web). */
export const LARGURA_LINHAS = 326;
export const ALTURA_LINHAS = 110;

/** O fecho da área sob uma linha: desce ao fundo, volta ao início e fecha. */
export const fechoDaArea = (pontos: Ponto[], altura: number) =>
  `L${pontos[pontos.length - 1].x} ${altura} L${pontos[0].x} ${altura}Z`;

/** A altura de cada barra de semana, em % da coluna: a maior fica nos 88%, para sobrar espaço. */
export function alturasDasBarrasDeSemana(barras: BarraSemana[]): number[] {
  const max = Math.max(1, ...barras.map((b) => b.valor));
  return barras.map((b) => Math.max(0, (b.valor / max) * 88));
}

/** A altura de cada mini-barra de uma categoria, em pontos: de 3 (mínimo) a 22 (a maior). */
export function alturasDasMiniBarras(serie: Cents[]): number[] {
  const max = Math.max(1, ...serie);
  return serie.map((v) => Math.max(3, (v / max) * 22));
}
