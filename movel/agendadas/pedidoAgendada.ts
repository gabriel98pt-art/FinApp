// Pedido de abrir o registo rápido com um agendado dentro (o sino pede, a barra de abas abre):
// as duas folhas nunca estão abertas ao mesmo tempo, por isso é a barra, dona da folha do registo,
// que lê isto. Só memória: nada é gravado.
import { create } from "zustand";
import type { Agendada } from "./agendadas";

export interface PedidoAgendada {
  agendada: Agendada;
  /** «editar» guarda por cima do agendado (continua agendado); «confirmar» cria o lançamento e
   *  apaga o agendado (Editar e confirmar). */
  modo: "editar" | "confirmar";
  /** Porque se abriu a confirmar (ex.: o cartão já não existe): aparece no formulário. */
  aviso?: string;
}

export const usePedidoAgendadaStore = create<{
  pedido: PedidoAgendada | null;
  abrir: (pedido: PedidoAgendada) => void;
  fechar: () => void;
}>((set) => ({
  pedido: null,
  abrir: (pedido) => set({ pedido }),
  fechar: () => set({ pedido: null }),
}));
