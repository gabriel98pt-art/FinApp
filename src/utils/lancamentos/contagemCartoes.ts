// O cartão de crédito na contagem do mês (v1.2.0): conta quando a fatura é paga («Pago», pela data
// do pagamento) e, enquanto não for, no mês em que vence («A pagar»). O que se cobra no cartão não
// conta pela data da compra, da fixa ou da parcela.

import type {
  Cents,
  ConfigConta,
  DespesaCorrente,
  IsoDate,
  Parcela,
  Receita,
  Transferencia,
  YearMonth,
} from "../../types";
import {
  CATEGORIA_JUROS,
  contarFaturas,
  montarDadosFatura,
  type DadosFatura,
  type FaturaContada,
} from "../cartoes-e-parcelas/fatura";
import { nomeAtualDoMetodo } from "../cartoes-e-parcelas/instituicoes";
import { diaDoMes, mesDe } from "./calculos";
import type { DadosDeCaixa, SaidaDeCaixa } from "./resumoMensal";

/** O que falta a `DadosDeCaixa` para saber contar o cartão. */
export interface Cartoes {
  cfg: ConfigConta;
  transferencias: Transferencia[];
  receitas: Receita[];
}

export const cartoesDaConta = (
  cfg: ConfigConta,
  transferencias: Transferencia[],
  receitas: Receita[],
): Cartoes => ({ cfg, transferencias, receitas });

export function ehCredito(cartoes: Cartoes | undefined, conta?: string | null): boolean {
  return !!cartoes && !!conta && cartoes.cfg.tipoCartao?.[conta] === "credit";
}

export const cartoesDeCredito = (cartoes: Cartoes): string[] =>
  Object.keys(cartoes.cfg.tipoCartao ?? {}).filter((c) => ehCredito(cartoes, c));

export function dadosDaFatura(d: DadosDeCaixa, cartoes: Cartoes): DadosFatura {
  return montarDadosFatura({
    despesas: d.despesasCorrentes,
    despesasFixas: d.despesasFixas,
    transferencias: cartoes.transferencias,
    parcelas: d.parcelas ?? [],
    veiculo: d.veiculo,
    receitas: cartoes.receitas,
  });
}

/** Esta parcela, neste mês, é cobrada na fatura (e portanto só conta por ela)? Paga à mão por fora
 *  (`true`) não. */
export function parcelaNaFatura(p: Parcela, ym: YearMonth, cartoes?: Cartoes): boolean {
  return ehCredito(cartoes, p.cartao) && !!p.autoDebit && p.pagoPorMes?.[ym] !== true;
}

/** Lançamento que não é uma saída própria quando há cartão de crédito: ou é uma compra do cartão
 *  (conta pela fatura), ou é o espelho de uma parcela que a fatura pagou. */
export function contaPelaFatura(
  x: Pick<DespesaCorrente, "contaCartao" | "origem" | "parcelaId" | "parcelaMes" | "fatPagId">,
  parcelas: Parcela[],
  cartoes?: Cartoes,
): boolean {
  if (!cartoes) return false;
  if (ehCredito(cartoes, x.contaCartao)) return true;
  if (x.origem !== "parc" || !x.parcelaMes || x.parcelaMes === "quit") return false;
  const p = parcelas.find((q) => q.id === x.parcelaId);
  if (!p || !ehCredito(cartoes, p.cartao) || !p.autoDebit) return false;
  return !!x.fatPagId || p.pagoPorMes?.[x.parcelaMes] === "fatura";
}

const tituloDaFatura = (cartoes: Cartoes, cartao: string) =>
  `Fatura ${nomeAtualDoMetodo(cartoes.cfg, cartao)}`;

/** As faturas de um cartão até `ym`, ou mais à frente se houver pagamentos de faturas seguintes. */
function faturasAte(
  d: DadosDeCaixa,
  cartoes: Cartoes,
  cartao: string,
  ym: YearMonth,
): Map<YearMonth, FaturaContada> {
  const ate = Object.keys(cartoes.cfg.faturasPagas?.[cartao] ?? {}).reduce(
    (a, m) => (m > a ? m : a),
    ym,
  );
  return contarFaturas(cartao, dadosDaFatura(d, cartoes), cartoes.cfg, ate);
}

/** Os pagamentos de fatura feitos no mês, repartidos pelas categorias do que pagaram. */
export function pagamentosDeFaturaNoMes(d: DadosDeCaixa, ym: YearMonth): SaidaDeCaixa[] {
  const cartoes = d.cartoes;
  if (!cartoes) return [];
  const linhas: SaidaDeCaixa[] = [];
  for (const cartao of cartoesDeCredito(cartoes)) {
    if (!cartoes.cfg.faturasPagas?.[cartao]) continue;
    for (const f of faturasAte(d, cartoes, cartao, ym).values()) {
      for (const p of f.pagamentos) {
        // Um pagamento do formato antigo pode não ter data: fica no mês da própria fatura.
        const data = p.data || diaDoMes(f.mes, cartoes.cfg.diaVencimentoFatura?.[cartao]);
        if (mesDe(data) !== ym) continue;
        const partes = [
          ...Object.entries(p.porCategoria),
          ...(p.juros > 0 ? [[CATEGORIA_JUROS, p.juros] as const] : []),
        ];
        for (const [categoria, valor] of partes) {
          if (valor === 0) continue;
          linhas.push({
            tipo: "fatura",
            refId: `${cartao}|${f.mes}|${p.id}`,
            titulo: tituloDaFatura(cartoes, cartao),
            data,
            categoria,
            valor,
            cartao,
            faturaMes: f.mes,
            debitoDireto: !!p.automatico,
          });
        }
      }
    }
  }
  return linhas;
}

/** O que continua em aberto nas faturas que vencem no mês, por categoria. */
export function faturasEmAbertoNoMes(d: DadosDeCaixa, ym: YearMonth): SaidaDeCaixa[] {
  const cartoes = d.cartoes;
  if (!cartoes) return [];
  const dados = dadosDaFatura(d, cartoes);
  return cartoesDeCredito(cartoes).flatMap((cartao) => {
    const f = contarFaturas(cartao, dados, cartoes.cfg, ym).get(ym)!;
    if (f.aberto <= 0) return [];
    const data: IsoDate = diaDoMes(ym, cartoes.cfg.diaVencimentoFatura?.[cartao] ?? 1);
    return Object.entries(f.abertoPorCategoria)
      .filter(([, valor]) => valor !== 0)
      .map(([categoria, valor]: [string, Cents]): SaidaDeCaixa => ({
        tipo: "fatura",
        refId: `${cartao}|${ym}`,
        titulo: tituloDaFatura(cartoes, cartao),
        data,
        categoria,
        valor,
        cartao,
        faturaMes: ym,
      }));
  });
}

/** Uma linha por fatura (e por pagamento) para as listas: o total, com as partes por categoria e
 *  as compras no detalhe. As outras saídas passam tal como estão. */
export interface LinhaDeFatura extends SaidaDeCaixa {
  partes: { categoria: string; valor: Cents }[];
}

export function juntarPorFatura(linhas: SaidaDeCaixa[]): LinhaDeFatura[] {
  const porRef = new Map<string, LinhaDeFatura>();
  for (const l of linhas) {
    if (l.tipo !== "fatura") continue;
    const junta = porRef.get(l.refId) ?? {
      ...l,
      categoria: "Cartão de Crédito",
      valor: 0,
      partes: [],
    };
    junta.valor += l.valor;
    junta.partes.push({ categoria: l.categoria, valor: l.valor });
    porRef.set(l.refId, junta);
  }
  return [...porRef.values()];
}

/** O que a fatura de um mês cobra, linha a linha (o detalhe de uma linha de fatura). */
export function comprasDaFatura(
  d: DadosDeCaixa,
  cartao: string,
  mes: YearMonth,
): FaturaContada["itens"] {
  if (!d.cartoes) return [];
  return contarFaturas(cartao, dadosDaFatura(d, d.cartoes), d.cartoes.cfg, mes).get(mes)!.itens;
}
