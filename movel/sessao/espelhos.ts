// Os 10 espelhos do banco (stores persistidas em MMKV) vistos como um conjunto: repor tudo ao
// estado vazio, guardar e devolver o estado (para voltar a ligar a sincronização sem apagar o
// que já está no ecrã) e resumir se estão a carregar, carregados ou em erro.
import type { Mutate, StoreApi, UseBoundStore } from "zustand";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import { useImportacaoStore } from "@partilhado/stores/importacaoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { useAgendadasStore } from "../agendadas/agendadasStore";
import { usePendentesImportacao } from "../importacao/pendentesImportacao";
import { storageDosEspelhos } from "../substitutos/persistenciaAdiada.native";

type StoreEspelho<S extends { carregado: boolean; erro: boolean }> = UseBoundStore<
  Mutate<StoreApi<S>, [["zustand/persist", unknown]]>
>;

interface Espelho {
  /** Chave do MMKV (`finapp-*`). */
  nome: string;
  carregado: () => boolean;
  erro: () => boolean;
  subscrever: (aoMudar: () => void) => () => void;
  repor: () => void;
  /** Guarda o estado de agora e devolve quem o repõe (com `erro` a falso). */
  guardar: () => () => void;
}

function espelho<S extends { carregado: boolean; erro: boolean }>(store: StoreEspelho<S>): Espelho {
  return {
    nome: store.persist.getOptions().name ?? "",
    carregado: () => store.getState().carregado,
    erro: () => store.getState().erro,
    subscrever: (aoMudar) => store.subscribe(aoMudar),
    repor: () => store.setState(store.getInitialState(), true),
    guardar: () => {
      const antes = store.getState();
      return () => store.setState({ ...antes, erro: false }, true);
    },
  };
}

const ESPELHOS: Espelho[] = [
  espelho(useCfgStore),
  espelho(useReceitasStore),
  espelho(useDespesasStore),
  espelho(useDespesasFixasStore),
  espelho(useTransferenciasStore),
  espelho(useParcelasStore),
  espelho(useEventosStore),
  espelho(useFundosStore),
  // O TVDE saiu da nativa (28/11/2026), mas o `syncService` partilhado continua a ler o nó `tvde`
  // e o desfazer compara-o: o espelho fica para o MMKV se limpar ao trocar de conta e para o
  // estado de carregado não mentir. Nada aqui o mostra nem o grava.
  espelho(useTvdeStore),
  espelho(useVeiculoStore),
];

// Os agendados (F5) são um espelho à parte: ficam no MMKV, limpam-se e guardam-se com os outros, mas
// NÃO contam para `estadoDosEspelhos`. Uma lista de avisos que ainda não carregou (ou a app aberta
// sem rede depois de atualizar) nunca pode deixar a app em «a carregar».
const ESPELHO_AGENDADAS = espelho(useAgendadasStore);
const TODOS = [...ESPELHOS, ESPELHO_AGENDADAS];

/** Chaves MMKV de tudo o que é da conta (os 10 espelhos, o dos agendados, o rascunho da importação
 *  e os movimentos guardados para rever). O tema e a vista de Cartões são do aparelho e ficam. */
export const CHAVES_DA_CONTA = [
  ...TODOS.map((e) => e.nome),
  "finapp-importacao-rascunho",
  "finapp-importacao-pendentes",
];

/** Deixa as stores e o MMKV como numa instalação nova, quanto aos dados da conta. */
export function limparEspelhos(): void {
  for (const e of TODOS) e.repor();
  useImportacaoStore.getState().resetar();
  usePendentesImportacao.setState({ porConta: {} });
  // `removeItem` limpa também a fila adiada: nada que o `repor` acabou de enfileirar ressuscita.
  for (const chave of CHAVES_DA_CONTA) storageDosEspelhos.removeItem(chave);
}

/** Guarda o estado dos espelhos; chamar a função devolvida volta a pô-lo (sem erro). */
export function guardarEspelhos(): () => void {
  const repostos = TODOS.map((e) => e.guardar());
  return () => repostos.forEach((repor) => repor());
}

export type EstadoEspelhos = "a-carregar" | "carregados" | "erro";

export function estadoDosEspelhos(): EstadoEspelhos {
  if (ESPELHOS.some((e) => e.erro())) return "erro";
  return ESPELHOS.every((e) => e.carregado()) ? "carregados" : "a-carregar";
}

/** Para `useSyncExternalStore`: avisa quando qualquer espelho muda. */
export function observarEspelhos(aoMudar: () => void): () => void {
  const parar = ESPELHOS.map((e) => e.subscrever(aoMudar));
  return () => parar.forEach((p) => p());
}
