// O tema de cores escolhido em Definições › Aparência › Tema: preferência só do aparelho (MMKV, como
// a Aparência e o idioma; nunca na conta). Junta-se à Aparência (Sistema, Escuro, Claro): cada tema
// tem claro e escuro. Ver `docs/planos/temas-da-app.md`.
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistenciaAdiada } from "./substitutos/persistenciaAdiada.native";

export type NomeTema =
  "anel-laranja" | "terracota" | "noite-azul" | "papel-e-tinta" | "petroleo" | "ameixa";

/** Os 6 temas de Definições, pela ordem em que aparecem. */
export const OPCOES_TEMA_CORES: ReadonlyArray<{ valor: NomeTema; rotulo: string }> = [
  { valor: "anel-laranja", rotulo: "Anel laranja" },
  { valor: "terracota", rotulo: "Terracota" },
  { valor: "noite-azul", rotulo: "Noite azul" },
  { valor: "papel-e-tinta", rotulo: "Papel e tinta" },
  { valor: "petroleo", rotulo: "Petróleo" },
  { valor: "ameixa", rotulo: "Ameixa" },
];

/** O tema do ícone. */
export const TEMA_POR_OMISSAO: NomeTema = "anel-laranja";

/** Chave do MMKV (a lista de `sessao/contaAtiva.ts` guarda-a ao sair da conta). */
export const CHAVE_TEMA_ESCOLHIDO = "finapp-tema-cores";

const ehNomeTema = (v: unknown): v is NomeTema => OPCOES_TEMA_CORES.some((o) => o.valor === v);

interface EstadoTemaEscolhido {
  tema: NomeTema;
  definirTema: (tema: NomeTema) => void;
}

export const useTemaEscolhidoStore = create<EstadoTemaEscolhido>()(
  persist(
    (set) => ({
      tema: TEMA_POR_OMISSAO,
      definirTema: (tema) => set({ tema }),
    }),
    {
      name: CHAVE_TEMA_ESCOLHIDO,
      storage: persistenciaAdiada,
      // Um valor desconhecido no disco (estragado, ou de um tema que saiu) volta ao de omissão.
      merge: (guardado, atual) => {
        const t = (guardado as Partial<EstadoTemaEscolhido> | undefined)?.tema;
        return { ...atual, tema: ehNomeTema(t) ? t : atual.tema };
      },
    },
  ),
);
