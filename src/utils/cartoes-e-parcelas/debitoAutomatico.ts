// Débito automático da fatura e a passagem para a contagem por pagamento (v1.2.0): o que há a
// registar. Só se deriva; quem grava é `services/contagemService.ts`.

import type { Cents, ConfigConta, IsoDate, YearMonth } from "../../types";
import { diaDoMes, mesDe, somarMeses } from "../lancamentos/calculos";
import { contarFaturas, pagamentosDaFatura, type DadosFatura } from "./fatura";

export interface FaturaPorPagar {
  cartao: string;
  mes: YearMonth;
  /** Vencimento. */
  data: IsoDate;
  valor: Cents;
}

export interface DebitoPendente extends FaturaPorPagar {
  de: string;
  id: string;
}

const cartoesDeCredito = (cfg: ConfigConta) =>
  Object.entries(cfg.tipoCartao ?? {})
    .filter(([, tipo]) => tipo === "credit")
    .map(([cartao]) => cartao);

/** Faturas em aberto cujo vencimento já passou. */
export function faturasPorConfirmar(
  cfg: ConfigConta,
  dados: DadosFatura,
  hoje: IsoDate,
): FaturaPorPagar[] {
  return cartoesDeCredito(cfg).flatMap((cartao) =>
    [...contarFaturas(cartao, dados, cfg, mesDe(hoje)).values()].flatMap((f) => {
      const data = diaDoMes(f.mes, cfg.diaVencimentoFatura?.[cartao] ?? 1);
      return f.aberto > 0 && data < hoje ? [{ cartao, mes: f.mes, data, valor: f.aberto }] : [];
    }),
  );
}

/** A conta já tinha alguma fatura com valor, incluindo as que ainda se estão a formar: há que
 *  avisar que a contagem mudou. */
export function temHistoricoDeCartao(cfg: ConfigConta, dados: DadosFatura, hoje: IsoDate): boolean {
  return cartoesDeCredito(cfg).some((cartao) =>
    [...contarFaturas(cartao, dados, cfg, somarMeses(mesDe(hoje), 2)).values()].some(
      (f) => f.total > 0,
    ),
  );
}

export const idDoDebito = (cartao: string, mes: YearMonth) => `auto_${cartao}_${mes}`;

/** As faturas que o débito automático já devia ter pago: vencidas (ou a vencer hoje), do mês em
 *  que foi ligado em diante, ainda em aberto e que a pessoa não marcou como «Não foi debitado». */
export function debitosPendentes(
  cfg: ConfigConta,
  dados: DadosFatura,
  hoje: IsoDate,
): DebitoPendente[] {
  return cartoesDeCredito(cfg).flatMap((cartao) => {
    const ligado = cfg.debitoAutomaticoFatura?.[cartao];
    if (!ligado) return [];
    return [...contarFaturas(cartao, dados, cfg, mesDe(hoje)).values()].flatMap((f) => {
      const data = diaDoMes(f.mes, cfg.diaVencimentoFatura?.[cartao] ?? 1);
      const id = idDoDebito(cartao, f.mes);
      const pagos = pagamentosDaFatura(cfg.faturasPagas?.[cartao]?.[f.mes]);
      if (
        f.mes < ligado.desde ||
        data > hoje ||
        f.aberto <= 0 ||
        cfg.debitoFalhado?.[cartao]?.[f.mes] ||
        pagos.some((p) => p.id === id)
      )
        return [];
      return [{ cartao, mes: f.mes, data, valor: f.aberto, de: ligado.de, id }];
    });
  });
}
