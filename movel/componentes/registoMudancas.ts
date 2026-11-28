import type { Cents } from "@partilhado/types";

/** Os campos do registo que se comparam com o que estava ao abrir a folha. */
export interface CamposRegisto {
  descricao: string;
  valor: Cents | null;
  data: string;
  etiqueta: string;
  conta: string;
  reembolso: boolean;
  reembolsoDe: string;
}

/** Algum campo mudou desde que a folha abriu? Decide se fechar pergunta antes e se o «Guardar
 *  alterações» de uma edição fica ativo. */
export function haMudancas(inicial: CamposRegisto, atual: CamposRegisto): boolean {
  return (Object.keys(inicial) as (keyof CamposRegisto)[]).some((k) => inicial[k] !== atual[k]);
}
