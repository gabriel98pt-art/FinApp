// Carrega as stores com a conta de exemplo (relógio em 15/07/2026) para os testes dos ecrãs.
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  cfgExemplo,
  despesasExemplo,
  eventosExemplo,
  fixasExemplo,
  MES_EXEMPLO,
  parcelasExemplo,
  receitasExemplo,
  transferenciasExemplo,
  veiculoExemplo,
} from "@partilhado/testes/contaExemplo";

/** Só o relógio é falso: temporizadores e promessas continuam reais. */
export function fixarRelogio() {
  jest.useFakeTimers({
    now: new Date(2026, 6, 15, 12),
    doNotFake: [
      "setTimeout",
      "setInterval",
      "setImmediate",
      "clearTimeout",
      "clearInterval",
      "clearImmediate",
      "nextTick",
      "queueMicrotask",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
}

const lista = <T>(itens: T[]) => ({ itens, carregado: true, erro: false });

export function carregarContaExemplo() {
  useCfgStore.setState({ cfg: cfgExemplo, carregado: true });
  useReceitasStore.setState(lista(receitasExemplo));
  useDespesasStore.setState(lista(despesasExemplo));
  useDespesasFixasStore.setState(lista(fixasExemplo));
  useParcelasStore.setState(lista(parcelasExemplo));
  useTransferenciasStore.setState(lista(transferenciasExemplo));
  useEventosStore.setState(lista(eventosExemplo));
  useVeiculoStore.setState({ dados: veiculoExemplo, carregado: true, erro: false });
  useMesVisivelStore.setState({ mes: MES_EXEMPLO });
}
