// Pedido de abrir os Lembretes, vindo do toque num aviso de um agendado. Há um sino em cada
// cabeçalho montado: o layout da conta diz em que ecrã se atende (`entregar`, só com a conta
// pronta) e só o sino desse ecrã o toma, uma vez. Só memória: nada é gravado.
import { create } from "zustand";

export const usePedidoLembretesStore = create<{
  /** `rota` é `null` enquanto ninguém disse onde atender (app ainda a abrir). */
  pedido: { rota: string | null } | null;
  pedir: () => void;
  /** `caminho` do ecrã à vista (`usePathname`); `/` é a rota `index`. */
  entregar: (caminho: string) => void;
  /** O sino de `rota` pergunta se é com ele; a resposta `true` esvazia o pedido. */
  tomar: (rota: string) => boolean;
  limpar: () => void;
}>((set, get) => ({
  pedido: null,
  pedir: () => set({ pedido: { rota: null } }),
  entregar: (caminho) => {
    const { pedido } = get();
    const rota = caminho === "/" ? "index" : caminho.slice(1);
    if (pedido && pedido.rota !== rota) set({ pedido: { rota } });
  },
  tomar: (rota) => {
    if (get().pedido?.rota !== rota) return false;
    set({ pedido: null });
    return true;
  },
  limpar: () => set({ pedido: null }),
}));
