// Orçamento vs. realizado por categoria (seção 4.8) — função pura.

import type { Cents, DespesaCorrente, IsoDate, Parcela, YearMonth } from "../../types";
import { despesasNosTotais, doMes } from "../lancamentos/calculos";
import {
  chaveDivisao,
  chavesDivididas,
  estaEfetivamentePaga,
  mesesDaParcela,
  valorDaParcela,
} from "../cartoes-e-parcelas/parcelas";
import {
  aPagarLinhas,
  categoriaDaSaida,
  previstoPorCategoria,
  saidasDoMes,
  type DadosDeCaixa,
  type TipoSaida,
} from "../lancamentos/resumoMensal";
import { filtrarTransacoes, transacoesDoMes, type Transacao } from "../lancamentos/transacoes";

export interface StatusOrcamento {
  categoria: string;
  gasto: Cents;
  teto: Cents;
  /** Pode passar de 100 quando estoura. */
  pct: number;
  estourado: boolean;
  /** Só com `caixa`: o `gasto` repartido no que já saiu e no que falta pagar. */
  pago?: Cents;
  aPagar?: Cents;
}

/** O resto do que é preciso para o «previsto» (pago + a pagar, o cartão pela fatura). */
export type CaixaDoOrcamento = Pick<DadosDeCaixa, "despesasFixas" | "veiculo" | "cartoes">;

/** % do teto a partir do qual uma categoria conta como "perto do limite" —
 *  ainda não estourou, mas já merece aviso. Fonte única: Registro Rápido,
 *  o card "Maior categoria" de Despesas e o resumo do Início usam o mesmo
 *  número, pra não haver um "perto" diferente em cada tela. */
export const LIMIAR_PERTO_ORCAMENTO = 80;

/** Gasto real vs. teto configurado, só para categorias com teto > 0
 *  (cfg.orcamentos). Ordenado por % gasto decrescente — o mais estourado
 *  primeiro. As parcelas entram pelo plano (não pelo lançamento espelho), na
 *  categoria própria e com a mesma regra mês corrente/mês fechado do resto do
 *  app. */
export function statusOrcamentoMes(
  despesasCorrentes: DespesaCorrente[],
  parcelas: Parcela[],
  orcamentos: Record<string, Cents>,
  ym: YearMonth,
  mesReal: YearMonth,
  /** Dia de hoje — dá precisão de DIA ao mês corrente, igual ao que
   *  `despesaRealizadaMes` e `transacoesDoMes` já faziam. Sem ele, uma parcela
   *  em débito automático que vence dia 20 já contava para o teto no dia 5, e
   *  a categoria aparecia estourada por dinheiro que ainda não tinha saído —
   *  enquanto o extrato de Transações, esse, só a mostrava depois do dia 20.
   *  Era essa a diferença entre os dois ecrãs.
   *
   *  Opcional para não partir quem chama sem ele: sem `hoje`, mês inteiro de
   *  uma vez, como sempre foi. */
  hoje?: IsoDate,
  /** Com ele, o limite mede o previsto do mês (`previstoPorCategoria`): é o que a app usa. */
  caixa?: CaixaDoOrcamento,
): StatusOrcamento[] {
  if (caixa) {
    const previsto = previstoPorCategoria(
      { ...caixa, despesasCorrentes, parcelas },
      ym,
      mesReal,
      hoje,
    );
    return montarStatus(orcamentos, (categoria) => {
      const x = previsto.get(categoria) ?? { pago: 0, aPagar: 0 };
      return { gasto: x.pago + x.aPagar, ...x };
    });
  }
  const doMesReal = despesasNosTotais(doMes(despesasCorrentes, ym));
  const gastoPorCategoria = new Map<string, Cents>();
  for (const d of doMesReal) {
    gastoPorCategoria.set(d.categoria, (gastoPorCategoria.get(d.categoria) ?? 0) + d.valor);
  }
  const div = chavesDivididas(parcelas);
  for (const p of parcelas.filter((p) => mesesDaParcela(p).includes(ym))) {
    if (div.has(chaveDivisao(p.id, ym))) continue;
    // `ym >= mesReal`, não só `===`: um mês FUTURO (navegado pelo seletor do
    // header) também não pode ter nada "efetivamente pago" ainda, e precisa
    // da mesma exceção do mês corrente. Com só `===`, um mês futuro contava a
    // parcela cheia aqui mas `gastosDaCategoriaMes`/`transacoesDoMes` (que
    // decidem por `ym < mesReferencia`, não por `===`) continuavam a
    // excluí-la — o card dizia "Lazer: 100€/50€, Estourou" e a folha de
    // edição, ao abrir pra mostrar de onde vinha esse gasto, aparecia vazia.
    if (ym >= mesReal && !estaEfetivamentePaga(p, ym, mesReal, hoje)) continue;
    const cat = p.categoria ?? "Parcelas";
    gastoPorCategoria.set(cat, (gastoPorCategoria.get(cat) ?? 0) + valorDaParcela(p, ym));
  }

  return montarStatus(orcamentos, (categoria) => ({
    gasto: gastoPorCategoria.get(categoria) ?? 0,
  }));
}

function montarStatus(
  orcamentos: Record<string, Cents>,
  gastoDe: (categoria: string) => Pick<StatusOrcamento, "gasto" | "pago" | "aPagar">,
): StatusOrcamento[] {
  return Object.entries(orcamentos)
    .filter(([, teto]) => teto > 0)
    .map(([categoria, teto]) => {
      const valores = gastoDe(categoria);
      return {
        categoria,
        ...valores,
        teto,
        pct: Math.round((valores.gasto / teto) * 100),
        estourado: valores.gasto > teto,
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

const ORIGEM_DA_SAIDA: Record<TipoSaida, Transacao["origem"]> = {
  corrente: "despesa",
  fixa: "fixa",
  parcela: "parcela",
  carga: "carga",
  veiculo: "despesaVeiculo",
  fixaVeiculo: "fixa",
  fatura: "despesa",
};

/** Os lançamentos por trás do `gasto` de UMA categoria — o que a folha de
 *  edição do teto mostra por baixo do número.
 *
 *  Vive ao lado de `statusOrcamentoMes` de propósito: a lista tem de somar
 *  exatamente o `gasto` que ela calcula, senão contradiz o número que está logo
 *  por cima. Manter as duas no mesmo ficheiro é o que torna essa amarra óbvia
 *  para quem mexer numa delas — e há teste a exigi-la.
 *
 *  Daí alimentar o `transacoesDoMes` só com os domínios que o orçamento mede:
 *  despesas correntes que contam nos totais (fora pagamento de fatura, ajuste
 *  de reconciliação e espelho de parcela) e as parcelas pelo plano. Fixas e
 *  veículo ficam de fora porque o orçamento por categoria também os deixa de
 *  fora; incluí-los mostrava linhas que o teto não conta.
 *
 *  E o "já saiu?" — o dia de vencimento de uma parcela em débito automático —
 *  continua a ser o do `transacoesDoMes`, não um segundo cálculo escrito aqui.
 *  Foi um segundo desses que pôs o orçamento e o extrato a discordarem sobre a
 *  mesma parcela (ver `coerenciaMesCorrente.test.ts`). */
export function gastosDaCategoriaMes(
  despesasCorrentes: DespesaCorrente[],
  parcelas: Parcela[],
  categoria: string,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
  caixa?: CaixaDoOrcamento,
): Transacao[] {
  if (caixa) {
    const d = { ...caixa, despesasCorrentes, parcelas };
    const linhas = [
      ...saidasDoMes(d, ym, mesReal, hoje).map((x) => ({ ...x, estado: "Pago" })),
      ...aPagarLinhas(d, ym, mesReal, hoje).map((x) => ({ ...x, estado: "A pagar" })),
    ];
    return linhas
      .filter((x) => categoriaDaSaida(x) === categoria)
      .map((x, i): Transacao => ({
        chave: `${x.tipo}-${x.refId}-${ym}-${i}`,
        refId: x.refId,
        ordemId: x.refId,
        origem: ORIGEM_DA_SAIDA[x.tipo],
        data: x.data,
        titulo: x.titulo,
        categoria,
        nota: x.estado,
        valor: x.valor,
        entrada: false,
        ...(x.tipo === "fatura" ? { pagamentoFatura: true } : {}),
      }))
      .sort((a, b) => (a.data < b.data ? 1 : a.data > b.data ? -1 : 0));
  }
  const itens = transacoesDoMes(
    {
      receitas: [],
      despesasCorrentes: despesasNosTotais(despesasCorrentes),
      despesasFixas: [],
      parcelas,
      transferencias: [],
      veiculo: { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] },
    },
    ym,
    mesReal,
    hoje,
  );
  // Mais recente primeiro, como o extrato.
  return filtrarTransacoes(itens, categoria, "").sort((a, b) =>
    a.data < b.data ? 1 : a.data > b.data ? -1 : 0,
  );
}
