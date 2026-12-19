// O que uma linha do extrato pode ser, além do que a classificação já diz: uma despesa fixa por
// pagar, uma parcela sem cartão ou o pagamento de uma fatura de cartão. Tudo aqui é SÓ SUGESTÃO:
// nenhuma destas funções grava ou marca nada, e na dúvida (duas candidatas) não sugerem nenhuma.
// Funções puras; o dinheiro vai sempre em cêntimos inteiros.

import type { ContextoFaturas } from "../../services/importacaoService";
import type { Cents, DespesaFixa, LinhaExtrato, Parcela, YearMonth } from "../../types";
import {
  calcularFaturaAutomatica,
  fixaAtivaNoMes,
  pagamentosDaFatura,
} from "../cartoes-e-parcelas/fatura";
import { valorDaParcela } from "../cartoes-e-parcelas/parcelas";
import { diaDoMes, diasEntre, mesDe, somarMeses } from "../lancamentos/calculos";
import { similaridadeDescricoes } from "./importacao";

/** Folga no valor, em cêntimos (arredondamentos do banco). */
const FOLGA_VALOR: Cents = 2;
/** Quantos dias o débito pode andar do dia de vencimento. */
const JANELA_DIAS = 3;
/** O nome só desempata: abaixo disto não conta como parecido. */
const SIM_NOME = 0.5;

export interface FixaSugerida {
  id: string;
  descricao: string;
  mes: YearMonth;
}

export interface PagamentoFaturaSugerido {
  tipo: "total" | "parcial";
  /** Só quando há um único cartão possível. */
  cartao: string | null;
  mes: YearMonth | null;
}

/** O mês da linha e os dois vizinhos: um vencimento no fim do mês pode debitar já no seguinte. */
const mesesVizinhos = (data: string): YearMonth[] => {
  const m = mesDe(data);
  return [m, somarMeses(m, -1), somarMeses(m, 1)];
};

const noDia = (mes: YearMonth, dia: number | undefined, data: string): boolean =>
  dia !== undefined && Math.abs(diasEntre(diaDoMes(mes, dia), data)) <= JANELA_DIAS;

/** Duas candidatas não se resolvem à sorte: só o nome as pode separar, e só se sobrar uma. */
function unica<T extends { descricao: string }>(achadas: T[], nome: string): T | null {
  if (achadas.length <= 1) return achadas[0] ?? null;
  const parecidas = achadas.filter((a) => similaridadeDescricoes(a.descricao, nome) >= SIM_NOME);
  return parecidas.length === 1 ? parecidas[0] : null;
}

/** A despesa fixa que esta saída pode estar a pagar: ativa no mês, por pagar, que não é de cartão de
 *  crédito (essas já estão na fatura), com o mesmo valor e perto do dia de vencimento. */
export function reconhecerFixa(
  tx: LinhaExtrato,
  fixas: DespesaFixa[],
  cartoesCredito: string[],
): FixaSugerida | null {
  if (tx.valor >= 0) return null;
  const abs = -tx.valor;
  const achadas: FixaSugerida[] = [];
  for (const f of fixas) {
    if (f.contaCartao && cartoesCredito.includes(f.contaCartao)) continue;
    if (Math.abs(f.valor - abs) > FOLGA_VALOR) continue;
    for (const mes of mesesVizinhos(tx.data)) {
      if (!fixaAtivaNoMes(f, mes) || f.pagoPorMes?.[mes]) continue;
      if (noDia(mes, f.diaVencimento, tx.data))
        achadas.push({ id: f.id, descricao: f.descricao, mes });
    }
  }
  // O mesmo vencimento pode cair em dois meses vizinhos: fica o mais perto da data da linha.
  const porFixa = new Map<string, FixaSugerida>();
  for (const a of achadas) {
    const f = fixas.find((x) => x.id === a.id);
    const atual = porFixa.get(a.id);
    const dist = (m: YearMonth) => Math.abs(diasEntre(diaDoMes(m, f?.diaVencimento), tx.data));
    if (!atual || dist(a.mes) < dist(atual.mes)) porFixa.set(a.id, a);
  }
  return unica([...porFixa.values()], tx.descricao);
}

/** A parcela SEM cartão cujo valor DO MÊS da linha é este, perto do seu dia de vencimento. As de
 *  cartão ficam de fora: já estão dentro da fatura. */
export function reconhecerParcelaDoMes(tx: LinhaExtrato, parcelas: Parcela[]): Parcela | null {
  if (tx.valor >= 0) return null;
  const abs = -tx.valor;
  const achadas = parcelas.filter(
    (p) =>
      !p.cartao &&
      p.descricao &&
      mesesVizinhos(tx.data).some((mes) => {
        const v = valorDaParcela(p, mes);
        return v > 0 && Math.abs(v - abs) <= FOLGA_VALOR && noDia(mes, p.diaVencimento, tx.data);
      }),
  );
  return unica(achadas, tx.descricao);
}

/** Qual fatura de cartão de crédito esta saída paga. Igual ao que falta pagar de UMA fatura (do mês
 *  da linha ou do anterior): pagamento total. Menor: parcial, e o cartão só se sugere quando há um
 *  só em aberto (a fatura continua em aberto, a pessoa corrige o que quiser). */
export function reconhecerPagamentoFatura(
  tx: LinhaExtrato,
  cartoesCredito: string[],
  faturas: ContextoFaturas,
): PagamentoFaturaSugerido | null {
  if (tx.valor >= 0) return null;
  const abs = -tx.valor;
  const mesLinha = mesDe(tx.data);
  const emAberto: { cartao: string; mes: YearMonth; aberto: Cents }[] = [];
  // Do mais antigo para o mais recente: um pagamento costuma ir primeiro para a fatura mais velha.
  for (const mes of [somarMeses(mesLinha, -1), mesLinha]) {
    for (const cartao of cartoesCredito) {
      const devido = calcularFaturaAutomatica(
        cartao,
        mes,
        faturas.dados,
        faturas.diaFechamentoFatura?.[cartao],
        faturas.diaVencimentoFatura?.[cartao],
        faturas.faturasPagas?.[cartao],
      );
      const pago = pagamentosDaFatura(faturas.faturasPagas?.[cartao]?.[mes]).reduce(
        (s, p) => s + p.valor,
        0,
      );
      if (devido - pago > 0) emAberto.push({ cartao, mes, aberto: devido - pago });
    }
  }
  const totais = emAberto.filter((f) => Math.abs(f.aberto - abs) <= FOLGA_VALOR);
  if (totais.length === 1) return { tipo: "total", cartao: totais[0].cartao, mes: totais[0].mes };
  if (totais.length > 1) return null;
  const maiores = emAberto.filter((f) => f.aberto > abs);
  if (maiores.length === 0) return null;
  const cartoes = new Set(maiores.map((f) => f.cartao));
  if (cartoes.size !== 1) return { tipo: "parcial", cartao: null, mes: null };
  return { tipo: "parcial", cartao: maiores[0].cartao, mes: maiores[0].mes };
}
