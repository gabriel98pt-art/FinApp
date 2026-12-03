// Fatura de cartão de crédito (seção 4.1) — a lógica financeira mais delicada
// do app. Funções puras, tudo em centavos inteiros. Comportamento portado do
// app de referência; os 3 bugs conhecidos NÃO são reproduzidos:
//  1. pagamentos de fatura (origem 'fat') ficam fora do próprio cálculo E dos
//     totais de despesa (ver despesasNosTotais em calculos.ts);
//  2. nada fica invisível: parcelas autoDebit quitadas via fatura geram o seu
//     lançamento mensal normal (faturaService);
//  3. o devido é SEMPRE recalculado ao vivo — nunca congelamos um valor.
//     Se um lançamento novo entrar num ciclo já pago, a fatura volta a mostrar
//     restante > 0 (reabre de forma visível), em vez de manter valor velho.

import { cargasProprias } from "../tvde-e-veiculo/cargasProprias";
import type {
  Abastecimento,
  Cents,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  DespesaVeiculo,
  FaturaCalculada,
  IsoDate,
  PagamentoFatura,
  Parcela,
  Receita,
  Transferencia,
  YearMonth,
} from "../../types";
import { diaDoMes, mesDe, somarMeses } from "../lancamentos/calculos";
import { mesesDaParcela, valorDaParcela } from "./parcelas";
import { toCents } from "../dinheiro/money";

/** Primeira fatura (mês de vencimento) a usar o ciclo certo nos cartões que vencem DEPOIS de
 *  fechar. Fixo no código e igual para todos, sem campo novo nem migração: o banco cobra a 9/12 as
 *  compras de 3/11 a 2/12, mas a app mostrava as de 3/10 a 2/11, um mês atrasada. As faturas até
 *  nov/2026 (já pagas: `faturasPagas`, `faturaManual`, `fatMes`, `pagoPorMes="fatura"` e espelhos
 *  `parc`) ficam como estão. Consequência aceite: uma compra de out/nov 2026 (ciclo nov/2026)
 *  nesses cartões já não cai em fatura nenhuma. */
export const MES_CORTE_CICLO_CERTO: YearMonth = "2026-12";

/** Este cartão (fecho e vencimento no mesmo mês, vencimento depois do fecho) cobra, a partir do
 *  corte, o ciclo que fecha no próprio mês do vencimento? Sem fecho, ou vencimento antes ou igual
 *  ao fecho, a fatura vence no mês seguinte ao fecho e o ciclo é o anterior. */
function cicloNoMesDaFatura(mes: YearMonth, diaFechamento?: number, diaVencimento?: number) {
  return (
    !!diaFechamento &&
    !!diaVencimento &&
    diaVencimento > diaFechamento &&
    mes >= MES_CORTE_CICLO_CERTO
  );
}

/** Ciclo coberto pela fatura de um mês. Por regra, o mês civil ANTERIOR inteiro — o cartão fecha
 *  no fim do mês e cobra no seguinte (fatura de julho = gastos de junho). Exceção a partir de
 *  `MES_CORTE_CICLO_CERTO`: se o cartão tem fecho e vence DEPOIS dele no mesmo mês (fecha 2, vence
 *  9), a fatura do mês cobra o ciclo que fecha nesse mesmo mês. */
export function cicloDaFatura(
  mesFatura: YearMonth,
  diaFechamento?: number,
  diaVencimento?: number,
): YearMonth {
  return cicloNoMesDaFatura(mesFatura, diaFechamento, diaVencimento)
    ? mesFatura
    : somarMeses(mesFatura, -1);
}

/** O inverso de `cicloDaFatura`: a fatura (mês de vencimento) que cobra um ciclo. `null` quando
 *  nenhuma o cobra: o ciclo de nov/2026 dos cartões que vencem depois de fechar, que a mudança de
 *  regra deixou de fora (ver `MES_CORTE_CICLO_CERTO`). */
export function faturaDoCiclo(
  ciclo: YearMonth,
  diaFechamento?: number,
  diaVencimento?: number,
): YearMonth | null {
  if (cicloNoMesDaFatura(ciclo, diaFechamento, diaVencimento)) return ciclo;
  const seguinte = somarMeses(ciclo, 1);
  return cicloNoMesDaFatura(seguinte, diaFechamento, diaVencimento) ? null : seguinte;
}

/** A que ciclo (mês civil) uma DATA pertence, dado o dia de fechamento do
 *  cartão. Sem `diaFechamento`, o ciclo é o mês civil da própria data — o
 *  cartão fecha sempre no último dia do mês, comportamento de sempre.
 *
 *  Com `diaFechamento`, uma compra feita DEPOIS dele já pertence ao ciclo do
 *  mês seguinte (ex.: fechamento dia 5 — uma compra no dia 6 de junho entra
 *  no ciclo de julho, não no de junho). Até ao dia de fechamento (inclusive),
 *  fica no mês em que aconteceu. */
export function mesDoCiclo(data: IsoDate, diaFechamento?: number): YearMonth {
  const ym = mesDe(data);
  if (!diaFechamento) return ym;
  const fechamento = diaDoMes(ym, diaFechamento);
  return data > fechamento ? somarMeses(ym, 1) : ym;
}

/** Uma despesa fixa está ativa num mês se o mês cai dentro de [inicio, fim]. */
export function fixaAtivaNoMes(d: DespesaFixa, ym: YearMonth): boolean {
  if (d.inicio && ym < d.inicio) return false;
  if (d.fim && ym > d.fim) return false;
  return true;
}

/** Este mês da fixa já está resolvido? Mesma regra de `estaEfetivamentePaga`
 *  (utils/parcelas.ts), agora para a DespesaFixa:
 *
 *  marcada à mão conta sempre; e quando sai por CARTÃO em débito automático,
 *  conta também qualquer mês até ao de referência, sem toque nenhum — que é a
 *  promessa do débito automático. Sem isso, uma fixa que ninguém marca (porque
 *  não é preciso marcar) nunca aparecia como paga: sumia do extrato e dos
 *  totais do mês corrente, apesar de o cálculo da fatura já a cobrar.
 *
 *  Sem `mesReferencia` conta só o que está marcado — o comportamento de
 *  sempre, para quem chama sem se importar com o mês de hoje.
 *
 *  Com `hoje`, o MÊS corrente ganha precisão de DIA — mesma razão de
 *  `estaEfetivamentePaga` (utils/parcelas.ts): uma fixa que vence dia 27 não
 *  pode contar como paga no dia 8 só porque agosto já começou, senão o
 *  extrato de Transações mostra uma cobrança do dia 27 como já feita no dia 8,
 *  com data no futuro. Sem `hoje`, quem chama não se importa com o dia — o
 *  mês inteiro de uma vez, como sempre (ex. as notificações do sino, que
 *  tratam débito automático como nunca sendo pendência, dia nenhum importa). */
export function fixaEfetivamentePaga(
  f: DespesaFixa,
  mes: YearMonth,
  mesReferencia?: YearMonth,
  hoje?: IsoDate,
): boolean {
  // `pagoPorMes` pode vir indefinido: o RTDB apaga objetos vazios.
  if (f.pagoPorMes?.[mes]) return true;
  if (!mesReferencia || !f.contaCartao || !f.autoDebit || mes > mesReferencia) return false;
  // O mês tem de estar dentro do plano da fixa — quem chama nem sempre filtra
  // por isso antes (o extrato de Transações percorre todas), e sem esta linha
  // uma fixa passava a "paga" em meses anteriores ao seu início.
  if (!fixaAtivaNoMes(f, mes)) return false;
  if (mes < mesReferencia || !hoje) return true;
  // Sem diaVencimento não há como saber o dia certo — mais seguro esperar o
  // fim do mês do que supor logo o dia 1 (o padrão de diaDoMes sem dia).
  return diaDoMes(mes, f.diaVencimento ?? 31) <= hoje;
}

/** Todos os meses em que a fixa já saiu sozinha do cartão, do início até hoje
 *  — a versão "toda a vida da fixa" de `fixaEfetivamentePaga`, para os totais
 *  acumulados.
 *
 *  Devolve vazio quando não há `inicio`: sem ele não há como saber até onde
 *  recuar, e inventar um ponto de partida mexia num total que o usuário já vê.
 *  Essas continuam a contar só os meses marcados à mão. */
export function mesesPagosComoAutoDebit(f: DespesaFixa, mesReferencia: YearMonth): YearMonth[] {
  if (!f.autoDebit || !f.contaCartao || !f.inicio) return [];
  const ultimo = f.fim && f.fim < mesReferencia ? f.fim : mesReferencia;
  const meses: YearMonth[] = [];
  for (let m = f.inicio; m <= ultimo; m = somarMeses(m, 1)) meses.push(m);
  return meses;
}

export interface DadosFatura {
  despesasFixas: DespesaFixa[];
  despesasFixasVeiculo: DespesaFixa[];
  despesasCorrentes: DespesaCorrente[];
  parcelas: Parcela[];
  transferencias: Transferencia[];
  /** Carregamentos e despesas variáveis do veículo pagos no cartão. */
  cargas?: Abastecimento[];
  despesasVeiculo?: DespesaVeiculo[];
  /** Créditos lançados NO cartão — cashback, estorno de comissão, devolução de
   *  compra. Reduzem o devido: é dinheiro que o banco põe de volta no cartão,
   *  não receita nova numa conta à ordem. Opcional para não partir quem chama
   *  sem elas, mas quem mostra fatura ao usuário TEM de as passar, senão a
   *  fatura pede mais do que o banco cobra. */
  receitas?: Receita[];
}

/** Os stores brutos que `montarDadosFatura` precisa — mesmos nomes, mesmo
 *  formato de quem já lê tudo isso de `useXStore()`. */
export interface PartesDadosFatura {
  despesas: DespesaCorrente[];
  despesasFixas: DespesaFixa[];
  transferencias: Transferencia[];
  parcelas: Parcela[];
  veiculo: DadosVeiculo;
  receitas: Receita[];
}

/** Monta o `DadosFatura` a partir dos stores — achado da auditoria de
 *  Arquitetura: era feito à mão em 5 lugares (Cartões, Calendário, Importar,
 *  useNotificacoes, e o Copiloto via `dadosFaturaDoContexto`), e esquecer um
 *  campo aqui dá fatura errada sem erro de tipo (todos os campos além dos 3
 *  obrigatórios são opcionais, então TypeScript não acusa nada faltando).
 *  Uma função só, chamada em todo lugar, é a fonte única do mapeamento. */
export function montarDadosFatura(p: PartesDadosFatura): DadosFatura {
  return {
    despesasFixas: p.despesasFixas,
    despesasFixasVeiculo: p.veiculo.despesasFixas,
    despesasCorrentes: p.despesas,
    parcelas: p.parcelas,
    transferencias: p.transferencias,
    cargas: p.veiculo.cargas,
    despesasVeiculo: p.veiculo.despesas,
    receitas: p.receitas,
  };
}

/** Débito automático das parcelas vinculadas ao cartão num mês do ciclo.
 *  Mês pago por FORA da fatura (`true`: pagamento manual ou quitação
 *  antecipada) sai do cálculo — cobrá-lo de novo seria dupla contagem.
 *  Mês quitado PELA fatura (`"fatura"`) continua contando, senão o devido
 *  de uma fatura já paga mudaria depois do pagamento. */
function debitoAutomaticoParcelas(cartao: string, ciclo: YearMonth, parcelas: Parcela[]): Cents {
  return parcelas.reduce((s, p) => {
    if (p.cartao !== cartao || !p.autoDebit) return s;
    if (!mesesDaParcela(p).includes(ciclo)) return s;
    if (p.pagoPorMes[ciclo] === true) return s;
    return s + valorDaParcela(p, ciclo);
  }, 0);
}

/** Valor devido automático da fatura (seção 4.1): fixas + fixas do veículo +
 *  correntes do cartão no ciclo (EXCLUINDO origem 'fat' — o pagamento da
 *  própria fatura nunca conta —, 'recon', o ajuste de reconciliação
 *  bancária, que não é despesa real, e 'fixa') + parcelas em débito
 *  automático + transferências de saída contra o cartão + cargas e despesas
 *  do veículo pagas nesse cartão no ciclo, MENOS os créditos lançados no
 *  cartão nesse ciclo (cashback, estornos — ver `receitas` em DadosFatura;
 *  também exclui 'recon' pelo mesmo motivo).
 *
 *  Exclusão de 'fixa' (bug corrigido): uma despesa fixa (geral ou do
 *  veículo) vinculada ao cartão mas SEM autoDebit entra sempre por `fixas`/
 *  `fixasVeiculo` acima, pague-se à mão ou não — é o que faz o valor dela
 *  contar mesmo sem marcação. Marcar essa fixa como paga
 *  (`alternarPagoDespesaFixa`/`alternarPagoFixaVeiculo`) grava um
 *  lançamento-espelho com a MESMA conta/cartão, só para o extrato saber a
 *  data real do pagamento — sem esta exclusão, `correntes`/`veiculo` abaixo
 *  somavam esse espelho outra vez, e a fatura exibida em Cartões (e o
 *  vencimento do Calendário/sino) ficava em dobro do valor real sempre que
 *  havia uma fixa dessas paga à mão no ciclo. Mesma classe de bug já
 *  corrigida para o Copiloto em `totalCartaoMes` (utils/copiloto.ts);
 *  faltava aqui, na função que a tela de Cartões usa de verdade. */
export function calcularFaturaAutomatica(
  cartao: string,
  mesFatura: YearMonth,
  dados: DadosFatura,
  /** Dia de fechamento do cartão — ver `mesDoCiclo`. Sem ele, o ciclo é o mês
   *  civil inteiro (comportamento de sempre). Fixas e parcelas ficam de fora:
   *  já são bucketed por YearMonth, independente da data exata. */
  diaFechamento?: number,
  /** Dia de vencimento do cartão — com o fecho, decide o ciclo (ver `cicloDaFatura`). */
  diaVencimento?: number,
): Cents {
  const ciclo = cicloDaFatura(mesFatura, diaFechamento, diaVencimento);
  const fixas = dados.despesasFixas
    .filter((d) => d.contaCartao === cartao && fixaAtivaNoMes(d, ciclo))
    .reduce((s, d) => s + d.valor, 0);
  const fixasVeiculo = dados.despesasFixasVeiculo
    .filter((d) => d.contaCartao === cartao && fixaAtivaNoMes(d, ciclo))
    .reduce((s, d) => s + d.valor, 0);
  const correntes = dados.despesasCorrentes
    .filter(
      (d) =>
        d.contaCartao === cartao &&
        mesDoCiclo(d.data, diaFechamento) === ciclo &&
        d.origem !== "fat" &&
        d.origem !== "recon" &&
        d.origem !== "fixa",
    )
    .reduce((s, d) => s + d.valor, 0);
  const parcelas = debitoAutomaticoParcelas(cartao, ciclo, dados.parcelas);
  const transferencias = dados.transferencias
    .filter((t) => t.de === cartao && mesDoCiclo(t.data, diaFechamento) === ciclo)
    .reduce((s, t) => s + t.valor, 0);
  const cargas = cargasProprias(dados.cargas ?? [])
    .filter((c) => c.contaCartao === cartao && mesDoCiclo(c.data, diaFechamento) === ciclo)
    .reduce((s, c) => s + c.custo, 0);
  const veiculo = (dados.despesasVeiculo ?? [])
    .filter(
      (d) =>
        d.contaCartao === cartao &&
        mesDoCiclo(d.data, diaFechamento) === ciclo &&
        d.origem !== "fixa",
    )
    .reduce((s, d) => s + d.valor, 0);
  // Créditos do ciclo, SUBTRAÍDOS. Um cashback ou o estorno de uma comissão
  // aparecem no extrato do cartão como crédito e a fatura do banco já vem
  // abatida deles; sem esta linha o app pedia mais do que o banco cobra, e a
  // diferença era invisível porque o saldo de um cartão de crédito não é
  // mostrado em lado nenhum — só a fatura.
  //
  // O sinal fica assim mesmo que passe o devido a negativo: o cartão pode
  // mesmo ficar a crédito (mês só de estornos), e cortar em zero aqui
  // esconderia dinheiro que é do usuário. Quem mostra o valor a pagar usa
  // `restante`, que já tem o Math.max(0, …).
  const creditos = (dados.receitas ?? [])
    .filter(
      (r) =>
        r.conta === cartao && mesDoCiclo(r.data, diaFechamento) === ciclo && r.origem !== "recon",
    )
    .reduce((s, r) => s + r.valor, 0);
  return fixas + fixasVeiculo + correntes + parcelas + transferencias + cargas + veiculo - creditos;
}

/** Formato legado do app antigo: pagamento único {paid, val, date, from, dcId}
 *  ou lista {payments: [...]}, com valores em euros float. */
interface EntradaPagamentosLegada {
  pagamentos?: PagamentoFatura[];
  payments?: { val: number; date: string; from?: string; dcId?: string | number }[];
  paid?: boolean;
  val?: number;
  date?: string;
  from?: string;
  dcId?: string | number;
}

/** Lê a lista de pagamentos de uma entrada de faturasPagas, aceitando o
 *  formato novo e os dois formatos legados (lista e pagamento único). */
export function pagamentosDaFatura(
  entrada: EntradaPagamentosLegada | undefined,
): PagamentoFatura[] {
  if (!entrada) return [];
  if (Array.isArray(entrada.pagamentos)) return entrada.pagamentos;
  if (Array.isArray(entrada.payments)) {
    return entrada.payments.map((p, i) => ({
      id: String(p.dcId ?? `legado-${i}`),
      data: p.date ?? "",
      valor: toCents(p.val ?? 0),
      de: p.from,
    }));
  }
  if (entrada.paid) {
    return [
      {
        id: String(entrada.dcId ?? "legado-0"),
        data: entrada.date ?? "",
        valor: toCents(entrada.val ?? 0),
        de: entrada.from,
      },
    ];
  }
  return [];
}

export interface ConfigFatura {
  /** Override manual por cartão/mês — prevalece sobre o automático. */
  faturaManual?: Record<string, Record<YearMonth, Cents>>;
  faturasPagas?: Record<string, Record<YearMonth, EntradaPagamentosLegada>>;
  /** Dia de fechamento por cartão — ver `mesDoCiclo`. */
  diaFechamentoFatura?: Record<string, number>;
  /** Dia de vencimento por cartão — com o fecho, decide o ciclo (`cicloDaFatura`). */
  diaVencimentoFatura?: Record<string, number>;
}

/** Visão completa da fatura de um cartão num mês — sempre derivada, nunca
 *  persistida (bug 3: nada de valor congelado ambíguo). */
export function calcularFatura(
  cartao: string,
  mesFatura: YearMonth,
  dados: DadosFatura,
  cfg: ConfigFatura,
): FaturaCalculada {
  const devidoAutomatico = calcularFaturaAutomatica(
    cartao,
    mesFatura,
    dados,
    cfg.diaFechamentoFatura?.[cartao],
    cfg.diaVencimentoFatura?.[cartao],
  );
  const overrideManual = cfg.faturaManual?.[cartao]?.[mesFatura] ?? null;
  const devido = overrideManual ?? devidoAutomatico;
  const pagamentos = pagamentosDaFatura(cfg.faturasPagas?.[cartao]?.[mesFatura]);
  const pago = pagamentos.reduce((s, p) => s + p.valor, 0);
  return {
    cartao,
    mes: mesFatura,
    devidoAutomatico,
    overrideManual,
    devido,
    pago,
    restante: Math.max(0, devido - pago),
  };
}
