// As abas da app (porte de `src/constants/abas.ts`, que usa componentes da web): o mesmo id, a
// mesma ordem e os mesmos títulos. `abas.test.ts` confere-os com a web. Os nomes das rotas são os
// ficheiros de `app/(conta)/(abas)/`.
import {
  Car,
  CarTaxiFront,
  ClipboardList,
  CreditCard,
  House,
  Settings,
  TrendingDown,
  TrendingUp,
  type LucideIcon,
} from "lucide-react-native";
import type { ComponentType } from "react";
import type { ConfigConta } from "@partilhado/types";
import IconeAnalise from "./IconeAnalise";

export type AbaId =
  | "inicio"
  | "receitas"
  | "despesas"
  | "veiculo"
  | "cartoes"
  | "planejamento"
  | "analise"
  | "tvde"
  | "definicoes";

export type IconeAba = LucideIcon | ComponentType<{ size?: number; color?: string }>;

export interface AbaDef {
  id: AbaId;
  /** Nome da rota em `app/(conta)/(abas)/` (`index` é o Início). */
  rota: string;
  titulo: string;
  Icone: IconeAba;
}

export const ABAS: AbaDef[] = [
  { id: "inicio", rota: "index", titulo: "Início", Icone: House },
  { id: "receitas", rota: "receitas", titulo: "Receitas", Icone: TrendingUp },
  { id: "despesas", rota: "despesas", titulo: "Despesas", Icone: TrendingDown },
  { id: "veiculo", rota: "veiculo", titulo: "Veículo", Icone: Car },
  { id: "cartoes", rota: "cartoes", titulo: "Cartões", Icone: CreditCard },
  { id: "planejamento", rota: "planeamento", titulo: "Planeamento", Icone: ClipboardList },
  { id: "analise", rota: "analise", titulo: "Análise", Icone: IconeAnalise },
  { id: "tvde", rota: "tvde", titulo: "TVDE", Icone: CarTaxiFront },
  { id: "definicoes", rota: "definicoes", titulo: "Definições", Icone: Settings },
];

const aba = (id: AbaId): AbaDef => {
  const a = ABAS.find((x) => x.id === id);
  if (!a) throw new Error(`aba desconhecida: ${id}`);
  return a;
};

/** Barra: Início, Receitas, o «+» ao centro, Despesas e Mais. */
export const NAV_ESQUERDA: AbaDef[] = [aba("inicio"), aba("receitas")];
export const NAV_DIREITA: AbaDef[] = [aba("despesas")];

/** O que o «Mais» abre, na mesma ordem da web. */
export const ABAS_MENU_MAIS: AbaDef[] = [
  aba("cartoes"),
  aba("planejamento"),
  aba("analise"),
  aba("veiculo"),
  aba("tvde"),
  aba("definicoes"),
];

/** Veículo e TVDE só aparecem com o módulo ligado (`cfg.showVeiculo`, `cfg.showTvde`). */
export function abasDoMais(cfg: Pick<ConfigConta, "showVeiculo" | "showTvde">): AbaDef[] {
  return ABAS_MENU_MAIS.filter(
    (a) => (a.id !== "tvde" || cfg.showTvde) && (a.id !== "veiculo" || cfg.showVeiculo),
  );
}

/** Ecrãs em que o seletor de mês aparece (`ROTAS_COM_MES` do Header da web). */
export const ROTAS_COM_MES: string[] = [
  "index",
  "receitas",
  "despesas",
  "cartoes",
  "veiculo",
  "planeamento",
  "analise",
  "tvde",
];

/** Ecrãs em que o canto esquerdo é «Voltar» e não o perfil (`SUBPAGINAS` da web, mais a caixa de
 *  saída, que se abre das Definições, e o importar extrato, que se abre de Cartões). */
export const ROTAS_SUBPAGINA: string[] = ["definicoes", "caixa", "importar"];

/** Subpáginas que se abrem de outra aba: o «Voltar» leva à de origem, e a aba Mais da barra
 *  mostra a de origem enquanto elas estão abertas. A caixa (ecrã empurrado por cima das abas, sem
 *  barra à vista) só usa a origem como destino do «Voltar» quando abre a frio; na barra não conta. */
export const ORIGEM_DA_SUBPAGINA: Record<string, string> = {
  caixa: "definicoes",
  importar: "cartoes",
};
