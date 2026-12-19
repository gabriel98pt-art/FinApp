import { useMemo } from "react";
import { useCfgStore } from "../stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "../stores/lancamentosStore";
import { useParcelasStore } from "../stores/parcelasStore";
import { useVeiculoStore } from "../stores/veiculoStore";
import { cartoesDaConta, type Cartoes } from "../utils/lancamentos/contagemCartoes";
import type { DadosDeCaixa } from "../utils/lancamentos/resumoMensal";

/** Tudo o que as contas de «Pago» e «A pagar» precisam, com os cartões: o que se cobra no crédito
 *  conta pela fatura. */
export function useCaixa(): DadosDeCaixa & { cartoes: Cartoes } {
  const cfg = useCfgStore((s) => s.cfg);
  const receitas = useReceitasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const despesasCorrentes = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);

  return useMemo(
    () => ({
      despesasCorrentes,
      despesasFixas,
      veiculo,
      parcelas,
      cartoes: cartoesDaConta(cfg, transferencias, receitas),
    }),
    [cfg, receitas, transferencias, despesasCorrentes, despesasFixas, parcelas, veiculo],
  );
}
