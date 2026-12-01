// O que se pode fazer a uma parcela agora (pagar o mês, pagar tudo, ajustar valores, estornar), em
// função pura para a app nativa. A web decide o mesmo dentro de `LinhaParcela` (`pages/Parcelas.tsx`)
// e continua com a sua cópia; as condições de «Pagar mês», «Pagar tudo» e «Ajustar valores» são as
// dela, linha a linha. O estorno não tem botão na web (só existe `estornarMesParcela` no serviço):
// a regra de quando se oferece é nova e está em `mesEstornavel`. O mesmo para «Desfazer pagar tudo»
// (`quitacaoDesfazivel`): só a nativa a oferece; a web não lê `acoesDaParcela`.

import type { Cents, DespesaCorrente, IsoDate, Parcela, YearMonth } from "../../types";
import {
  chaveDivisao,
  mesesDaParcela,
  mesesNaoPagos,
  parcelaQuitada,
  valorQuitacao,
} from "./parcelas";

/** Lançamentos de despesa que espelham um mês pago da parcela — os mesmos que `pagarMesParcela`
 *  cria (e `estornarMesParcela` apaga). Vive aqui (pura) e o serviço re-exporta-a. */
export function espelhosDoMes(p: Parcela, mes: YearMonth, despesas: DespesaCorrente[]) {
  return despesas.filter(
    (d) => d.origem === "parc" && d.parcelaId === p.id && d.parcelaMes === mes,
  );
}

/** O mês que se pode estornar, ou `null`. Só o ÚLTIMO mês pago do plano, e só se foi pago por fora
 *  da fatura (`true`) e tem o lançamento que o pagamento criou: estornar apaga esse lançamento e a
 *  marca de pago, e mais nada. Um mês pago por quitação (um só lançamento para vários meses), pelo
 *  pagamento da fatura (`"fatura"`) ou sem lançamento ligado não se estorna aqui: apagar-lhe só a
 *  marca deixava o dinheiro registado sem parcela. Um lançamento que só existe por um pagamento
 *  parcial de fatura (`fatPagId`) também não conta.
 *
 *  `divididas` (opcional, de `chavesDivididas`): um mês dividido no cartão não se estorna, porque
 *  as fatias contam esse dinheiro. Sem ele, o de sempre. */
export function mesEstornavel(
  p: Parcela,
  despesas: DespesaCorrente[],
  divididas?: Set<string>,
): YearMonth | null {
  const ultimo = [...mesesDaParcela(p)].reverse().find((m) => Boolean(p.pagoPorMes[m]));
  if (ultimo === undefined || p.pagoPorMes[ultimo] !== true) return null;
  if (divididas?.has(chaveDivisao(p.id, ultimo))) return null;
  // Os espelhos de um pagamento parcial de fatura (`fatPagId`) pertencem a esse pagamento e saem
  // com ele: estornar não pode apagá-los, por isso não contam como «o lançamento do mês».
  return espelhosDoMes(p, ultimo, despesas).some((d) => !d.fatPagId) ? ultimo : null;
}

/** A liquidação («Pagar tudo») que se pode desfazer, ou `null`: a despesa `parcelaMes: "quit"`
 *  dessa parcela e os meses que ela marcou e ainda estão marcados por ela (`true`). Só conta a
 *  liquidação que guardou `mesesQuitados` (as antigas não o têm: sem saber que meses marcou, não se
 *  desfaz). Com mais de uma liquidação desfazível não se oferece nada, para não escolher às cegas.
 *  O campo vem do banco: só entram textos que são meses do plano. */
export function quitacaoDesfazivel(
  p: Parcela,
  despesas: DespesaCorrente[],
): { despesa: DespesaCorrente; meses: YearMonth[] } | null {
  const plano = new Set(mesesDaParcela(p));
  const candidatas = despesas.filter(
    (d) =>
      d.origem === "parc" &&
      d.parcelaId === p.id &&
      d.parcelaMes === "quit" &&
      Array.isArray(d.mesesQuitados) &&
      d.mesesQuitados.length > 0,
  );
  if (candidatas.length !== 1) return null;
  const despesa = candidatas[0];
  const meses = (despesa.mesesQuitados as unknown[]).filter(
    (m): m is YearMonth => typeof m === "string" && plano.has(m) && p.pagoPorMes[m] === true,
  );
  return meses.length > 0 ? { despesa, meses } : null;
}

export interface AcoesDaParcela {
  quitada: boolean;
  /** Os meses em aberto, do mais antigo ao mais novo. */
  abertos: YearMonth[];
  /** O mês que «Pagar {mês}» paga: o próximo em aberto, nunca numa parcela em débito direto (essa
   *  sai com a fatura). */
  pagarMes: YearMonth | null;
  /** «Pagar tudo»: quantos meses e a soma, que sai numa despesa só. */
  pagarTudo: { meses: number; valor: Cents } | null;
  /** «Ajustar valores por mês»: enquanto houver meses por pagar. */
  podeAjustar: boolean;
  estornar: YearMonth | null;
  /** «Desfazer pagar tudo»: a liquidação e os meses que voltam a ficar por pagar. */
  desfazerPagarTudo: { despesa: DespesaCorrente; meses: YearMonth[] } | null;
}

/** As ações de uma parcela. `mesRef` é o mês do cabeçalho e `hoje` o dia de hoje (dão precisão de
 *  dia ao débito direto, ver `estaEfetivamentePaga`). */
export function acoesDaParcela(
  p: Parcela,
  despesas: DespesaCorrente[],
  mesRef: YearMonth,
  hoje: IsoDate,
  /** Opcional: os meses divididos no cartão (`chavesDivididas`), que não se estornam. */
  divididas?: Set<string>,
): AcoesDaParcela {
  const quitada = parcelaQuitada(p, mesRef, hoje);
  const abertos = mesesNaoPagos(p, mesRef, hoje);
  const emAberto = !quitada && abertos.length > 0;
  return {
    quitada,
    abertos,
    pagarMes: !quitada && abertos[0] !== undefined && !p.autoDebit ? abertos[0] : null,
    pagarTudo: emAberto ? { meses: abertos.length, valor: valorQuitacao(p, mesRef, hoje) } : null,
    podeAjustar: emAberto,
    estornar: mesEstornavel(p, despesas, divididas),
    desfazerPagarTudo: quitacaoDesfazivel(p, despesas),
  };
}
