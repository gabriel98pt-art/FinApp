// O pedido de abrir o registo que chegou por link e ainda não foi atendido. O link chega antes de
// haver conta (arranque a frio, ou ainda no login): fica aqui e quem tem a folha (`BarraAbas`) toma-o
// quando houver sessão. Só vive na memória e caduca depressa: um link esquecido no ecrã de login não
// pode abrir uma folha horas depois.
import { create } from "zustand";
import type { PedidoRegisto } from "./linkRegisto";

export const VALIDADE_PEDIDO_MS = 5 * 60 * 1000;

interface Estado {
  pedido: PedidoRegisto | null;
  recebidoEm: number;
  /** Um link novo substitui o que ainda esperava. */
  guardar: (pedido: PedidoRegisto, agora: number) => void;
  /** Devolve o pedido (se ainda for válido) e esvazia-o: cada link atende-se uma só vez. */
  tomar: (agora: number) => PedidoRegisto | null;
  /** Deita fora o que esperava (troca de conta). */
  descartar: () => void;
}

export const usePedidoRegistoStore = create<Estado>((set, get) => ({
  pedido: null,
  recebidoEm: 0,
  guardar: (pedido, agora) => set({ pedido, recebidoEm: agora }),
  descartar: () => set({ pedido: null }),
  tomar: (agora) => {
    const { pedido, recebidoEm } = get();
    set({ pedido: null });
    return pedido !== null && agora - recebidoEm <= VALIDADE_PEDIDO_MS ? pedido : null;
  },
}));
