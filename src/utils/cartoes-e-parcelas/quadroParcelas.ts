// O quadro de Parcelas de um mês: a lista (em curso e liquidadas, já ordenadas) e os totais de
// cima, para a app nativa. A web (`pages/Parcelas.tsx`) junta estas contas dentro do componente;
// a nativa não pode importar componentes, por isso a junção vive aqui, com teste e sem nada de
// interface. NÃO há cálculo novo: só as funções de `parcelas.ts` e `ordemParcelas.ts`, chamadas
// como a página as chama. A web continua com a sua cópia.
//
// O «mês» é o do cabeçalho, não o de hoje: muda-se o mês em cima e os números acompanham. O dia de
// hoje entra na mesma, porque uma parcela em débito direto que vence no dia 27 não está paga no
// dia 8 só porque o mês já começou (ver `estaEfetivamentePaga`).

import type { Cents, Id, IsoDate, Parcela, YearMonth } from "../../types";
import { nomeAtualDoMetodo, type ComInstituicoes } from "./instituicoes";
import { parcelasVisiveis, type OrdemParcela } from "./ordemParcelas";
import {
  chaveDivisao,
  chavesDivididas,
  debitoMensalDaParcela,
  estaEfetivamentePaga,
  mesesDaParcela,
  mesesNaoPagos,
  parcelaQuitada,
  progressoDaParcela,
  totalParcelasNoMes,
  valorBaseDaParcela,
  valorDaParcela,
  valorQuitacao,
} from "./parcelas";

export interface MesDaParcela {
  mes: YearMonth;
  valor: Cents;
  /** Resolvido: marcado, quitado ou já cobrado em débito direto. */
  paga: boolean;
  /** Mês pago e dividido no cartão (conta pelas fatias). Só aparece quando é verdade. */
  dividida?: true;
}

export interface LinhaParcela {
  id: Id;
  descricao: string;
  categoria: string;
  /** O id do cartão que a parcela guarda e o nome de hoje; `null` sem cartão. */
  cartao: string | null;
  nomeCartao: string | null;
  intermediador: string | null;
  /** Parcelas já resolvidas e o total (o anel «pagas/total»). */
  pagas: number;
  total: number;
  quitada: boolean;
  /** O que pesa por mês: o do próximo mês em aberto; numa liquidada, o da primeira parcela. */
  porMes: Cents;
  /** O que falta para liquidar a compra (a soma dos meses em aberto); 0 numa liquidada. */
  porPagar: Cents;
  /** Quantos meses estão em aberto e qual é o próximo; `null` numa liquidada. */
  mesesEmAberto: number;
  proximoMes: YearMonth | null;
  /** Cartão de crédito com débito direto: a prestação sai com a fatura. */
  debitoDireto: boolean;
  /** Todos os meses do plano, com o valor de cada um (o ajuste manual manda). */
  meses: MesDaParcela[];
}

export interface QuadroParcelas {
  /** As que ainda têm um mês em aberto, na ordem escolhida. */
  ativas: LinhaParcela[];
  /** As liquidadas, na mesma ordem. */
  liquidadas: LinhaParcela[];
  /** O total de TODAS as compras parceladas no mês mostrado (inclui as liquidadas). */
  totalDoMes: Cents;
  /** A dívida de todas as compras parceladas. */
  restanteTotal: Cents;
}

function linhaDaParcela(
  p: Parcela,
  cfg: ComInstituicoes,
  mes: YearMonth,
  hoje: IsoDate,
  divididas: Set<string>,
): LinhaParcela {
  const { pagas, total } = progressoDaParcela(p, mes, hoje);
  const abertos = mesesNaoPagos(p, mes, hoje);
  return {
    id: p.id,
    descricao: p.descricao,
    categoria: p.categoria ?? "Parcelas",
    cartao: p.cartao ?? null,
    nomeCartao: p.cartao ? nomeAtualDoMetodo(cfg, p.cartao) : null,
    intermediador: p.intermediador ?? null,
    pagas,
    total,
    quitada: parcelaQuitada(p, mes, hoje),
    porMes: debitoMensalDaParcela(p, mes, hoje) || valorBaseDaParcela(p, 0),
    porPagar: valorQuitacao(p, mes, hoje),
    mesesEmAberto: abertos.length,
    proximoMes: abertos[0] ?? null,
    debitoDireto: Boolean(p.cartao && p.autoDebit),
    meses: mesesDaParcela(p).map((m) => ({
      mes: m,
      valor: valorDaParcela(p, m),
      paga: estaEfetivamentePaga(p, m, mes, hoje),
      ...(divididas.has(chaveDivisao(p.id, m)) ? { dividida: true as const } : {}),
    })),
  };
}

export function quadroDeParcelas(p: {
  parcelas: Parcela[];
  cfg: ComInstituicoes & { diaVencimentoFatura?: Record<string, Cents> };
  mes: YearMonth;
  hoje: IsoDate;
  ordem: OrdemParcela;
}): QuadroParcelas {
  const { parcelas, cfg, mes, hoje, ordem } = p;
  const dia = cfg.diaVencimentoFatura;
  const divididas = chavesDivididas(parcelas);
  const linha = (x: Parcela) => linhaDaParcela(x, cfg, mes, hoje, divididas);
  return {
    ativas: parcelasVisiveis(parcelas, ordem, "ocultar", mes, dia, hoje).map(linha),
    liquidadas: parcelasVisiveis(parcelas, ordem, "apenas", mes, dia, hoje).map(linha),
    totalDoMes: totalParcelasNoMes(parcelas, mes),
    restanteTotal: parcelas.reduce((s, x) => s + valorQuitacao(x, mes, hoje), 0),
  };
}
