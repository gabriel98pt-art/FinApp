// O tema escolhido em Definições › Aparência › Tema: preferência só do aparelho (MMKV, como o idioma;
// nunca na conta). São 12 temas e cada um é claro OU escuro: o modo vem do tema, já não há uma escolha
// à parte. Ver `docs/planos/temas-12-modo-fixo.md`.
import { Appearance } from "react-native";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistenciaAdiada, storageDosEspelhos } from "./substitutos/persistenciaAdiada.native";

export type NomeTema =
  | "anel-claro"
  | "terracota"
  | "ceu"
  | "papel-e-tinta"
  | "menta"
  | "lavanda"
  | "anel-laranja"
  | "terracota-escura"
  | "noite-azul"
  | "grafite"
  | "petroleo"
  | "ameixa";

/** Os 12 temas de Definições, pela ordem em que aparecem: primeiro os claros, depois os escuros. */
export const OPCOES_TEMA_CORES: ReadonlyArray<{
  valor: NomeTema;
  rotulo: string;
  modo: "claro" | "escuro";
}> = [
  { valor: "anel-claro", rotulo: "Anel claro", modo: "claro" },
  { valor: "terracota", rotulo: "Terracota", modo: "claro" },
  { valor: "ceu", rotulo: "Céu", modo: "claro" },
  { valor: "papel-e-tinta", rotulo: "Papel e tinta", modo: "claro" },
  { valor: "menta", rotulo: "Menta", modo: "claro" },
  { valor: "lavanda", rotulo: "Lavanda", modo: "claro" },
  { valor: "anel-laranja", rotulo: "Anel laranja", modo: "escuro" },
  { valor: "terracota-escura", rotulo: "Terracota escura", modo: "escuro" },
  { valor: "noite-azul", rotulo: "Noite azul", modo: "escuro" },
  { valor: "grafite", rotulo: "Grafite", modo: "escuro" },
  { valor: "petroleo", rotulo: "Petróleo", modo: "escuro" },
  { valor: "ameixa", rotulo: "Ameixa", modo: "escuro" },
];

/** O tema do ícone. */
export const TEMA_POR_OMISSAO: NomeTema = "anel-laranja";

/** Chave do MMKV (a lista de `sessao/contaAtiva.ts` guarda-a ao sair da conta). */
export const CHAVE_TEMA_ESCOLHIDO = "finapp-tema-cores";

/** Chave do `themeStore` (a web usa-o; a nativa só a lê, uma vez, na migração do modo antigo). */
const CHAVE_MODO_ANTIGO = "finapp-tema";

/** Versão do que se guarda: 0 eram 6 temas com modo à parte; 1 são os 12 de modo fixo. */
const VERSAO = 1;

const ehNomeTema = (v: unknown): v is NomeTema => OPCOES_TEMA_CORES.some((o) => o.valor === v);

/** Os 6 ids antigos e o que cada um vira, no modo claro e no escuro. O `terracota` existe antes e
 *  depois com significados diferentes: só a versão guardada diz qual é qual. */
const DO_TEMA_ANTIGO: Record<string, Record<"dark" | "light", NomeTema>> = {
  "anel-laranja": { light: "anel-claro", dark: "anel-laranja" },
  terracota: { light: "terracota", dark: "terracota-escura" },
  "noite-azul": { light: "ceu", dark: "noite-azul" },
  "papel-e-tinta": { light: "papel-e-tinta", dark: "grafite" },
  petroleo: { light: "menta", dark: "petroleo" },
  ameixa: { light: "lavanda", dark: "ameixa" },
};

/** O tema novo que corresponde ao que a pessoa via (id antigo e modo em que o via). Pura. Um id que já
 *  é dos novos fica como está (migrar duas vezes dá o mesmo); um id desconhecido volta ao de omissão. */
export function mapearTemaAntigo(id: unknown, modo: "dark" | "light"): NomeTema {
  if (typeof id === "string" && Object.hasOwn(DO_TEMA_ANTIGO, id)) return DO_TEMA_ANTIGO[id][modo];
  return ehNomeTema(id) ? id : TEMA_POR_OMISSAO;
}

/** O modo em que a pessoa via a app antes: lê-se direto do armazenamento, sem esperar pela store.
 *  Sem nada guardado era o de omissão do `themeStore` (escuro); «sistema» ou ilegível, o do aparelho. */
function lerModoAntigo(): "dark" | "light" {
  const aparelho = () => (Appearance.getColorScheme() === "dark" ? "dark" : "light");
  const bruto = storageDosEspelhos.getItem(CHAVE_MODO_ANTIGO);
  if (bruto === null) return "dark";
  try {
    const modo: unknown = (JSON.parse(bruto) as { state?: { theme?: unknown } } | null)?.state
      ?.theme;
    return modo === "dark" || modo === "light" ? modo : aparelho();
  } catch {
    // Texto que não é JSON: conta como ilegível e segue o aparelho.
    return aparelho();
  }
}

/** O tema de quem ainda não escolheu nenhum: o Anel laranja no modo em que a pessoa via a app (o
 *  `migrate` só corre quando há uma escolha guardada, e quem nunca abriu a folha Tema não tem nenhuma). */
const temaInicial = (): NomeTema => mapearTemaAntigo(TEMA_POR_OMISSAO, lerModoAntigo());

interface EstadoTemaEscolhido {
  tema: NomeTema;
  definirTema: (tema: NomeTema) => void;
}

export const useTemaEscolhidoStore = create<EstadoTemaEscolhido>()(
  persist(
    (set) => ({
      tema: temaInicial(),
      definirTema: (tema) => set({ tema }),
    }),
    {
      name: CHAVE_TEMA_ESCOLHIDO,
      storage: persistenciaAdiada,
      version: VERSAO,
      // Só corre com o que foi guardado antes da versão 1 (6 temas com modo à parte).
      migrate: (guardado, versao) => {
        if (versao >= VERSAO) return guardado as EstadoTemaEscolhido;
        const id = (guardado as { tema?: unknown } | null)?.tema;
        return { tema: mapearTemaAntigo(id, lerModoAntigo()) } as EstadoTemaEscolhido;
      },
      // Um valor desconhecido no disco (estragado, ou de um tema que saiu) volta ao de omissão.
      merge: (guardado, atual) => {
        const t = (guardado as Partial<EstadoTemaEscolhido> | undefined)?.tema;
        return { ...atual, tema: ehNomeTema(t) ? t : atual.tema };
      },
    },
  ),
);
