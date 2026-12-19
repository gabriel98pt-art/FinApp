// A linha do Início que resume o orçamento: «2 categorias perto do limite · Comida, Lazer». A web
// (`components/AvisoOrcamento.tsx`) monta o texto à mão; a app nativa não pode importar
// componentes, por isso a regra vive aqui.

import type { Cents, Currency, DespesaCorrente, IsoDate, YearMonth } from "../../types";
import { formatMoney } from "../dinheiro/money";
import { mesDe, nomeDoMes, somarMeses } from "../lancamentos/calculos";
import { previstoPorCategoria, type DadosDeCaixa } from "../lancamentos/resumoMensal";
import { LIMIAR_PERTO_ORCAMENTO, type StatusOrcamento } from "./orcamento";

export interface AvisoOrcamentoTexto {
  texto: string;
  /** Os nomes das categorias, as estouradas primeiro. */
  nomes: string;
}

/** `null` quando nada está perto do teto (a linha some). Sempre amarela, perto ou acima. */
export function avisoDeOrcamento(status: StatusOrcamento[]): AvisoOrcamentoTexto | null {
  const estouradas = status.filter((s) => s.estourado);
  const pertos = status.filter((s) => !s.estourado && s.pct >= LIMIAR_PERTO_ORCAMENTO);
  const total = estouradas.length + pertos.length;
  if (total === 0) return null;
  const plural = total > 1;
  let texto: string;
  if (estouradas.length > 0 && pertos.length === 0) {
    texto = `${total} ${plural ? "categorias acima" : "categoria acima"} do limite`;
  } else if (estouradas.length === 0) {
    texto = `${total} ${plural ? "categorias perto" : "categoria perto"} do limite`;
  } else {
    texto = `${total} ${plural ? "categorias perto ou acima" : "categoria perto ou acima"} do limite`;
  }
  return { texto, nomes: [...estouradas, ...pertos].map((s) => s.categoria).join(", ") };
}

export interface AvisoDaCompra {
  categoria: string;
  /** O mês cujo limite a compra usa: o do vencimento da fatura, se for no cartão. */
  mes: YearMonth;
  usa: Cents;
  passa: Cents;
}

/** Ao registar uma compra: o limite da categoria, no mês em que ela vai contar. `null` se não há
 *  limite ou se não o passa. O mês sai da própria conta (o que muda no previsto ao juntar a
 *  compra), por isso segue o fecho e o vencimento do cartão sem uma segunda regra. */
export function avisoDeLimiteDaCompra(
  d: DadosDeCaixa,
  orcamentos: Record<string, Cents>,
  compra: DespesaCorrente,
  mesReal: YearMonth,
  hoje: IsoDate,
): AvisoDaCompra | null {
  const teto = orcamentos[compra.categoria] ?? 0;
  if (teto <= 0 || compra.valor <= 0) return null;
  const outras = d.despesasCorrentes.filter((x) => x.id !== compra.id);
  const previsto = (despesasCorrentes: DespesaCorrente[], mes: YearMonth) => {
    const x = previstoPorCategoria({ ...d, despesasCorrentes }, mes, mesReal, hoje).get(
      compra.categoria,
    );
    return x ? x.pago + x.aPagar : 0;
  };
  for (const salto of [0, 1, 2]) {
    const mes = somarMeses(mesDe(compra.data), salto);
    const depois = previsto([...outras, compra], mes);
    const usa = depois - previsto(outras, mes);
    if (usa <= 0) continue;
    return depois > teto
      ? { categoria: compra.categoria, mes, usa, passa: Math.min(usa, depois - teto) }
      : null;
  }
  return null;
}

/** «Usa € 100,00 do limite de Restaurantes em janeiro e passa € 20,00.» */
export function textoDoAvisoDaCompra(a: AvisoDaCompra, moeda: Currency): string {
  return `Usa ${formatMoney(a.usa, moeda)} do limite de ${a.categoria} em ${nomeDoMes(a.mes)} e passa ${formatMoney(a.passa, moeda)}.`;
}
