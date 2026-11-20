// O quadro de Cartões de um mês: uma linha por conta ou cartão, com o que a lista mostra e o que
// a folha da conta mostra. A web (`pages/Cartoes.tsx`) junta estas contas dentro do componente; a
// app nativa não pode importar componentes, por isso a junção vive aqui, com teste e sem nada de
// interface. NÃO há cálculo novo: só `calcularFatura`, `resumosDasContas`, `pagamentosDaFatura`
// e `vencimentosDeFaturas`, chamados como a página os chama. A web continua com a sua cópia.

import type {
  Cents,
  ConfigConta,
  FaturaCalculada,
  IsoDate,
  PagamentoFatura,
  TipoCartao,
  YearMonth,
} from "../../types";
import { mesDe, somarMeses } from "../lancamentos/calculos";
import { nomeAtualDoMetodo } from "./instituicoes";
import { resumosDasContas, type DadosContas } from "./contas";
import { calcularFatura, pagamentosDaFatura, type DadosFatura } from "./fatura";
import { vencimentosDeFaturas } from "./vencimentos";

/** O selo da fatura, como a folha da conta o escreve. A lista só distingue pago de a pagar. */
export type EstadoFatura = "Pago" | "Parcial" | "A pagar";

export interface LinhaCartao {
  /** O id estável da conta (o que os lançamentos guardam). */
  id: string;
  /** Como a conta se chama hoje. */
  nome: string;
  tipo: TipoCartao;
  /** Só no crédito: a fatura do mês e a do mês seguinte (a que o ciclo do mês está a formar). */
  fatura: FaturaCalculada | null;
  faturaSeguinte: FaturaCalculada | null;
  /** A fatura seguinte ainda está em formação: o mês mostrado não é anterior ao de hoje. */
  seguinteEmFormacao: boolean;
  /** Só no crédito. */
  estado: EstadoFatura | null;
  /** O número da lista: o que falta pagar (crédito) ou o saldo de hoje (débito). */
  valor: Cents;
  /** A lista mostra a fatura do mês seguinte porque a do mês de hoje já está paga por inteiro.
   *  Só avança um mês e só quando o mês mostrado é o de hoje: nunca salta para daqui a 2 meses. */
  listaNaSeguinte: boolean;
  /** O selo da fatura que a lista mostra (a do mês, ou a seguinte quando `listaNaSeguinte`). */
  estadoNaLista: EstadoFatura | null;
  diaFecho: number | null;
  diaVencimento: number | null;
  /** A data em que a fatura do mês vence. Só com dia de vencimento configurado e com valor por
   *  pagar (uma fatura paga já não é um vencimento); senão, nulo. */
  vencimentoDoMes: IsoDate | null;
  /** Os pagamentos da fatura do mês, pela ordem em que estão guardados. */
  pagamentos: PagamentoFatura[];
  /** Quantos movimentos de despesa e de receita tocaram a conta no mês. */
  despesasMes: number;
  receitasMes: number;
  /** O saldo de hoje (só faz sentido no débito). */
  saldoAtual: Cents;
}

function estadoDaFatura(f: FaturaCalculada): EstadoFatura {
  if (f.devido > 0 && f.restante === 0) return "Pago";
  return f.pago > 0 ? "Parcial" : "A pagar";
}

export function linhasDosCartoes(p: {
  cfg: ConfigConta;
  dados: DadosFatura;
  dadosContas: DadosContas;
  mes: YearMonth;
  hoje: IsoDate;
}): LinhaCartao[] {
  const { cfg, dados, dadosContas, mes, hoje } = p;
  const seguinte = somarMeses(mes, 1);
  return resumosDasContas(dadosContas, cfg, mes, hoje).map((r) => {
    const credito = r.tipo === "credit";
    const fatura = credito ? calcularFatura(r.conta, mes, dados, cfg) : null;
    const faturaSeguinte = credito ? calcularFatura(r.conta, seguinte, dados, cfg) : null;
    const diaVencimento = cfg.diaVencimentoFatura?.[r.conta] || null;
    const vencimentoDoMes =
      fatura && diaVencimento
        ? (vencimentosDeFaturas(
            [{ cartao: r.conta, restante: fatura.restante }],
            mes,
            cfg.diaVencimentoFatura,
          )[0]?.dia ?? null)
        : null;
    const listaNaSeguinte =
      !!fatura && !!faturaSeguinte && mes === mesDe(hoje) && estadoDaFatura(fatura) === "Pago";
    const naLista = listaNaSeguinte ? faturaSeguinte : fatura;
    return {
      id: r.conta,
      nome: nomeAtualDoMetodo(cfg, r.conta),
      tipo: r.tipo,
      fatura,
      faturaSeguinte,
      seguinteEmFormacao: mes >= mesDe(hoje),
      estado: fatura ? estadoDaFatura(fatura) : null,
      estadoNaLista: naLista ? estadoDaFatura(naLista) : null,
      valor: naLista ? naLista.restante : r.saldoAtual,
      listaNaSeguinte,
      diaFecho: cfg.diaFechamentoFatura?.[r.conta] || null,
      diaVencimento,
      vencimentoDoMes,
      pagamentos: fatura ? pagamentosDaFatura(cfg.faturasPagas?.[r.conta]?.[mes]) : [],
      despesasMes: r.despesasMes,
      receitasMes: r.receitasMes,
      saldoAtual: r.saldoAtual,
    };
  });
}
