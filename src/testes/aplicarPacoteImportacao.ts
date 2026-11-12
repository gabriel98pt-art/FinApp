// Aplica escritas da importação (`caminho: valor`, `null` apaga) a uma cópia da conta, como o RTDB o
// faria, para os testes verem o ESTADO FINAL. Toca nas árvores que a importação escreve:
// `receitas`, `despesasCorrentes`, `transferencias`, `veiculo/cargas` e `despesasFixas` (esta
// também por folha, `despesasFixas/{id}/pagoPorMes/{mês}`) e, nos pagamentos de fatura (P6d),
// `parcelas` e `cfg/faturasPagas`. Qualquer outro caminho é um erro do teste. Um valor escrito num nó substitui o nó inteiro; `null` apaga-o.

import type {
  Abastecimento,
  DespesaCorrente,
  DespesaFixa,
  PagamentoFatura,
  Parcela,
  Receita,
  Transferencia,
} from "../types";

/** `cfg/faturasPagas` no formato novo: a lista de pagamentos de cada cartão e mês. */
export type FaturasPagasNovas = Record<string, Record<string, { pagamentos: PagamentoFatura[] }>>;

export interface ContaImportacao {
  receitas: Receita[];
  despesas: DespesaCorrente[];
  fixas: DespesaFixa[];
  transferencias: Transferencia[];
  cargas: Abastecimento[];
  /** Só nos casos de pagamentos de fatura. */
  parcelas?: Parcela[];
  faturasPagas?: FaturasPagasNovas;
}

type Obj = Record<string, unknown>;

const RAIZES = [
  "receitas",
  "despesasCorrentes",
  "transferencias",
  "despesasFixas",
  "parcelas",
] as const;

const mapa = <T extends { id: string }>(itens: T[]): Obj =>
  Object.fromEntries(itens.map((i) => [i.id, structuredClone(i)]));

/** Uma escrita: o caminho relativo a `fin_v5` e o valor (`null` apaga). */
export type Escrita = readonly [caminho: string, valor: unknown];

function escrever(raiz: Obj, partes: string[], valor: unknown) {
  let no = raiz;
  partes.slice(0, -1).forEach((chave) => {
    if (no[chave] === null || typeof no[chave] !== "object") no[chave] = {};
    no = no[chave] as Obj;
  });
  const ultima = partes[partes.length - 1];
  if (valor === null) delete no[ultima];
  else no[ultima] = structuredClone(valor);
}

export function aplicarEscritas(
  conta: ContaImportacao,
  escritas: Iterable<Escrita>,
): ContaImportacao {
  const arvore: Obj = {
    receitas: mapa(conta.receitas),
    despesasCorrentes: mapa(conta.despesas),
    transferencias: mapa(conta.transferencias),
    despesasFixas: mapa(conta.fixas),
    veiculo: { cargas: mapa(conta.cargas) },
    parcelas: mapa(conta.parcelas ?? []),
    cfg: { faturasPagas: structuredClone(conta.faturasPagas ?? {}) },
  };
  for (const [caminho, valor] of escritas) {
    const partes = caminho.split("/");
    const eCargas = partes[0] === "veiculo" && partes[1] === "cargas" && partes.length >= 3;
    const eFaturas = partes[0] === "cfg" && partes[1] === "faturasPagas" && partes.length >= 4;
    if (!eCargas && !eFaturas && !(RAIZES as readonly string[]).includes(partes[0])) {
      throw new Error(`Caminho que o teste não conhece: ${caminho}`);
    }
    escrever(arvore, partes, valor);
  }
  const lista = <T>(no: unknown): T[] =>
    Object.entries(no as Obj)
      .map(([id, v]) => ({ ...(v as Obj), id }) as T)
      .sort((a, b) => ((a as { id: string }).id < (b as { id: string }).id ? -1 : 1));
  return {
    receitas: lista<Receita>(arvore.receitas),
    despesas: lista<DespesaCorrente>(arvore.despesasCorrentes),
    transferencias: lista<Transferencia>(arvore.transferencias),
    fixas: lista<DespesaFixa>(arvore.despesasFixas).map((f) => ({
      ...f,
      pagoPorMes: f.pagoPorMes ?? {},
    })),
    cargas: lista<Abastecimento>((arvore.veiculo as Obj).cargas),
    ...(conta.parcelas ? { parcelas: lista<Parcela>(arvore.parcelas) } : {}),
    ...(conta.faturasPagas
      ? { faturasPagas: (arvore.cfg as { faturasPagas: FaturasPagasNovas }).faturasPagas }
      : {}),
  };
}

/** O pacote de um `update` como lista de escritas, pela ordem das chaves. */
export const escritasDoPacote = (pacote: Record<string, unknown>): Escrita[] =>
  Object.entries(pacote);

export function aplicarPacoteImportacao(
  conta: ContaImportacao,
  pacote: Record<string, unknown>,
): ContaImportacao {
  return aplicarEscritas(conta, escritasDoPacote(pacote));
}

/** A conta ordenada por id, para comparar listas sem depender da ordem. */
export function ordenada(conta: ContaImportacao): ContaImportacao {
  return aplicarEscritas(conta, []);
}
