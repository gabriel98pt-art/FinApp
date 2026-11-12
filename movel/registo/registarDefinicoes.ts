// Gravar na nativa as definições gerais (P9a): Módulo TVDE, Modo discreto, Módulo Veículo, Tipo de
// veículo, Moeda da conta e Início da semana. Cada uma é UM valor absoluto em `cfg/{chave}` pelo
// `atualizarConfig` da web, sem mudanças, e vai pelo mesmo caminho do registo (`gravar`: caixa de
// saída e limite de 2 s), SEM ponto de desfazer (o `atualizarConfig` não chama o
// `snapshotHistorico`, como na web). Reenviar é idempotente. Nunca se grava a `cfg` inteira.
//
// A configuração lê-se da store NESTE instante, não a do ecrã: por carregar ou com erro recusa-se
// («Alguns valores não sincronizaram...»; gravar sobre o que não se viu pisaria a conta). Os
// interruptores gravam o contrário do valor lido AGORA (absoluto). Valores fora da lista recusam-se
// antes de gravar (`montarDefinicoes`). Limite aceite, o de toda a `cfg`: a última gravação ganha.
//
// O tema (claro, escuro, sistema) NÃO passa por aqui: é só do aparelho (`useThemeStore`) e não
// grava nada na conta.
import { atualizarConfig } from "@partilhado/services/cfgService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { ConfigConta } from "@partilhado/types";
import {
  montarInicioSemana,
  montarMoeda,
  montarTipoVeiculo,
} from "@partilhado/utils/dados/montarDefinicoes";
import { MSG_SEM_SINCRONIZAR } from "./registarFaturas";
import { gravar, type ResultadoRegisto } from "./registarLancamento";

export const MSG_ERRO_ALTERAR = "Não foi possível alterar.";

export type Avisar = ((mensagem: string) => void) | undefined;

/** A configuração como está agora, ou `null` se ainda não carregou ou não sincronizou. */
export function cfgAgora(): ConfigConta | null {
  const { cfg, carregado, erro } = useCfgStore.getState();
  return carregado && !erro ? cfg : null;
}

export const semSincronizar = (): Promise<ResultadoRegisto> =>
  Promise.resolve({ estado: "invalido", erro: MSG_SEM_SINCRONIZAR });

function alterar(
  uid: string,
  mudanca: Partial<ConfigConta>,
  ok: string,
  avisar: Avisar,
): Promise<ResultadoRegisto> {
  // `ok` vazio: sem aviso de sucesso (o Modo discreto não tem na web), mas o «Guardado no
  // telemóvel...» de quando não há rede continua a aparecer.
  const aviso = (mensagem: string) => {
    if (mensagem !== "") (avisar ?? mostrarToast)(mensagem);
  };
  return gravar(uid, () => atualizarConfig(uid, mudanca), ok, aviso, MSG_ERRO_ALTERAR);
}

/** Liga ou desliga o Módulo TVDE: grava o contrário do que a store tem agora. */
export function alternarModuloTvde(uid: string, avisar?: Avisar): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  const ligar = !cfg.showTvde;
  return alterar(
    uid,
    { showTvde: ligar },
    ligar ? "Módulo TVDE ligado" : "Módulo TVDE desligado",
    avisar,
  );
}

/** Liga ou desliga o Modo discreto (sem aviso de sucesso, como na web). */
export function alternarModoDiscreto(uid: string, avisar?: Avisar): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  return alterar(uid, { modoDiscreto: !cfg.modoDiscreto }, "", avisar);
}

/** Liga ou desliga o Módulo Veículo. */
export function alternarModuloVeiculo(uid: string, avisar?: Avisar): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  const ligar = !cfg.showVeiculo;
  return alterar(
    uid,
    { showVeiculo: ligar },
    ligar ? "Módulo Veículo ligado" : "Módulo Veículo desligado",
    avisar,
  );
}

/** Muda a moeda da conta (EUR, BRL, USD ou GBP). */
export function mudarMoeda(uid: string, valor: string, avisar?: Avisar): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) return semSincronizar();
  const r = montarMoeda(valor);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return alterar(uid, { currency: r.valor }, "Moeda atualizada", avisar);
}

/** Muda o dia em que a semana começa (0 = domingo a 6 = sábado). */
export function mudarInicioSemana(
  uid: string,
  valor: string | number,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) return semSincronizar();
  const r = montarInicioSemana(valor);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  return alterar(uid, { diaInicioSemana: r.valor }, "Início da semana atualizado", avisar);
}

/** Muda o tipo de veículo. Escolher o que já está não grava nada (como na web). */
export function mudarTipoVeiculo(
  uid: string,
  valor: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  const r = montarTipoVeiculo(valor);
  if (!r.ok) return Promise.resolve({ estado: "invalido", erro: r.erro });
  if (r.valor === cfg.tipoVeiculo) return Promise.resolve({ estado: "pedido" });
  return alterar(uid, { tipoVeiculo: r.valor }, "Tipo de veículo atualizado", avisar);
}
