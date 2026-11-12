import { Check, CircleAlert, Dot, TriangleAlert, type LucideIcon } from "lucide-react";
import type { DecisaoLinha } from "../../types";
import styles from "../Importar.module.css";

// Tudo o que é puro vive em `rotulos.ts` (a app nativa também o usa); reexporta-se para a web não mudar.
export * from "./rotulos";

/** Forma de cada decisão — usada no filtro e no selo da linha, a mesma nos
 *  dois sítios. Existe para a decisão não se ler só pela cor (WCAG 1.4.1):
 *  ✓ entra sem mexer, · é nova, ⚠ já parece existir, ! pede um olhar. */
export const ICONE_DECISAO: Record<DecisaoLinha, LucideIcon> = {
  auto_classificada: Check,
  nova: Dot,
  duplicata_provavel: TriangleAlert,
  revisao: CircleAlert,
};

/** Cor do selo da linha: segue a decisão, a mesma coisa que o texto do selo
 *  diz. Auto-classificada é positivo, nova é neutro, e as duas que pedem um
 *  olhar (provável duplicata e revisão) ficam no tom de alerta. */
export function corDecisao(d: DecisaoLinha): string {
  if (d === "auto_classificada") return styles.decisaoAuto;
  if (d === "nova") return styles.decisaoNova;
  return styles.decisaoAlerta;
}
