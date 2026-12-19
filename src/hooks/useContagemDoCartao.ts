// Ao abrir a app (web e nativa): guarda a cópia de segurança antes da contagem nova, regista os
// débitos automáticos vencidos e diz se falta mostrar o aviso e a confirmação das faturas antigas.

import { useEffect, useMemo, useRef } from "react";
import {
  aplicarDebitosAutomaticos,
  concluirContagem,
  guardarCopiaAntesDaContagem,
  marcarContagemSemHistorico,
  type ContaDoCartao,
} from "../services/contagemService";
import { useCfgStore } from "../stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "../stores/lancamentosStore";
import { useParcelasStore } from "../stores/parcelasStore";
import { useVeiculoStore } from "../stores/veiculoStore";
import {
  faturasPorConfirmar,
  temHistoricoDeCartao,
  type FaturaPorPagar,
} from "../utils/cartoes-e-parcelas/debitoAutomatico";
import { hojeIso } from "../utils/lancamentos/calculos";
import { useDadosFatura } from "./useDadosFatura";

export function useContagemDoCartao(uid: string | null | undefined, ativo = true) {
  const cfg = useCfgStore((s) => s.cfg);
  const dados = useDadosFatura();
  const despesas = useDespesasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  // Sem tudo carregado e sincronizado, os valores podiam estar curtos: não se grava nada.
  const prontos = [
    useCfgStore((s) => s.carregado && !s.erro),
    useDespesasStore((s) => s.carregado && !s.erro),
    useDespesasFixasStore((s) => s.carregado && !s.erro),
    useReceitasStore((s) => s.carregado && !s.erro),
    useTransferenciasStore((s) => s.carregado && !s.erro),
    useParcelasStore((s) => s.carregado && !s.erro),
    useVeiculoStore((s) => s.carregado && !s.erro),
  ].every(Boolean);
  const hoje = hojeIso();
  const aCorrer = useRef(false);

  const conta: ContaDoCartao = useMemo(
    () => ({ cfg, dados, despesas, parcelas }),
    [cfg, dados, despesas, parcelas],
  );
  const porConcluir = useMemo(
    () => prontos && !cfg.contagemPorFatura && temHistoricoDeCartao(cfg, dados, hoje),
    [prontos, cfg, dados, hoje],
  );
  const porConfirmar: FaturaPorPagar[] = useMemo(
    () => (porConcluir ? faturasPorConfirmar(cfg, dados, hoje) : []),
    [porConcluir, cfg, dados, hoje],
  );

  useEffect(() => {
    if (!uid || !ativo || !prontos || aCorrer.current) return;
    aCorrer.current = true;
    void (async () => {
      if (porConcluir) await guardarCopiaAntesDaContagem(uid);
      else if (!cfg.contagemPorFatura) await marcarContagemSemHistorico(uid);
      await aplicarDebitosAutomaticos(uid, conta, hoje);
    })()
      // Sem rede fica para a próxima abertura ou alteração.
      .catch(() => {})
      .finally(() => {
        aCorrer.current = false;
      });
  }, [uid, ativo, prontos, porConcluir, cfg.contagemPorFatura, conta, hoje]);

  return {
    mostrarAviso: ativo && porConcluir,
    porConfirmar,
    concluir: (confirmadas: FaturaPorPagar[]) => concluirContagem(uid!, conta, confirmadas),
  };
}
