// Das linhas lidas de um extrato às linhas analisadas (categoria sugerida, decisão e duplicata),
// exatamente como o `analisar` de `pages/importar/useImportacao.ts`, em função pura para a app
// nativa. A web NÃO a usa: continua com a sua cópia dentro do hook (passar a usá-la é um passo à
// parte; ver `PENDENCIAS.md`). `src/testes/casosImportacao.ts` prova que as duas dão o mesmo.

import { construirExistentes, type ContextoFaturas } from "../../services/importacaoService";
import type {
  Abastecimento,
  ConfigConta,
  DespesaCorrente,
  DespesaFixa,
  DespesaVeiculo,
  LinhaAnalisada,
  LinhaExtrato,
  Parcela,
  Receita,
  Transferencia,
} from "../../types";
import { LIMITES_IMPORTACAO } from "./ficheiroImportacao";
import { analisarLinha } from "./importacao";

/** O que a análise lê da conta: a configuração e os lançamentos já registados (a memória das
 *  categorias e a comparação de duplicatas). Só leitura. */
export interface ContaParaAnalise {
  cfg: Pick<ConfigConta, "categoriasDespesa" | "locaisCarregamento"> &
    Partial<Pick<ConfigConta, "contasCartoes" | "tipoCartao">>;
  receitas: Receita[];
  despesas: DespesaCorrente[];
  parcelas: Parcela[];
  cargas: Abastecimento[];
  despesasVeiculo: DespesaVeiculo[];
  transferencias: Transferencia[];
  despesasFixas: DespesaFixa[];
  /** O estado das faturas: sem ele não se sugere o cartão de um pagamento de fatura. */
  faturas?: ContextoFaturas;
}

export const MSG_NENHUMA_LINHA = "Nenhuma linha reconhecida — confira o formato do extrato.";
export const MSG_LINHAS_DEMAIS = `O extrato tem linhas demais (máximo ${LIMITES_IMPORTACAO.linhas}).`;

export type ResultadoAnalise = { ok: true; linhas: LinhaAnalisada[] } | { ok: false; erro: string };

/** Analisa as linhas lidas. Sem nenhuma linha, ou acima de 2000, devolve a frase do porquê (nada
 *  a analisar). O id de cada linha é a posição no extrato. */
export function analisarExtrato(brutas: LinhaExtrato[], conta: ContaParaAnalise): ResultadoAnalise {
  if (brutas.length === 0) return { ok: false, erro: MSG_NENHUMA_LINHA };
  if (brutas.length > LIMITES_IMPORTACAO.linhas) return { ok: false, erro: MSG_LINHAS_DEMAIS };
  const existentes = construirExistentes(
    conta.receitas,
    conta.despesas,
    conta.cargas,
    conta.despesasVeiculo,
    conta.transferencias,
    conta.despesasFixas,
  );
  const cartoesCredito = (conta.cfg.contasCartoes ?? []).filter(
    (c) => conta.cfg.tipoCartao?.[c] === "credit",
  );
  const linhas = brutas.map((tx, i) =>
    analisarLinha(tx, i, {
      parcelas: conta.parcelas,
      categoriasConfiguradas: conta.cfg.categoriasDespesa,
      // A memória do app é o próprio histórico: o que já foi categorizado vale mais do que a regra.
      despesasHistorico: conta.despesas,
      receitasHistorico: conta.receitas,
      transferenciasHistorico: conta.transferencias,
      existentes,
      locaisCarregamento: conta.cfg.locaisCarregamento,
      cargasHistorico: conta.cargas,
      fixas: conta.despesasFixas,
      cartoesCredito,
      faturas: conta.faturas,
    }),
  );
  return { ok: true, linhas };
}
