// Sugere a categoria de uma compra vinda do Apple Wallet a partir do que a pessoa já lançou antes
// (memória por comerciante) e das regras de palavras-chave da importação, adaptadas às categorias
// reais da conta. Só cai em «Outros» quando o comerciante é novo e não bate em nenhuma regra.
import type { OrigemLancamento } from "@partilhado/types";
import {
  classificarLancamento,
  similaridadeDescricoes,
} from "@partilhado/utils/importacao/importacao";
import { etiquetaOuOutros } from "@partilhado/utils/lancamentos/montarRegisto";

export interface DespesaHistoricoAtalho {
  descricao: string;
  categoria: string;
  data?: string;
  origem?: OrigemLancamento;
}

export interface SugestaoCategoriaAtalho {
  categoria: string;
  /** `true` quando veio do histórico ou de regra; `false` quando caiu em «Outros» por falta de pista. */
  reconhecida: boolean;
}

const LIMIAR_HISTORICO = 0.65;

/** Equivalentes das categorias das regras de importação nas categorias padrão de uma conta nova,
 *  usados apenas quando a conta não tem uma categoria com o nome exato da regra. */
const EQUIVALENTES_PADRAO: Record<string, string[]> = {
  Mercado: ["Alimentação"],
  Restaurante: ["Alimentação"],
  Veículo: ["Transporte"],
  Portagens: ["Transporte"],
  "Contas de Casa": ["Casa"],
  Aluguel: ["Casa"],
  Telemóvel: ["Assinaturas", "Casa"],
};

export function sugerirCategoriaAtalho(
  comerciante: string,
  categoriasDespesa: string[],
  despesasHistorico: DespesaHistoricoAtalho[] = [],
): SugestaoCategoriaAtalho {
  const padrao = etiquetaOuOutros("", categoriasDespesa);
  const validas = new Set(categoriasDespesa);

  // 1. O que a pessoa já escolheu para este comerciante (ignora «Outros» e lançamentos internos,
  //    para uma compra ainda por categorizar nunca bloquear o que ela decidir depois).
  let melhorCat: string | null = null;
  let melhorSim = 0;
  let melhorData = "";
  for (const d of despesasHistorico) {
    if (!d.descricao || !d.categoria || d.categoria === "Outros") continue;
    if (d.origem === "fat" || d.origem === "recon") continue;
    if (!validas.has(d.categoria)) continue;
    const sim = similaridadeDescricoes(d.descricao, comerciante);
    const data = d.data ?? "";
    if (sim >= LIMIAR_HISTORICO && (sim > melhorSim || (sim === melhorSim && data >= melhorData))) {
      melhorSim = sim;
      melhorCat = d.categoria;
      melhorData = data;
    }
  }
  if (melhorCat !== null) {
    return { categoria: melhorCat, reconhecida: true };
  }

  // 2. Nome de categoria da conta ou regra de palavras-chave da importação.
  const alargadas = [...new Set([...categoriasDespesa, ...Object.keys(EQUIVALENTES_PADRAO)])];
  const c = classificarLancamento(
    { data: "2026-01-01", descricao: comerciante, valor: -100 },
    {
      parcelas: [],
      categoriasConfiguradas: alargadas,
      despesasHistorico: [],
      receitasHistorico: [],
    },
  );
  if (c.tipo === "despesa" && c.categoria && c.categoria !== "Outros") {
    if (validas.has(c.categoria)) {
      return { categoria: c.categoria, reconhecida: true };
    }
    const equiv = (EQUIVALENTES_PADRAO[c.categoria] ?? []).find((nome) => validas.has(nome));
    if (equiv) {
      return { categoria: equiv, reconhecida: true };
    }
  }

  return { categoria: padrao, reconhecida: false };
}
