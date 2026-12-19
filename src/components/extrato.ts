// As linhas do extrato web e o que se faz com elas. O que saiu vem de `saidasDoMes`, a mesma conta
// do «Pago» do Início; receitas e transferências vêm de `transacoesDoMes`.

import { marcarDebitoFalhado } from "../services/contagemService";
import { removerPagamentoFatura } from "../services/faturaService";
import type { Cents, DespesaCorrente, Id, IsoDate, Receita, YearMonth } from "../types";
import {
  calcularFatura,
  contarFaturas,
  pagamentosDaFatura,
} from "../utils/cartoes-e-parcelas/fatura";
import { mesesDaParcela } from "../utils/cartoes-e-parcelas/parcelas";
import {
  cartoesDeCredito,
  dadosDaFatura,
  juntarPorFatura,
  type Cartoes,
} from "../utils/lancamentos/contagemCartoes";
import {
  saidasDoMes,
  type DadosDeCaixa,
  type SaidaDeCaixa,
} from "../utils/lancamentos/resumoMensal";
import {
  FILTRO_DESPESA,
  FILTRO_RECEITA,
  FILTRO_TRANSFERENCIA,
  transacoesDoMes,
  type Transacao,
} from "../utils/lancamentos/transacoes";

export type DebitoAFalhar =
  | { tipo: "fixa" | "fixaVeiculo" | "parcela"; id: Id; mes: YearMonth }
  | { tipo: "fatura"; cartao: string; mes: YearMonth; pagamentoId: Id };

export interface LinhaExtrato extends Transacao {
  /** Presente quando saiu por débito automático: a marca «automático» e «Não foi debitado». */
  automatico?: DebitoAFalhar;
  /** Linha de uma fatura: as compras ficam no detalhe. */
  fatura?: { cartao: string; mes: YearMonth };
}

function linhaDaSaida(x: SaidaDeCaixa, d: DadosDeCaixa, ym: YearMonth): LinhaExtrato {
  const base = {
    chave: `${x.tipo}-${x.refId}`,
    refId: x.refId,
    ordemId: x.refId,
    data: x.data,
    titulo: x.titulo,
    categoria: x.categoria,
    valor: x.valor,
    entrada: false,
  };

  if (x.tipo === "fatura") {
    const [cartao, mes, pagamentoId] = x.refId.split("|");
    return {
      ...base,
      origem: "despesa",
      conta: cartao,
      pagamentoFatura: true,
      fatura: { cartao, mes },
      ...(x.debitoDireto ? { automatico: { tipo: "fatura", cartao, mes, pagamentoId } } : {}),
    };
  }

  if (x.tipo === "corrente" || x.tipo === "veiculo") {
    const lista = x.tipo === "corrente" ? d.despesasCorrentes : d.veiculo.despesas;
    // A despesa do veículo tem os mesmos campos que interessam aqui, e nunca é de parcela.
    const item = lista.find((i) => i.id === x.refId) as DespesaCorrente;
    const doVeiculo = x.tipo === "veiculo";
    const linha: LinhaExtrato = {
      ...base,
      origem: doVeiculo ? "despesaVeiculo" : "despesa",
      categoria: doVeiculo ? "Veículo" : x.categoria,
      conta: item.contaCartao,
      nota: item.descricao ? item.nota : undefined,
    };
    // O lançamento de uma fixa ou parcela paga abre-se pela própria fixa ou parcela.
    if (item.origem === "fixa" && item.fixaId) {
      return { ...linha, origem: "fixa", refId: item.fixaId };
    }
    if (item.origem === "parc" && item.parcelaId) {
      const p = d.parcelas?.find((q) => q.id === item.parcelaId);
      const n = p && item.parcelaMes ? mesesDaParcela(p).indexOf(item.parcelaMes) + 1 : 0;
      return {
        ...linha,
        origem: "parcela",
        refId: item.parcelaId,
        titulo: p && n > 0 ? `${p.descricao} (${n}/${p.numParcelas})` : linha.titulo,
      };
    }
    return linha;
  }

  if (x.tipo === "carga") {
    const carga = d.veiculo.cargas.find((c) => c.id === x.refId);
    return {
      ...base,
      origem: "carga",
      categoria: "Carga Elétrica",
      conta: carga?.contaCartao,
      nota: carga?.nota,
      ...(carga?.kwh === undefined && carga?.litros !== undefined ? { combustivel: true } : {}),
    };
  }

  if (x.tipo === "parcela") {
    const p = d.parcelas?.find((q) => q.id === x.refId);
    return {
      ...base,
      chave: `parcela-${x.refId}-${ym}`,
      origem: "parcela",
      conta: p?.cartao ?? undefined,
      nota: p?.nota,
      ...(p?.autoDebit ? { automatico: { tipo: "parcela", id: x.refId, mes: ym } } : {}),
    };
  }

  const fixas = x.tipo === "fixa" ? d.despesasFixas : d.veiculo.despesasFixas;
  const f = fixas.find((i) => i.id === x.refId);
  return {
    ...base,
    chave: `fixa-${x.refId}-${ym}`,
    origem: "fixa",
    categoria: x.tipo === "fixaVeiculo" ? "Veículo" : x.categoria,
    conta: f?.contaCartao,
    nota: f?.nota,
    ...(x.debitoDireto ? { automatico: { tipo: x.tipo, id: x.refId, mes: ym } } : {}),
  };
}

/** O extrato do mês: receitas, transferências e o que saiu (uma linha por pagamento de fatura).
 *  Com uma categoria escolhida, a linha da fatura fica só com a parte dessa categoria. */
export function extratoDoMes(
  receitas: Receita[],
  d: DadosDeCaixa & { cartoes: Cartoes },
  ym: YearMonth,
  mesReal: YearMonth,
  hoje: IsoDate,
  nomeDaConta: (id: string) => string,
  categoria = "",
): LinhaExtrato[] {
  const entradas = transacoesDoMes(
    {
      receitas,
      despesasCorrentes: [],
      despesasFixas: [],
      parcelas: [],
      transferencias: d.cartoes.transferencias,
      veiculo: { ...d.veiculo, despesasFixas: [], despesas: [], cargas: [] },
    },
    ym,
    mesReal,
    hoje,
    nomeDaConta,
  );
  const porCategoria =
    categoria !== "" &&
    categoria !== FILTRO_RECEITA &&
    categoria !== FILTRO_DESPESA &&
    categoria !== FILTRO_TRANSFERENCIA;
  const saidas = saidasDoMes(d, ym, mesReal, hoje).filter(
    (x) => !porCategoria || x.categoria === categoria,
  );
  const faturas = juntarPorFatura(saidas).map((x) => (porCategoria ? { ...x, categoria } : x));
  return [
    ...entradas,
    ...saidas.filter((x) => x.tipo !== "fatura").map((x) => linhaDaSaida(x, d, ym)),
    ...faturas.map((x) => linhaDaSaida(x, d, ym)),
  ].sort((a, b) =>
    a.data === b.data ? a.ordemId.localeCompare(b.ordemId) : a.data < b.data ? 1 : -1,
  );
}

/** «Não foi debitado»: a cobrança deixa de contar como paga. Na fatura apaga-se o pagamento
 *  automático; na fixa e na parcela marca-se o mês como falhado. */
export async function naoFoiDebitado(
  uid: string,
  alvo: DebitoAFalhar,
  d: DadosDeCaixa & { cartoes: Cartoes },
): Promise<void> {
  if (alvo.tipo !== "fatura") return marcarDebitoFalhado(uid, alvo);
  const { cfg } = d.cartoes;
  const pagamentos = pagamentosDaFatura(cfg.faturasPagas?.[alvo.cartao]?.[alvo.mes]);
  const pagamento = pagamentos.find((p) => p.id === alvo.pagamentoId);
  if (!pagamento) throw new Error("Este pagamento já não existe.");
  const { devido } = calcularFatura(alvo.cartao, alvo.mes, dadosDaFatura(d, d.cartoes), cfg);
  await removerPagamentoFatura(
    uid,
    alvo.cartao,
    alvo.mes,
    pagamento,
    pagamentos,
    devido,
    d.parcelas ?? [],
    d.despesasCorrentes,
    cfg.diaFechamentoFatura?.[alvo.cartao],
    cfg.diaVencimentoFatura?.[alvo.cartao],
  );
}

/** «800 € passaram para fevereiro»: o saldo das faturas do mês que ficou para outro vencimento. */
export function saldosPassados(
  d: DadosDeCaixa & { cartoes: Cartoes },
  ym: YearMonth,
): { cartao: string; destino: YearMonth; valor: Cents }[] {
  const dados = dadosDaFatura(d, d.cartoes);
  return cartoesDeCredito(d.cartoes).flatMap((cartao) =>
    (contarFaturas(cartao, dados, d.cartoes.cfg, ym).get(ym)?.transferido ?? []).map((t) => ({
      cartao,
      destino: t.mes,
      valor: t.valor,
    })),
  );
}
