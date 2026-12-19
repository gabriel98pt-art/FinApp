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
import { chaveDivisao, chavesDivididas, mesesDaParcela, valorDaParcela } from "./parcelas";
import { toCents } from "../dinheiro/money";

/** Primeira fatura (mês de vencimento) a usar o ciclo certo nos cartões que vencem DEPOIS de
 *  fechar. Fixo no código e igual para todos, sem campo novo nem migração: o banco cobra a 9/12 as
 *  compras de 3/11 a 2/12, mas a app mostrava as de 3/10 a 2/11, um mês atrasada. As faturas até
 *  nov/2026 (já pagas: `faturasPagas`, `faturaManual`, `fatMes`, `pagoPorMes="fatura"` e espelhos
 *  `parc`) ficam como estão. O ciclo de nov/2026 desses cartões, que a mudança deixava sem fatura,
 *  entra na de nov/2026 (ver `ciclosDaFatura`). */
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

/** Todos os ciclos que a fatura cobra: um, menos na última fatura antes do corte dos cartões que
 *  vencem depois de fechar. A de nov/2026 (fecha 2, vence 9) leva o ciclo de out/2026, pela regra
 *  antiga, e o de nov/2026, que o banco cobra a 9/11 e que de outro modo ficava fora de «Pago» e de
 *  «A pagar» (adendo 3 da v1.2.0: nenhum movimento do cartão se perde). */
export function ciclosDaFatura(
  mesFatura: YearMonth,
  diaFechamento?: number,
  diaVencimento?: number,
): YearMonth[] {
  const ciclo = cicloDaFatura(mesFatura, diaFechamento, diaVencimento);
  const antesDoCorte = mesFatura === somarMeses(MES_CORTE_CICLO_CERTO, -1);
  return antesDoCorte && cicloNoMesDaFatura(MES_CORTE_CICLO_CERTO, diaFechamento, diaVencimento)
    ? [ciclo, mesFatura]
    : [ciclo];
}

/** O inverso de `ciclosDaFatura`: a fatura (mês de vencimento) que cobra um ciclo. */
export function faturaDoCiclo(
  ciclo: YearMonth,
  diaFechamento?: number,
  diaVencimento?: number,
): YearMonth {
  if (cicloNoMesDaFatura(ciclo, diaFechamento, diaVencimento)) return ciclo;
  const seguinte = somarMeses(ciclo, 1);
  // Se a fatura seguinte já cobra o seu próprio mês, este ciclo ficou na do próprio mês.
  return cicloNoMesDaFatura(seguinte, diaFechamento, diaVencimento) ? ciclo : seguinte;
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
  // O débito automático falhou («Não foi debitado»): só conta se for marcada à mão.
  if (f.debitoFalhado?.[mes]) return false;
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

/** Uma linha da fatura: uma compra, conta fixa, parcela ou crédito (valor negativo).
 *  `categoria` vazia = crédito sem categoria (cashback): abate em todas, na proporção. */
export interface ItemFatura {
  titulo: string;
  categoria: string;
  valor: Cents;
  data?: IsoDate;
}

/** Tudo o que o cartão cobra no ciclo da fatura `mesFatura`: fixas + fixas do veículo +
 *  correntes do cartão no ciclo (EXCLUINDO origem 'fat' — o pagamento da própria fatura nunca
 *  conta —, 'recon', ajuste de reconciliação, e 'fixa', o espelho de uma fixa paga à mão, que já
 *  entra pela fixa) + parcelas do cartão, com ou sem débito direto + transferências de saída contra o cartão +
 *  cargas e despesas do veículo, MENOS os créditos lançados no cartão nesse ciclo.
 *
 *  Parcela paga por FORA da fatura (`true`) não entra; quitada PELA fatura (`"fatura"`) continua a
 *  contar, senão o devido de uma fatura já paga mudaria depois do pagamento. Marcada como paga à mão
 *  no próprio cartão não é «por fora»: ver `parcelasMarcadasNoCartao`. */
export function itensDaFatura(
  cartao: string,
  mesFatura: YearMonth,
  dados: DadosFatura,
  /** Dia de fechamento do cartão — ver `mesDoCiclo`. Sem ele, o ciclo é o mês civil inteiro.
   *  Fixas e parcelas são por YearMonth, independentes da data exata. */
  diaFechamento?: number,
  /** Dia de vencimento do cartão — com o fecho, decide o ciclo (ver `cicloDaFatura`). */
  diaVencimento?: number,
  /** `cfg.faturasPagas[cartao]`: ver `parcelasMarcadasNoCartao`. */
  pagas?: Record<YearMonth, EntradaPagamentosLegada>,
): ItemFatura[] {
  const ciclos = ciclosDaFatura(mesFatura, diaFechamento, diaVencimento);
  const noCiclo = (data: IsoDate) => ciclos.includes(mesDoCiclo(data, diaFechamento));
  const fixa = (categoria?: string) => (d: DespesaFixa) => ({
    titulo: d.descricao,
    categoria: categoria ?? d.categoria,
    valor: d.valor,
  });
  const daquiFixas = (lista: DespesaFixa[]) =>
    ciclos.flatMap((c) => lista.filter((d) => d.contaCartao === cartao && fixaAtivaNoMes(d, c)));
  const marcadas = parcelasMarcadasNoCartao(cartao, dados, diaFechamento, diaVencimento, pagas);
  const divididas = chavesDivididas(dados.parcelas);
  return [
    ...daquiFixas(dados.despesasFixas).map(fixa()),
    ...daquiFixas(dados.despesasFixasVeiculo).map(fixa("Veículo")),
    ...dados.despesasCorrentes
      .filter(
        (d) =>
          d.contaCartao === cartao &&
          noCiclo(d.data) &&
          d.origem !== "fat" &&
          d.origem !== "recon" &&
          d.origem !== "fixa" &&
          !marcadas.lancamentos.has(d.id),
      )
      .map((d) => ({
        titulo: d.descricao || d.categoria,
        categoria: d.categoria,
        valor: d.valor,
        data: d.data,
      })),
    ...ciclos.flatMap((ciclo) =>
      dados.parcelas
        .filter(
          (p) =>
            p.cartao === cartao &&
            mesesDaParcela(p).includes(ciclo) &&
            !divididas.has(chaveDivisao(p.id, ciclo)) &&
            (p.pagoPorMes?.[ciclo] !== true || marcadas.meses.has(chaveDivisao(p.id, ciclo))),
        )
        .map((p) => ({
          titulo: `${p.descricao} (${mesesDaParcela(p).indexOf(ciclo) + 1}/${p.numParcelas})`,
          categoria: p.categoria ?? "Parcelas",
          valor: valorDaParcela(p, ciclo),
        })),
    ),
    ...dados.transferencias
      .filter((t) => t.de === cartao && noCiclo(t.data))
      .map((t) => ({
        titulo: t.descricao || "Transferência",
        categoria: "Transferências",
        valor: t.valor,
        data: t.data,
      })),
    ...cargasProprias(dados.cargas ?? [])
      .filter((c) => c.contaCartao === cartao && noCiclo(c.data))
      .map((c) => ({ titulo: c.local, categoria: "Veículo", valor: c.custo, data: c.data })),
    ...(dados.despesasVeiculo ?? [])
      .filter((d) => d.contaCartao === cartao && noCiclo(d.data) && d.origem !== "fixa")
      .map((d) => ({
        titulo: d.descricao || "Veículo",
        categoria: "Veículo",
        valor: d.valor,
        data: d.data,
      })),
    // Créditos do ciclo (cashback, estorno de comissão): o banco já os abate na fatura.
    ...(dados.receitas ?? [])
      .filter((r) => r.conta === cartao && noCiclo(r.data) && r.origem !== "recon")
      .map((r) => ({
        titulo: r.descricao || "Crédito",
        categoria: "",
        valor: -r.valor,
        data: r.data,
      })),
  ];
}

/** Os pagamentos registados antes deste instante são da regra antiga (só a parcela em débito
 *  direto entrava na fatura). */
const FIM_DA_REGRA_ANTIGA = Date.parse("2026-12-19T17:00:00Z");
const ALFABETO_PUSH = "-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz";

/** O pagamento foi registado ainda com a regra antiga? Decide-se por quando o registo foi criado
 *  (os primeiros 8 caracteres de uma chave `push` do Firebase), nunca pela data do pagamento, que
 *  a confirmação da 1.ª abertura, o débito automático ou a pessoa podem pôr no passado. Os ids
 *  fixos desses dois (`mig_`, `auto_`) não contam; os do formato antigo contam sempre. */
function registadoNaRegraAntiga({ id }: PagamentoFatura): boolean {
  if (/^(legado-)?\d+$/.test(id)) return true;
  if (!/^-[\w-]{19}$/.test(id)) return false;
  const criado = [...id.slice(0, 8)].reduce((t, c) => t * 64 + ALFABETO_PUSH.indexOf(c), 0);
  return criado < FIM_DA_REGRA_ANTIGA;
}

/** Meses de parcela que a pessoa marcou à mão como pagos com o próprio cartão da compra. Isso não
 *  é um pagamento: a parcela continua na fatura do seu mês e o lançamento não entra outra vez.
 *  Exceção, para não mexer no que já foi pago: se o lançamento caiu noutra fatura e uma das duas já
 *  tinha pagamentos da regra antiga, fica como estava (conta o lançamento, na fatura da data dele). */
function parcelasMarcadasNoCartao(
  cartao: string,
  dados: DadosFatura,
  diaFechamento?: number,
  diaVencimento?: number,
  pagas?: Record<YearMonth, EntradaPagamentosLegada>,
): { meses: Set<string>; lancamentos: Set<string> } {
  const meses = new Set<string>();
  const lancamentos = new Set<string>();
  const pagaAntes = (mes: YearMonth) =>
    pagamentosDaFatura(pagas?.[mes]).some(registadoNaRegraAntiga);
  for (const d of dados.despesasCorrentes) {
    if (d.origem !== "parc" || d.contaCartao !== cartao || !d.parcelaId || !d.parcelaMes) continue;
    const p = dados.parcelas.find((q) => q.id === d.parcelaId);
    const mes = d.parcelaMes;
    if (!p || p.cartao !== cartao || p.pagoPorMes?.[mes] !== true) continue;
    if (!mesesDaParcela(p).includes(mes)) continue;
    const doLancamento = faturaDoCiclo(
      mesDoCiclo(d.data, diaFechamento),
      diaFechamento,
      diaVencimento,
    );
    const daParcela = faturaDoCiclo(mes, diaFechamento, diaVencimento);
    if (doLancamento !== daParcela && (pagaAntes(doLancamento) || pagaAntes(daParcela))) continue;
    meses.add(chaveDivisao(p.id, mes));
    lancamentos.add(d.id);
  }
  return { meses, lancamentos };
}

/** Soma do ciclo (ver `itensDaFatura`). Pode ser negativa: um mês só de estornos deixa o cartão a
 *  crédito, que passa para a fatura seguinte (ver `contarFaturas`). */
export function calcularFaturaAutomatica(
  cartao: string,
  mesFatura: YearMonth,
  dados: DadosFatura,
  diaFechamento?: number,
  diaVencimento?: number,
  pagas?: Record<YearMonth, EntradaPagamentosLegada>,
): Cents {
  return itensDaFatura(cartao, mesFatura, dados, diaFechamento, diaVencimento, pagas).reduce(
    (s, i) => s + i.valor,
    0,
  );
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
  /** Saldo passado de uma fatura para outro vencimento: cartão → mês de origem → mês de destino
   *  → cêntimos. */
  faturasAdiadas?: Record<string, Record<YearMonth, Record<YearMonth, Cents>>>;
}

// ── Livro das faturas (v1.2.0) ───────────────────────────────────────────────
// Cada fatura, por categoria: o que cobra, o que já foi pago, o que passou para
// outro vencimento e o crédito que sobra para a seguinte. Só se deriva, nunca se
// grava. É daqui que saem «Pago», «A pagar» e o previsto do cartão.

export const CATEGORIA_CARTAO = "Cartão de Crédito";
export const CATEGORIA_JUROS = "Juros e encargos";

export type PorCategoria = Record<string, Cents>;

export const somaDe = (p: PorCategoria): Cents => Object.values(p).reduce((s, v) => s + v, 0);

/** Reparte `valor` na proporção dos pesos positivos, em cêntimos inteiros: a soma é sempre
 *  exatamente `valor` (os cêntimos que sobram vão aos maiores restos). Sem pesos, fica tudo em
 *  «Cartão de Crédito». */
export function ratear(valor: Cents, pesos: PorCategoria): PorCategoria {
  const chaves = Object.keys(pesos).filter((k) => pesos[k] > 0);
  const total = chaves.reduce((s, k) => s + pesos[k], 0);
  if (valor === 0) return {};
  if (total <= 0) return { [CATEGORIA_CARTAO]: valor };
  const partes = chaves.map((k, i) => {
    const exato = valor * pesos[k];
    return { k, i, base: Math.floor(exato / total), resto: exato % total };
  });
  let sobra = valor - partes.reduce((s, p) => s + p.base, 0);
  for (const p of [...partes].sort((a, b) => b.resto - a.resto || a.i - b.i)) {
    if (sobra <= 0) break;
    p.base += 1;
    sobra -= 1;
  }
  return Object.fromEntries(partes.map((p) => [p.k, p.base]));
}

function juntar(a: PorCategoria, b: PorCategoria, sinal = 1): PorCategoria {
  const r = { ...a };
  for (const [k, v] of Object.entries(b)) r[k] = (r[k] ?? 0) + sinal * v;
  return r;
}

export interface PagamentoContado extends PagamentoFatura {
  /** Do valor pago, quanto foi de juros (o resto abate o saldo). */
  juros: Cents;
  porCategoria: PorCategoria;
}

export interface FaturaContada {
  cartao: string;
  mes: YearMonth;
  itens: ItemFatura[];
  /** O devido desta fatura, já com o saldo recebido, o crédito anterior e o valor à mão. */
  total: Cents;
  porCategoria: PorCategoria;
  pagamentos: PagamentoContado[];
  /** Saldo que passou desta fatura para outro vencimento. */
  transferido: { mes: YearMonth; valor: Cents }[];
  /** Saldo recebido de faturas anteriores. */
  recebido: PorCategoria;
  aberto: Cents;
  abertoPorCategoria: PorCategoria;
}

function primeiroMesDoCartao(cartao: string, dados: DadosFatura, cfg: ConfigFatura): YearMonth[] {
  const meses: YearMonth[] = [
    ...dados.despesasCorrentes.filter((d) => d.contaCartao === cartao).map((d) => mesDe(d.data)),
    ...dados.parcelas.filter((p) => p.cartao === cartao).map((p) => p.primeiroMes),
    ...[...dados.despesasFixas, ...dados.despesasFixasVeiculo]
      .filter((f) => f.contaCartao === cartao && f.inicio)
      .map((f) => f.inicio!),
    ...dados.transferencias.filter((t) => t.de === cartao).map((t) => mesDe(t.data)),
    ...(dados.cargas ?? []).filter((c) => c.contaCartao === cartao).map((c) => mesDe(c.data)),
    ...(dados.despesasVeiculo ?? [])
      .filter((d) => d.contaCartao === cartao)
      .map((d) => mesDe(d.data)),
    ...(dados.receitas ?? []).filter((r) => r.conta === cartao).map((r) => mesDe(r.data)),
    ...Object.keys(cfg.faturaManual?.[cartao] ?? {}),
    ...Object.keys(cfg.faturasPagas?.[cartao] ?? {}),
    ...Object.keys(cfg.faturasAdiadas?.[cartao] ?? {}),
  ];
  return meses;
}

/** Todas as faturas do cartão, da primeira com movimento até `ate` (ou mais, se um saldo passou
 *  para além disso). Uma fixa sem `inicio` não recua a lista: não há data de onde começar. */
export function contarFaturas(
  cartao: string,
  dados: DadosFatura,
  cfg: ConfigFatura,
  ate: YearMonth,
): Map<YearMonth, FaturaContada> {
  const adiadas = cfg.faturasAdiadas?.[cartao] ?? {};
  let inicio = ate;
  for (const m of primeiroMesDoCartao(cartao, dados, cfg)) if (m < inicio) inicio = m;
  let fim = ate;
  for (const destinos of Object.values(adiadas))
    for (const m of Object.keys(destinos ?? {})) if (m > fim) fim = m;

  const fecho = cfg.diaFechamentoFatura?.[cartao];
  const vencimento = cfg.diaVencimentoFatura?.[cartao];
  const chegam = new Map<YearMonth, PorCategoria>();
  let credito: PorCategoria = {};
  const faturas = new Map<YearMonth, FaturaContada>();

  for (let mes = inicio; mes <= fim; mes = somarMeses(mes, 1)) {
    const itens = itensDaFatura(cartao, mes, dados, fecho, vencimento, cfg.faturasPagas?.[cartao]);
    const recebido = chegam.get(mes) ?? {};
    let liquido: PorCategoria = { ...recebido };
    for (const i of itens) liquido[i.categoria] = (liquido[i.categoria] ?? 0) + i.valor;
    liquido = juntar(liquido, credito, -1);
    const soma = somaDe(liquido);

    let porCategoria: PorCategoria = {};
    credito = {};
    if (soma > 0) {
      // Um crédito maior do que a sua categoria abate nas outras: o total é o do banco.
      porCategoria = ratear(soma, { ...liquido, "": 0 });
      const semNegativos = Object.entries(liquido).every(([k, v]) => k !== "" && v >= 0);
      if (semNegativos) porCategoria = liquido;
    } else if (soma < 0) {
      const negativos = Object.fromEntries(
        Object.entries(liquido)
          .filter(([, v]) => v < 0)
          .map(([k, v]) => [k, -v]),
      );
      credito = ratear(-soma, negativos);
    }

    const manual = cfg.faturaManual?.[cartao]?.[mes];
    // Cartão a crédito: o devido fica negativo no ecrã, e a sobra passa para a fatura seguinte.
    let total = soma < 0 ? soma : somaDe(porCategoria);
    if (manual !== undefined && manual !== null) {
      porCategoria =
        manual > total
          ? juntar(porCategoria, { [CATEGORIA_CARTAO]: manual - total })
          : ratear(manual, porCategoria);
      total = manual;
      credito = {};
    }

    let aberto = { ...porCategoria };
    const pagamentos = pagamentosDaFatura(cfg.faturasPagas?.[cartao]?.[mes]).map((p) => {
      const juros = Math.min(p.juros ?? 0, p.valor);
      const principal = p.valor - juros;
      const abate = Math.min(principal, Math.max(0, somaDe(aberto)));
      const partes = ratear(abate, aberto);
      aberto = juntar(aberto, partes, -1);
      // Pago a mais do que o devido também saiu da conta: fica em «Cartão de Crédito».
      return {
        ...p,
        juros,
        porCategoria: juntar(
          partes,
          principal > abate ? { [CATEGORIA_CARTAO]: principal - abate } : {},
        ),
      };
    });

    const transferido: { mes: YearMonth; valor: Cents }[] = [];
    for (const [destino, pedido] of Object.entries(adiadas[mes] ?? {}).sort()) {
      const valor = Math.min(pedido, Math.max(0, somaDe(aberto)));
      if (destino <= mes || valor <= 0) continue;
      const partes = ratear(valor, aberto);
      aberto = juntar(aberto, partes, -1);
      chegam.set(destino, juntar(chegam.get(destino) ?? {}, partes));
      transferido.push({ mes: destino, valor });
    }

    faturas.set(mes, {
      cartao,
      mes,
      itens,
      total,
      porCategoria,
      pagamentos,
      transferido,
      recebido,
      aberto: Math.max(0, somaDe(aberto)),
      abertoPorCategoria: aberto,
    });
  }
  return faturas;
}

/** Visão completa da fatura de um cartão num mês — sempre derivada, nunca
 *  persistida (bug 3: nada de valor congelado ambíguo). `pago` é o que abateu o saldo (sem
 *  juros) e `restante` o que continua em aberto neste vencimento. */
export function calcularFatura(
  cartao: string,
  mesFatura: YearMonth,
  dados: DadosFatura,
  cfg: ConfigFatura,
): FaturaCalculada {
  const f = contarFaturas(cartao, dados, cfg, mesFatura).get(mesFatura)!;
  return {
    cartao,
    mes: mesFatura,
    devidoAutomatico: calcularFaturaAutomatica(
      cartao,
      mesFatura,
      dados,
      cfg.diaFechamentoFatura?.[cartao],
      cfg.diaVencimentoFatura?.[cartao],
      cfg.faturasPagas?.[cartao],
    ),
    overrideManual: cfg.faturaManual?.[cartao]?.[mesFatura] ?? null,
    devido: f.total - f.transferido.reduce((s, t) => s + t.valor, 0),
    ...(f.transferido.length ? { transferido: f.transferido } : {}),
    pago: f.pagamentos.reduce((s, p) => s + p.valor - p.juros, 0),
    restante: f.aberto,
  };
}
