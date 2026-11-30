// A conta de revisão da Apple: os MESMOS dados do modo demo (os das capturas), no formato em que a
// app os lê em `users/{uid}/fin_v5`. Gera-se pelo jest, que já resolve `@partilhado/*`:
//   CONTA_REVISAO=<ficheiro.json> npx jest dev/demo/contaRevisao
// e grava-se à mão no Firebase da conta de revisão. Nada daqui entra na app nem escreve no banco.
import type { IsoDate } from "@partilhado/types";
import { dadosDemo } from "./demo";

export const NOME_CONTA_REVISAO = "Conta de demonstração";

/** Lista para o mapa `{id: item}` do RTDB: o id é a chave e não vai dentro (como em `paraLista`). */
const porId = <T extends { id: string }>(itens: T[]) =>
  Object.fromEntries(itens.map(({ id, ...item }) => [id, item]));

/** O que o RTDB guarda de facto: sem `undefined` nem `null`, e sem objetos ou listas vazias. */
export function comoNoRtdb(valor: unknown): unknown {
  if (valor === null) return undefined;
  if (typeof valor !== "object") return valor;
  const pares = Object.entries(valor)
    .map(([chave, v]) => [chave, comoNoRtdb(v)] as const)
    .filter(([, v]) => v !== undefined);
  if (pares.length === 0) return undefined;
  return Array.isArray(valor) ? pares.map(([, v]) => v) : Object.fromEntries(pares);
}

/** A árvore de `fin_v5`, com as datas contadas a partir de `hoje`. O Veículo fica ligado (as contas
 *  novas nascem sem ele) e o tema segue o sistema, como no demo. */
export function contaRevisao(hoje: IsoDate): Record<string, unknown> {
  const d = dadosDemo(hoje);
  const arvore = comoNoRtdb({
    cfg: { ...d.cfgBruta, nome: NOME_CONTA_REVISAO, showVeiculo: true },
    receitas: porId(d.receitas),
    despesasCorrentes: porId(d.despesas),
    despesasFixas: porId(d.fixas),
    parcelas: porId(d.parcelas),
    transferencias: porId(d.transferencias),
    eventos: porId(d.eventos),
    fundos: porId(d.fundos),
    veiculo: {
      cargas: porId(d.veiculo.cargas),
      despesas: porId(d.veiculo.despesas),
      despesasFixas: porId(d.veiculo.despesasFixas),
      quilometragem: porId(d.veiculo.quilometragem),
    },
  });
  return arvore as Record<string, unknown>;
}
