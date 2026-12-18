// As abas fixas da app (Control Fin 2.0): Início, Extrato, o «+» ao centro, Carteira e Planear.
// Sem aba «Mais» mutante; Receitas e Despesas unificam-se em Extrato (`despesas`), Análise abre
// dentro de Planear e Veículo fica acessível pelo Início e Definições. Os nomes das rotas
// mantêm-se em `app/(conta)/(abas)/` para preservar links profundos e navegação interna.
import {
  Car,
  ClipboardList,
  CreditCard,
  House,
  ReceiptText,
  Settings,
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
  { id: "despesas", rota: "despesas", titulo: "Extrato", Icone: ReceiptText },
  { id: "veiculo", rota: "veiculo", titulo: "Veículo", Icone: Car },
  { id: "cartoes", rota: "cartoes", titulo: "Carteira", Icone: CreditCard },
  { id: "planejamento", rota: "planeamento", titulo: "Planear", Icone: ClipboardList },
  { id: "analise", rota: "analise", titulo: "Análise", Icone: IconeAnalise },
  { id: "definicoes", rota: "definicoes", titulo: "Definições", Icone: Settings },
];

const aba = (id: AbaId): AbaDef => {
  const a = ABAS.find((x) => x.id === id);
  if (!a) throw new Error(`aba desconhecida: ${id}`);
  return a;
};

/** Barra fixa de 5 posições: Início, Extrato, o «+» ao centro, Carteira e Planear. */
export const NAV_ESQUERDA: AbaDef[] = [aba("inicio"), aba("despesas")];
export const NAV_DIREITA: AbaDef[] = [aba("cartoes"), aba("planejamento")];

/** Destinos secundários fora da barra fixa (análise e veículo). */
export const ABAS_MENU_MAIS: AbaDef[] = [aba("analise"), aba("veiculo")];

/** O Veículo só aparece com o módulo ligado (`cfg.showVeiculo`). */
export function abasDoMais(cfg: Pick<ConfigConta, "showVeiculo">): AbaDef[] {
  return ABAS_MENU_MAIS.filter((a) => a.id !== "veiculo" || cfg.showVeiculo);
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
];

/** Ecrãs em que o canto esquerdo é «Voltar» e não o perfil: Definições, Minha conta, Caixa de
 *  saída, Importar extrato, Veículo e Análise. */
export const ROTAS_SUBPAGINA: string[] = [
  "definicoes",
  "conta",
  "caixa",
  "importar",
  "veiculo",
  "analise",
];

/** Subpáginas que se abrem de outra aba: o «Voltar» leva à de origem e a barra acende a aba mãe. */
export const ORIGEM_DA_SUBPAGINA: Record<string, string> = {
  caixa: "definicoes",
  importar: "despesas",
  veiculo: "index",
  analise: "planeamento",
};
