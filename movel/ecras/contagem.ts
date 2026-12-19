// A contagem do cartão pela fatura paga (v1.2.0), o que os ecrãs partilham: os cartões que as contas
// de «Pago» e «A pagar» pedem e a frase do saldo que passou para outro mês. Os números saem de
// `src/utils`; aqui só se junta.
import { useMemo } from "react";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useReceitasStore, useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import type { Cents, ConfigConta, Currency, YearMonth } from "@partilhado/types";
import { calcularFatura, type DadosFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { nomeDoMes } from "@partilhado/utils/lancamentos/calculos";
import { cartoesDaConta, type Cartoes } from "@partilhado/utils/lancamentos/contagemCartoes";

export function useCartoes(): Cartoes {
  const cfg = useCfgStore((s) => s.cfg);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  return useMemo(
    () => cartoesDaConta(cfg, transferencias, receitas),
    [cfg, transferencias, receitas],
  );
}

export interface Passagem {
  cartao: string;
  nome: string;
  /** O mês em que o saldo vencia. */
  mes: YearMonth;
  destino: YearMonth;
  valor: Cents;
}

/** O saldo das faturas que venciam em `mes` e passou para um vencimento seguinte. */
export function passagensDoMes(mes: YearMonth, dados: DadosFatura, cfg: ConfigConta): Passagem[] {
  return Object.keys(cfg.faturasAdiadas ?? {})
    .filter((c) => cfg.tipoCartao?.[c] === "credit")
    .flatMap((cartao) =>
      (calcularFatura(cartao, mes, dados, cfg).transferido ?? []).map((t) => ({
        cartao,
        nome: nomeAtualDoMetodo(cfg, cartao),
        mes,
        destino: t.mes,
        valor: t.valor,
      })),
    );
}

/** «€ 800,00 passaram para fevereiro». */
export const textoDaPassagem = (p: Pick<Passagem, "valor" | "destino">, moeda: Currency) =>
  `${formatMoney(p.valor, moeda)} passaram para ${nomeDoMes(p.destino).toLowerCase()}`;
