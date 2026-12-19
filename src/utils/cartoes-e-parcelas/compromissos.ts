// O que ainda falta pagar, mês a mês: «A pagar este mês» do Início e o Calendário. A web
// (`components/APagarEsteMes.tsx`, `pages/Calendario.tsx`) monta estas listas à mão no meio do
// componente; a app nativa não pode importar componentes, por isso a composição vive aqui, com
// teste e sem nada de interface. As regras são as dos componentes (comentários lá).

import type { Cents, ConfigConta, EventoCalendario, IsoDate, YearMonth } from "../../types";
import {
  totalEventos,
  eventosComValor,
  eventosDoMes,
  proximosEventos,
} from "../datas-e-semanas/calendario";
import { diaDoMes, MESES_CURTOS_PT, somarDias, somarMeses } from "../lancamentos/calculos";
import { previstoDoMes, type DadosDeCaixa } from "../lancamentos/resumoMensal";
import { calcularFatura, contarFaturas, type DadosFatura } from "./fatura";
import { nomeAtualDoMetodo } from "./instituicoes";
import {
  foraDaFatura,
  naJanela,
  porDia,
  totalAVencer,
  vencimentosDeFaturas,
  vencimentosDeFixas,
  vencimentosDeParcelas,
  type TipoVencimento,
  type Vencimento,
} from "./vencimentos";

/** Os vencimentos de um mês: fixas (gerais e do veículo), parcelas e faturas dos cartões de
 *  crédito. O que já vai dentro de uma fatura não se lista também à parte (contava a dobrar).
 *  `mesReal` e `hoje` descontam o que já foi pago. */
export function vencimentosDoMes(
  ym: YearMonth,
  dados: DadosFatura,
  cfg: ConfigConta,
  mesReal: YearMonth,
  hoje: IsoDate,
): Vencimento[] {
  const restantePorCartao = cfg.contasCartoes
    .filter((c) => cfg.tipoCartao[c] === "credit")
    .map((c) => ({
      cartao: c,
      nome: nomeAtualDoMetodo(cfg, c),
      restante: calcularFatura(c, ym, dados, cfg).restante,
    }));
  const proprios = foraDaFatura(
    [...dados.despesasFixas, ...dados.despesasFixasVeiculo],
    dados.parcelas,
    cfg.tipoCartao,
  );
  return [
    ...vencimentosDeFixas(proprios.fixas, ym, mesReal, hoje),
    ...vencimentosDeParcelas(proprios.parcelas, ym, cfg.diaVencimentoFatura, mesReal, hoje),
    ...vencimentosDeFaturas(restantePorCartao, ym, cfg.diaVencimentoFatura),
  ];
}

/** «A pagar» do Extrato: o que vence no mês e falta pagar. O que se cobra no cartão de crédito não
 *  conta pelo mês da compra, da fixa ou da parcela: conta pela fatura, no mês em que ela vence
 *  (a que fecha a 31/12 e vence a 21/01 é de janeiro). O resto é `previstoDoMes`. */
export function aPagarDoMes(
  caixa: DadosDeCaixa,
  dados: DadosFatura,
  cfg: ConfigConta,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje: IsoDate,
): Cents {
  return previstoDoMes(
    {
      ...caixa,
      cartoes: { cfg, transferencias: dados.transferencias, receitas: dados.receitas ?? [] },
    },
    ym,
    mesReal,
    hoje,
  );
}

/** Faturas de meses ANTERIORES ao atual que ficaram com saldo: continuam no mês em que venciam até
 *  serem pagas ou passarem para um novo vencimento. */
export function faturasVencidas(
  dados: DadosFatura,
  cfg: ConfigConta,
  mesReal: YearMonth,
): (Vencimento & { cartao: string; mes: YearMonth })[] {
  return cfg.contasCartoes
    .filter((c) => cfg.tipoCartao[c] === "credit")
    .flatMap((cartao) =>
      [...contarFaturas(cartao, dados, cfg, somarMeses(mesReal, -1)).values()]
        .filter((f) => f.mes < mesReal && f.aberto > 0)
        .map((f) => ({
          tipo: "fatura" as const,
          cartao,
          mes: f.mes,
          dia: diaDoMes(f.mes, cfg.diaVencimentoFatura?.[cartao] ?? 1),
          titulo: `Fatura ${nomeAtualDoMetodo(cfg, cartao)}`,
          detalhe: "vencimento do cartão",
          valor: f.aberto,
          atrasado: true,
        })),
    );
}

/** Fixas e parcelas de meses anteriores cujo débito automático a pessoa disse que não saiu, e que
 *  continuam por pagar. */
function debitosFalhados(
  dados: DadosFatura,
  cfg: ConfigConta,
  mesReal: YearMonth,
  hoje: IsoDate,
): Vencimento[] {
  // O que se cobra no cartão de crédito já está na fatura.
  const proprios = foraDaFatura(
    [...dados.despesasFixas, ...dados.despesasFixasVeiculo],
    dados.parcelas,
    cfg.tipoCartao,
  );
  const meses = (x: { debitoFalhado?: Record<YearMonth, boolean> }) =>
    Object.keys(x.debitoFalhado ?? {}).filter((m) => m < mesReal && x.debitoFalhado![m]);
  return [
    ...proprios.fixas.flatMap((f) =>
      meses(f).flatMap((m) => vencimentosDeFixas([f], m, mesReal, hoje)),
    ),
    ...proprios.parcelas.flatMap((p) =>
      meses(p).flatMap((m) => vencimentosDeParcelas([p], m, undefined, mesReal, hoje)),
    ),
  ];
}

/** Quantos dias à frente entram vencimentos do mês seguinte. */
const DIAS_PROXIMOS = 31;

/** «Próximos vencimentos» (Início): primeiro o que está em atraso, depois o resto do mês de hoje
 *  e o que vence nos próximos dias do mês seguinte, por ordem de data. */
export function aPagarEsteMes(
  dados: DadosFatura,
  cfg: ConfigConta,
  mesReal: YearMonth,
  hoje: IsoDate,
): { vencimentos: Vencimento[]; total: Cents } {
  const limite = somarDias(hoje, DIAS_PROXIMOS);
  const vencimentos = [
    ...faturasVencidas(dados, cfg, mesReal),
    ...debitosFalhados(dados, cfg, mesReal, hoje),
    ...vencimentosDoMes(mesReal, dados, cfg, mesReal, hoje),
    ...vencimentosDoMes(somarMeses(mesReal, 1), dados, cfg, mesReal, hoje).filter(
      (v) => v.dia <= limite,
    ),
  ]
    .map((v) => (v.dia < hoje ? { ...v, atrasado: true } : v))
    .sort((a, b) => (a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0));
  return { vencimentos, total: totalAVencer(vencimentos) };
}

/** Uma linha de «Próximos 7 dias»: um vencimento ou um evento manual. */
export interface ItemProximos {
  chave: string;
  data: IsoDate;
  titulo: string;
  detalhe?: string;
  valor?: Cents;
  tipo?: TipoVencimento;
}

export interface ResumoCalendario {
  vencimentos: Vencimento[];
  /** Vencimentos por dia, também os dos meses vizinhos que a grelha mostra. */
  vencimentosPorDia: Map<IsoDate, Vencimento[]>;
  diasComEvento: Set<string>;
  aPagarNoMes: Cents;
  qtdNoMes: number;
  /** Último dia da janela de 7 dias que parte de hoje. */
  limite7: IsoDate;
  aPagar7: Cents;
  qtd7: number;
  itens7: ItemProximos[];
}

/** Tudo o que o Calendário calcula para o mês `mes`. A janela de 7 dias parte de HOJE e pode
 *  atravessar a virada do mês, por isso junta os vencimentos do mês real e do seguinte. */
export function resumoDoCalendario(p: {
  mes: YearMonth;
  eventos: EventoCalendario[];
  dados: DadosFatura;
  cfg: ConfigConta;
  mesReal: YearMonth;
  hoje: IsoDate;
}): ResumoCalendario {
  const { mes, eventos, dados, cfg, mesReal, hoje } = p;
  const doMes = (ym: YearMonth) => vencimentosDoMes(ym, dados, cfg, mesReal, hoje);

  const vencimentos = doMes(mes);
  const vencimentosPorDia = porDia([
    ...doMes(somarMeses(mes, -1)),
    ...vencimentos,
    ...doMes(somarMeses(mes, 1)),
  ]);

  // Os dois números somam DINHEIRO a vencer; os eventos manuais só entram se tiverem valor.
  const eventosComValorNoMes = eventosComValor(eventosDoMes(eventos, mes));
  const aPagarNoMes = totalAVencer(vencimentos) + totalEventos(eventosComValorNoMes);
  const qtdNoMes = vencimentos.length + eventosComValorNoMes.length;

  const proximoMesReal = somarMeses(mesReal, 1);
  const limite7 = somarDias(hoje, 7);
  const vencimentos7 = naJanela(
    [
      ...(mes === mesReal ? vencimentos : doMes(mesReal)),
      ...(mes === proximoMesReal ? vencimentos : doMes(proximoMesReal)),
    ],
    hoje,
    limite7,
  );
  const proximos7 = proximosEventos(eventos, hoje, 7);
  const eventosComValor7 = eventosComValor(proximos7);

  const itens7: ItemProximos[] = [
    ...vencimentos7.map((v, i) => ({
      chave: `v-${v.tipo}-${v.dia}-${i}`,
      data: v.dia,
      titulo: v.titulo,
      detalhe: v.detalhe,
      valor: v.valor,
      tipo: v.tipo,
    })),
    ...proximos7.map((e) => ({
      chave: `e-${e.id}`,
      data: e.data,
      titulo: e.titulo,
      detalhe: e.descricao,
      valor: e.valor,
    })),
  ].sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0));

  return {
    vencimentos,
    vencimentosPorDia,
    diasComEvento: new Set(eventos.map((e) => e.data)),
    aPagarNoMes,
    qtdNoMes,
    limite7,
    aPagar7: totalAVencer(vencimentos7) + totalEventos(eventosComValor7),
    qtd7: vencimentos7.length + eventosComValor7.length,
    itens7,
  };
}

/** «hoje», «amanhã» ou «30 out» — o dia de um vencimento nas listas do Início. `perto` marca os
 *  dois primeiros (a web pinta-os de amarelo). Datas ISO comparam-se como texto. */
export function rotuloDoVencimento(dia: IsoDate, hoje: IsoDate): { texto: string; perto: boolean } {
  if (dia === hoje) return { texto: "hoje", perto: true };
  if (dia === somarDias(hoje, 1)) return { texto: "amanhã", perto: true };
  return {
    texto: `${Number(dia.slice(8, 10))} ${MESES_CURTOS_PT[Number(dia.slice(5, 7)) - 1]}`,
    perto: false,
  };
}
