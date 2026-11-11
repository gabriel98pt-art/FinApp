// A linha do Início que resume o orçamento: «2 categorias perto do limite · Comida, Lazer». A web
// (`components/AvisoOrcamento.tsx`) monta o texto à mão; a app nativa não pode importar
// componentes, por isso a regra vive aqui.

import { LIMIAR_PERTO_ORCAMENTO, type StatusOrcamento } from "./orcamento";

export interface AvisoOrcamentoTexto {
  texto: string;
  /** Os nomes das categorias, as estouradas primeiro. */
  nomes: string;
}

/** `null` quando nada está perto do teto (a linha some). Sempre amarela, perto ou acima. */
export function avisoDeOrcamento(status: StatusOrcamento[]): AvisoOrcamentoTexto | null {
  const estouradas = status.filter((s) => s.estourado);
  const pertos = status.filter((s) => !s.estourado && s.pct >= LIMIAR_PERTO_ORCAMENTO);
  const total = estouradas.length + pertos.length;
  if (total === 0) return null;
  const plural = total > 1;
  let texto: string;
  if (estouradas.length > 0 && pertos.length === 0) {
    texto = `${total} ${plural ? "categorias acima" : "categoria acima"} do limite`;
  } else if (estouradas.length === 0) {
    texto = `${total} ${plural ? "categorias perto" : "categoria perto"} do limite`;
  } else {
    texto = `${total} ${plural ? "categorias perto ou acima" : "categoria perto ou acima"} do limite`;
  }
  return { texto, nomes: [...estouradas, ...pertos].map((s) => s.categoria).join(", ") };
}
