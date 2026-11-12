// A forma de cada decisão (✓ entra sem mexer, · é nova, ⚠ já parece existir, ! pede um olhar), a
// mesma da web (`ICONE_DECISAO`): a decisão não se lê só pela cor.
import { Check, CircleAlert, Dot, TriangleAlert, type LucideIcon } from "lucide-react-native";
import type { DecisaoLinha } from "@partilhado/types";

export const ICONE_DECISAO: Record<DecisaoLinha, LucideIcon> = {
  auto_classificada: Check,
  nova: Dot,
  duplicata_provavel: TriangleAlert,
  revisao: CircleAlert,
};
