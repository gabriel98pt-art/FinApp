// O que o cabeçalho precisa de saber dos ecrãs: a altura que ocupa (para o conteúdo começar por
// baixo dele) e se o conteúdo já rolou (a web só dá vidro ao cabeçalho passados 12 px).
import { create } from "zustand";

interface TopoEstado {
  altura: number;
  rolado: boolean;
  definirAltura: (altura: number) => void;
  definirRolado: (rolado: boolean) => void;
}

/** Passados estes pontos de rolagem o cabeçalho ganha vidro (`> 12px` do `Header.tsx` da web). */
export const LIMITE_ROLADO = 12;

export const useTopoStore = create<TopoEstado>((set) => ({
  altura: 0,
  rolado: false,
  definirAltura: (altura) => set((s) => (s.altura === altura ? s : { altura })),
  definirRolado: (rolado) => set((s) => (s.rolado === rolado ? s : { rolado })),
}));
