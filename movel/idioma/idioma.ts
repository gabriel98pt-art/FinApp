// O idioma da app: preferência local (só no aparelho, MMKV como o tema; nunca na conta) e o idioma
// EFETIVO, que decide se os textos passam por `adaptarPtBr`. A base é sempre português de Portugal.
import { useCallback } from "react";
import { NativeModules, Platform } from "react-native";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistenciaAdiada } from "../substitutos/persistenciaAdiada.native";
import { adaptarPtBr } from "./adaptarPtBr";

export type PreferenciaIdioma = "automatico" | "pt-PT" | "pt-BR";
export type IdiomaEfetivo = "pt-PT" | "pt-BR";

/** As 3 opções de Definições > Idioma, com o texto de cada uma. */
export const OPCOES_IDIOMA: ReadonlyArray<{ valor: PreferenciaIdioma; rotulo: string }> = [
  { valor: "automatico", rotulo: "Automático" },
  { valor: "pt-PT", rotulo: "Português (Portugal)" },
  { valor: "pt-BR", rotulo: "Português (Brasil)" },
];

/** Chave do MMKV (a mesma lista de `sessao/contaAtiva.ts` guarda-a ao sair da conta). */
export const CHAVE_IDIOMA = "finapp-idioma";

const ehPreferencia = (v: unknown): v is PreferenciaIdioma =>
  v === "automatico" || v === "pt-PT" || v === "pt-BR";

/** Automático: só escolhe PT-BR se a PRIMEIRA língua do aparelho for claramente pt-BR; qualquer
 *  outra coisa (inglês, pt-PT, nada) fica em PT-PT. Pura, para se poder testar. */
export function resolverIdioma(
  preferencia: PreferenciaIdioma,
  linguasDoAparelho: readonly string[],
): IdiomaEfetivo {
  if (preferencia !== "automatico") return preferencia;
  const primeira = linguasDoAparelho[0]?.replace("_", "-").toLowerCase();
  return primeira === "pt-br" || primeira?.startsWith("pt-br-") ? "pt-BR" : "pt-PT";
}

/** As línguas preferidas do aparelho, da mais para a menos preferida.
 *  Só iOS: o `Intl` devolve a região de desenvolvimento da app (pt-PT) em vez da escolha da pessoa,
 *  por isso lê-se `AppleLanguages` do módulo `SettingsManager` do próprio React Native (sem
 *  dependência nova). No Android entra o `Intl` (que lá segue a escolha do sistema). */
export function linguasDoAparelho(): string[] {
  try {
    if (Platform.OS === "ios") {
      const apple: unknown = NativeModules.SettingsManager?.settings?.AppleLanguages;
      if (Array.isArray(apple) && apple.every((l) => typeof l === "string")) {
        return apple as string[];
      }
    }
    return [Intl.DateTimeFormat().resolvedOptions().locale];
  } catch {
    // Sem forma de saber a língua, a base (PT-PT) é a escolha segura.
    return [];
  }
}

interface EstadoIdioma {
  preferencia: PreferenciaIdioma;
  definirIdioma: (preferencia: PreferenciaIdioma) => void;
}

export const useIdiomaStore = create<EstadoIdioma>()(
  persist(
    (set) => ({
      preferencia: "automatico",
      definirIdioma: (preferencia) => set({ preferencia }),
    }),
    {
      name: CHAVE_IDIOMA,
      storage: persistenciaAdiada,
      // Um valor estragado no disco volta ao Automático.
      merge: (guardado, atual) => {
        const p = (guardado as Partial<EstadoIdioma> | undefined)?.preferencia;
        return { ...atual, preferencia: ehPreferencia(p) ? p : atual.preferencia };
      },
    },
  ),
);

/** O idioma efetivo de agora, para quem não é um componente (alertas, avisos). */
export function idiomaEfetivoAgora(): IdiomaEfetivo {
  return resolverIdioma(useIdiomaStore.getState().preferencia, linguasDoAparelho());
}

/** Adapta o texto ao idioma efetivo de agora. Para saídas fora do React; nos componentes, `Texto`. */
export function adaptarAoIdioma(texto: string): string {
  return idiomaEfetivoAgora() === "pt-BR" ? adaptarPtBr(texto) : texto;
}

/** Frase com dados da pessoa (nomes, descrições): adapta só o modelo e mete os dados intactos nos
 *  `{}`, por ordem. O adaptador nunca toca no que a pessoa escreveu. */
export function fraseComDado(modelo: string, ...dados: string[]): string {
  let i = 0;
  return adaptarAoIdioma(modelo).replace(/\{\}/g, () => dados[i++] ?? "");
}

/** Reativo: muda na hora quando a pessoa escolhe outro idioma em Definições. */
export function useIdioma(): {
  preferencia: PreferenciaIdioma;
  efetivo: IdiomaEfetivo;
  definir: (preferencia: PreferenciaIdioma) => void;
  adaptar: (texto: string) => string;
} {
  const preferencia = useIdiomaStore((s) => s.preferencia);
  const definir = useIdiomaStore((s) => s.definirIdioma);
  const efetivo = resolverIdioma(preferencia, linguasDoAparelho());
  // Estável enquanto o idioma não muda: quem a põe em dependências de efeitos não os repete à toa.
  const adaptar = useCallback(
    (texto: string) => (efetivo === "pt-BR" ? adaptarPtBr(texto) : texto),
    [efetivo],
  );
  return { preferencia, efetivo, definir, adaptar };
}
