// O Copiloto LOCAL sem React nem rede, para a app nativa: monta o contexto como o `CopilotoCard`
// da web (que continua com a sua cópia, ver `PENDENCIAS.md`) e responde na mesma cascata:
// `responderPergunta`, depois o plano (com a sua ação) e por fim os cenários. Se nada responder,
// devolve `RESPOSTA_PADRAO`: a IA é outra camada e não entra aqui.

import type {
  ConfigConta,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  EventoCalendario,
  Fundo,
  IsoDate,
  Parcela,
  Receita,
  Transferencia,
  YearMonth,
} from "../../types";
import { despesasNosTotais, mesDe, receitasNosTotais } from "../lancamentos/calculos";
import { RESPOSTA_PADRAO, responderPergunta, type ContextoCopiloto } from "./copiloto";
import { acaoDoPlano, responderCenarios, responderPlano, type AcaoPlano } from "./copilotoPlano";

/** As sugestões do Copiloto, pela ordem da web (`CopilotoCard`, que mantém a sua cópia). */
export const SUGESTOES_COPILOTO = [
  "resumo do mês",
  "o que está pesando?",
  "estou dentro do orçamento?",
  "qual meu saldo?",
  "o que eu devo fazer?",
] as const;

/** O que as stores têm, tal como está (os filtros dos totais aplicam-se aqui). */
export interface DadosCopiloto {
  receitas: Receita[];
  despesas: DespesaCorrente[];
  parcelas: Parcela[];
  veiculo: DadosVeiculo;
  despesasFixas: DespesaFixa[];
  transferencias: Transferencia[];
  eventos: EventoCalendario[];
  fundos: Fundo[];
  cfg: ConfigConta;
}

export function contextoDoCopiloto(
  dados: DadosCopiloto,
  mesVisivel: YearMonth,
  hoje: IsoDate,
  variante: number,
): ContextoCopiloto {
  return {
    variante,
    receitas: receitasNosTotais(dados.receitas),
    despesas: despesasNosTotais(dados.despesas),
    despesasDeCaixa: dados.despesas,
    parcelas: dados.parcelas,
    veiculo: dados.veiculo,
    despesasFixas: dados.despesasFixas,
    transferencias: dados.transferencias,
    eventos: dados.eventos,
    fundos: dados.fundos,
    cfg: dados.cfg,
    mesReal: mesDe(hoje),
    mesVisivel,
    diaDeHoje: parseInt(hoje.slice(8, 10), 10),
  };
}

export interface RespostaLocal {
  /** Texto com `<b>` (ver `partirNegrito`). */
  resposta: string;
  /** Só quando a resposta veio do plano e o passo mais urgente tem uma ação executável. */
  acao: AcaoPlano | null;
}

export function responderLocal(pergunta: string, ctx: ContextoCopiloto): RespostaLocal {
  const local = responderPergunta(pergunta, ctx);
  if (local !== RESPOSTA_PADRAO) return { resposta: local, acao: null };
  const doPlano = responderPlano(pergunta, ctx);
  if (doPlano !== null) return { resposta: doPlano, acao: acaoDoPlano(pergunta, ctx) };
  const doCenarios = responderCenarios(pergunta, ctx);
  if (doCenarios !== null) return { resposta: doCenarios, acao: null };
  return { resposta: RESPOSTA_PADRAO, acao: null };
}
