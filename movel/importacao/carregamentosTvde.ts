// Os carregamentos que a Meu TVDE exporta (ficheiro JSON, formato em
// `docs/formato-carregamentos-meu-tvde.md`), lidos e passados a linhas da importação.
// O `id` de cada carregamento NUNCA aparece no ecrã: vai só na linha (`idExterno`) e na chave da
// carga gravada (`veiculo/cargas/tvde_{id}`), que é o que impede importar o mesmo duas vezes.
// Chave fixa em vez de campo novo: o Editar do abastecimento reescreve o registo inteiro
// (`montarEdicaoVeiculo.ts`) e um campo extra perdia-se.
import type { LinhaAnalisada } from "@partilhado/types";
import { dataValida } from "@partilhado/utils/lancamentos/montarRegisto";
import {
  analisarExtrato,
  type ContaParaAnalise,
} from "@partilhado/utils/importacao/analisarExtrato";
import { LIMITES_IMPORTACAO } from "@partilhado/utils/importacao/ficheiroImportacao";

export const FORMATO_TVDE = "meu-tvde-carregamentos";
export const PREFIXO_TVDE = "tvde_";
export const MSG_FICHEIRO_TVDE_INVALIDO =
  "Este ficheiro não é uma exportação de carregamentos da Meu TVDE que a app reconheça.";
export const MSG_TVDE_DEMAIS = `O ficheiro tem carregamentos demais (máximo ${LIMITES_IMPORTACAO.linhas}).`;

export interface CarregamentoTvde {
  id: string;
  data: string;
  local: string;
  kwh: number;
  custoCentimos: number;
  nota?: string;
}

// A chave do RTDB não aceita `. # $ [ ] /`: só letras, números, `_` e `-`.
const ID_VALIDO = /^[A-Za-z0-9_-]{1,64}$/;

const eObjeto = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Um item do ficheiro, validado; `null` se lhe falta algo ou tem um valor fora do aceite. */
function lerItem(v: unknown): CarregamentoTvde | null {
  if (!eObjeto(v)) return null;
  const { id, data, local, kwh, custoCentimos, nota } = v;
  if (typeof id !== "string" || !ID_VALIDO.test(id)) return null;
  if (typeof data !== "string" || !dataValida(data)) return null;
  if (typeof local !== "string") return null;
  const localLimpo = local.trim();
  if (localLimpo.length < 1 || localLimpo.length > 120) return null;
  if (typeof kwh !== "number" || !Number.isFinite(kwh) || kwh <= 0 || kwh > 500) return null;
  if (typeof custoCentimos !== "number" || !Number.isSafeInteger(custoCentimos)) return null;
  if (custoCentimos <= 0) return null;
  if (nota !== undefined && typeof nota !== "string") return null;
  const notaLimpa = nota?.trim().slice(0, 500);
  return {
    id,
    data,
    local: localLimpo,
    kwh,
    custoCentimos,
    ...(notaLimpa ? { nota: notaLimpa } : {}),
  };
}

export type LeituraTvde =
  { ok: true; itens: CarregamentoTvde[]; ignorados: number } | { ok: false; erro: string };

/** Lê o ficheiro. Um ficheiro estranho é recusado inteiro; um item inválido (ou com um `id` já
 *  visto no mesmo ficheiro) fica de fora e conta como ignorado. */
export function lerCarregamentosTvde(texto: string): LeituraTvde {
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    // Não é JSON: é a mesma frase de um JSON com outra forma (nada do conteúdo se regista).
    return { ok: false, erro: MSG_FICHEIRO_TVDE_INVALIDO };
  }
  if (
    !eObjeto(dados) ||
    dados.formato !== FORMATO_TVDE ||
    dados.versao !== 1 ||
    dados.moeda !== "EUR" ||
    !Array.isArray(dados.carregamentos)
  ) {
    return { ok: false, erro: MSG_FICHEIRO_TVDE_INVALIDO };
  }
  if (dados.carregamentos.length > LIMITES_IMPORTACAO.linhas) {
    return { ok: false, erro: MSG_TVDE_DEMAIS };
  }
  const itens: CarregamentoTvde[] = [];
  const vistos = new Set<string>();
  for (const bruto of dados.carregamentos) {
    const item = lerItem(bruto);
    if (item && !vistos.has(item.id)) {
      vistos.add(item.id);
      itens.push(item);
    }
  }
  return { ok: true, itens, ignorados: dados.carregamentos.length - itens.length };
}

export type LinhasTvde =
  { ok: true; linhas: LinhaAnalisada[]; jaImportados: number } | { ok: false; erro: string };

/** Passa os carregamentos a linhas da importação. Os já importados (a chave `tvde_{id}` já está
 *  nas cargas) nem aparecem; os outros passam pela análise de sempre (que dá a duplicata e a
 *  decisão) e ficam como recarga com o local, os kWh e a nota do ficheiro. */
export function linhasDosCarregamentos(
  itens: readonly CarregamentoTvde[],
  conta: ContaParaAnalise,
): LinhasTvde {
  const importadas = new Set(conta.cargas.map((c) => c.id));
  const novos = itens.filter((i) => !importadas.has(`${PREFIXO_TVDE}${i.id}`));
  const jaImportados = itens.length - novos.length;
  if (novos.length === 0) return { ok: true, linhas: [], jaImportados };
  const r = analisarExtrato(
    novos.map((i) => ({ data: i.data, descricao: i.local, valor: -i.custoCentimos })),
    conta,
  );
  if (!r.ok) return r;
  const linhas = r.linhas.map((l, n) => {
    const i = novos[n];
    return {
      ...l,
      destino: "carga" as const,
      localCarga: i.local,
      kwhCarga: String(i.kwh).replace(".", ","),
      notaEscolhida: i.nota ?? "",
      idExterno: i.id,
    };
  });
  return { ok: true, linhas, jaImportados };
}
