// Fila em memória das compras do Apple Wallet acabadas de gravar que caíram em «Outros» por o
// comerciante ser desconhecido: abre um painel rápido para escolher a categoria com um toque.
// Se a pessoa fechar o painel, a despesa já está gravada em «Outros» e nada se perde.
import { create } from "zustand";
import type { Id } from "@partilhado/types";
import type { CompraGravadaAtalho } from "./filaAtalho";

interface EstadoCategorizarAtalho {
  fila: CompraGravadaAtalho[];
  enfileirar: (novas: CompraGravadaAtalho[]) => void;
  concluir: (id: Id) => void;
  limpar: () => void;
}

export const useCategorizarAtalhoStore = create<EstadoCategorizarAtalho>((set) => ({
  fila: [],
  enfileirar: (novas) =>
    set((s) => {
      if (novas.length === 0) return s;
      const vistos = new Set(s.fila.map((c) => c.id));
      const juntar = novas.filter((c) => !vistos.has(c.id));
      return juntar.length === 0 ? s : { fila: [...s.fila, ...juntar] };
    }),
  concluir: (id) => set((s) => ({ fila: s.fila.filter((c) => c.id !== id) })),
  limpar: () => set({ fila: [] }),
}));
