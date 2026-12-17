// Atende o pedido de registo que chegou por link (`finapp://registo/despesa?...`) assim que há folha
// para o mostrar. Só abre; nunca grava.
import { useEffect } from "react";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { haFolhaAberta } from "../componentes/folhasAbertas";
import { TIPOS_DO_VEICULO, type PedidoRegisto } from "./linkRegisto";
import { usePedidoRegistoStore } from "./pedidoRegisto";

export const MSG_FOLHA_ABERTA = "Já há uma folha aberta.";
export const MSG_VEICULO_DESLIGADO = "O módulo Veículo está desligado nas definições.";

/** `ocupado`: já há uma folha aberta ou um leque da barra (o do «+» ou o do «Mais»); uma folha nativa
 *  não se empilha sobre outra a meio e o leque tem o véu por cima do ecrã, por isso o pedido é
 *  recusado com um aviso. Conta também qualquer `BottomSheet` da app no ecrã (`folhasAbertas`:
 *  perfil, sino, mês, menus das linhas...), além dos estados da barra. */
export function useAbrirRegistoPorLink(ocupado: boolean, abrir: (pedido: PedidoRegisto) => void) {
  const pendente = usePedidoRegistoStore((s) => s.pedido);
  const showVeiculo = useCfgStore((s) => s.cfg.showVeiculo);
  useEffect(() => {
    if (pendente === null) return;
    const pedido = usePedidoRegistoStore.getState().tomar(Date.now());
    if (pedido === null) return;
    if (ocupado || haFolhaAberta()) mostrarToast(MSG_FOLHA_ABERTA);
    else if (TIPOS_DO_VEICULO.includes(pedido.tipo) && !showVeiculo) {
      mostrarToast(MSG_VEICULO_DESLIGADO);
    } else abrir(pedido);
    // O pedido é tomado (e esvaziado) logo ao correr, por isso as outras dependências não o repetem.
  }, [pendente, ocupado, showVeiculo, abrir]);
}
