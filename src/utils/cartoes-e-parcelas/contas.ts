// Resumo por conta/cartão (item 13) — o que cada conta movimentou no mês e,
// para as de débito, o saldo atual.
//
// Duas leituras diferentes de propósito, cada uma na medida certa do que a
// tela mostra:
//   - "gasto do mês" é por COMPETÊNCIA: uma fixa ativa no mês conta, tenha
//     sido marcada como paga ou não (é a mesma regra do cálculo da fatura);
//   - "saldo atual" é por CAIXA: só sai da conta o que de facto foi pago —
//     fixa marcada à mão em `pagoPorMes`, ou fixa em débito automático cujo
//     dia de vencimento já passou (ver `fixasPagas`).
//
// Cargas e despesas do veículo entram nas duas quando têm conta/cartão, pela
// mesma regra das despesas correntes: é o mesmo dinheiro saindo da mesma
// conta. São opcionais em `DadosContas` porque o campo `contaCartao` delas é
// recente — quem não os passar continua com o comportamento antigo.
//
// Parcelas entram pela mesma regra das fixas (competência: conta pelo plano,
// paga ou não — `parcelasDoMes`) — o `cartao` de uma parcela não precisa ser
// um cartão de crédito (o formulário em Parcelas.tsx oferece toda `contasCartoes`),
// então uma compra parcelada paga direto de uma conta de débito sumia do
// "Gasto do mês" dela até alguém marcar o mês como pago à mão, e nunca entrava
// no total de um cartão de crédito em débito automático (o espelho que
// `pagarMesParcela`/`pagarFatura` grava não leva `contaCartao`, de propósito,
// pra não contar a compra outra vez na fatura). O lançamento-espelho de um mês
// já pago por FORA da fatura (ver `pagarMesParcela`) é excluído de
// `correntesMes`, mesma razão do espelho de fixa.

import { cargasProprias } from "../tvde-e-veiculo/cargasProprias";
import type {
  Abastecimento,
  Cents,
  ConfigConta,
  DespesaCorrente,
  DespesaFixa,
  DespesaVeiculo,
  IsoDate,
  Parcela,
  Receita,
  TipoCartao,
  Transferencia,
  YearMonth,
} from "../../types";
import { mesDe } from "../lancamentos/calculos";
import { fixaAtivaNoMes, fixaEfetivamentePaga, mesesPagosComoAutoDebit } from "./fatura";
import { mesesDaParcela, valorDaParcela } from "./parcelas";

export interface DadosContas {
  receitas: Receita[];
  despesasCorrentes: DespesaCorrente[];
  despesasFixas: DespesaFixa[];
  despesasFixasVeiculo: DespesaFixa[];
  transferencias: Transferencia[];
  /** Carregamentos e despesas variáveis do veículo pagos pela conta. */
  cargas?: Abastecimento[];
  despesasVeiculo?: DespesaVeiculo[];
  /** Compras parceladas vinculadas à conta/cartão. */
  parcelas?: Parcela[];
}

export interface ResumoConta {
  conta: string;
  tipo: TipoCartao;
  /** Competência: quanto a conta gastou no mês exibido. */
  gastoMes: Cents;
  /** Quantas movimentações (de qualquer sinal) tocaram a conta no mês. */
  transacoesMes: number;
  despesasMes: number;
  receitasMes: number;
  /** Caixa, acumulado desde o saldo inicial. Só faz sentido em débito. */
  saldoAtual: Cents;
}

/** Soma das fixas da conta ativas naquele mês (competência). */
function fixasDoMes(fixas: DespesaFixa[], conta: string, mes: YearMonth) {
  const ativas = fixas.filter((f) => f.contaCartao === conta && fixaAtivaNoMes(f, mes));
  return { total: ativas.reduce((s, f) => s + f.valor, 0), quantidade: ativas.length };
}

/** Soma das parcelas da conta cujo plano cobre aquele mês (competência) —
 *  mesma regra de `fixasDoMes`: conta o valor do mês, pago ou não. */
function parcelasDoMes(parcelas: Parcela[], conta: string, mes: YearMonth) {
  const ativas = parcelas.filter((p) => p.cartao === conta && mesesDaParcela(p).includes(mes));
  return {
    total: ativas.reduce((s, p) => s + valorDaParcela(p, mes), 0),
    quantidade: ativas.length,
  };
}

/** Soma das fixas da conta efetivamente pagas (caixa): os meses marcados à
 *  mão MAIS, para quem está em débito automático, os meses que já saíram
 *  sozinhos — sem isto, uma fixa em débito automático nunca saía do saldo,
 *  porque ninguém a marca (é a promessa do débito automático).
 *
 *  `mesesPagosComoAutoDebit` dá os meses candidatos (início até
 *  `mesReferencia`) sem noção de dia — certo para meses já fechados no
 *  passado, mas cedo demais para o mês corrente: o dinheiro só sai de facto
 *  no `diaVencimento`, não no dia 1. Por isso cada candidato passa por
 *  `fixaEfetivamentePaga`, que com `hoje` só dá o mês corrente como pago
 *  depois do vencimento (mesma regra do extrato de Transações). Sem `hoje`,
 *  conta o mês corrente inteiro — comportamento de sempre para quem não tem
 *  a data de hoje à mão. */
function fixasPagas(
  fixas: DespesaFixa[],
  conta: string,
  mesReferencia: YearMonth,
  hoje?: IsoDate,
): Cents {
  return fixas
    .filter((f) => f.contaCartao === conta)
    .reduce((s, f) => {
      const marcados = Object.entries(f.pagoPorMes ?? {})
        .filter(([, pago]) => pago)
        .map(([mes]) => mes as YearMonth);
      const automaticos = mesesPagosComoAutoDebit(f, mesReferencia).filter((mes) =>
        fixaEfetivamentePaga(f, mes, mesReferencia, hoje),
      );
      return s + f.valor * new Set([...marcados, ...automaticos]).size;
    }, 0);
}

export function resumoDaConta(
  conta: string,
  dados: DadosContas,
  cfg: ConfigConta,
  mes: YearMonth,
  /** Data de hoje — dá precisão de dia às fixas em débito automático do mês
   *  corrente (ver `fixasPagas`). Sem ela, o mês corrente conta inteiro. */
  hoje?: IsoDate,
): ResumoConta {
  // `origem !== "recon"` tira o ajuste de reconciliação bancária: ele só
  // corrige o saldo em caixa para bater com o extrato do banco (por isso
  // continua a entrar em `saldoAtual`, abaixo), não é receita/despesa real do
  // mês — mesma exclusão de `receitasNosTotais`/`despesasNosTotais`
  // (utils/calculos.ts) e de `transacoes.ts`/`fatura.ts`.
  const receitasMesLista = dados.receitas.filter(
    (r) => r.conta === conta && mesDe(r.data) === mes && r.origem !== "recon",
  );
  // `origem !== "fixa"` tira o lançamento-espelho que marcar uma fixa como
  // paga grava em despesasCorrentes (alternarPagoDespesaFixa/
  // alternarPagoFixaVeiculo) — ele existe só para o Início saber a DATA real
  // do pagamento, e o valor da fixa já entra aqui por `fixasGerais`/
  // `fixasVeiculo` (competência) e por `fixasPagas` (caixa, abaixo). Sem esta
  // exclusão a mesma fixa paga à mão contava em dobro, igual ao bug já
  // corrigido para os totais gerais em `transacoes.ts`/`veiculo.ts`.
  // `origem !== "parc"` é a mesma exclusão para o espelho de uma parcela paga
  // por fora da fatura (`pagarMesParcela`) — o valor dela já entra aqui por
  // `parcelasMes` (competência, abaixo).
  const correntesMes = dados.despesasCorrentes.filter(
    (d) =>
      d.contaCartao === conta &&
      mesDe(d.data) === mes &&
      d.origem !== "fixa" &&
      d.origem !== "parc" &&
      d.origem !== "recon",
  );
  const fixasGerais = fixasDoMes(dados.despesasFixas, conta, mes);
  const fixasVeiculo = fixasDoMes(dados.despesasFixasVeiculo, conta, mes);
  const parcelasMes = parcelasDoMes(dados.parcelas ?? [], conta, mes);
  const saidasMes = dados.transferencias.filter((t) => t.de === conta && mesDe(t.data) === mes);
  const entradasMes = dados.transferencias.filter((t) => t.para === conta && mesDe(t.data) === mes);
  const cargasMes = cargasProprias(dados.cargas ?? []).filter(
    (c) => c.contaCartao === conta && mesDe(c.data) === mes,
  );
  const veiculoMes = (dados.despesasVeiculo ?? []).filter(
    (d) =>
      d.contaCartao === conta &&
      mesDe(d.data) === mes &&
      d.origem !== "fixa" &&
      d.origem !== "recon",
  );

  const gastoMes =
    correntesMes.reduce((s, d) => s + d.valor, 0) +
    fixasGerais.total +
    fixasVeiculo.total +
    parcelasMes.total +
    saidasMes.reduce((s, t) => s + t.valor, 0) +
    cargasMes.reduce((s, c) => s + c.custo, 0) +
    veiculoMes.reduce((s, d) => s + d.valor, 0);

  const despesasMes =
    correntesMes.length +
    fixasGerais.quantidade +
    fixasVeiculo.quantidade +
    parcelasMes.quantidade +
    saidasMes.length +
    cargasMes.length +
    veiculoMes.length;
  const receitasMes = receitasMesLista.length + entradasMes.length;

  // O saldo é caixa "de hoje" (ver `ResumoConta.saldoAtual`): quais fixas em
  // débito automático já saíram tem de olhar para o mês corrente real, não
  // para o mês que o usuário está a navegar em `mes` — senão o saldo mudava
  // consoante a tela exibida, em vez de ser sempre o mesmo dinheiro na conta.
  const mesReferenciaPagas = hoje ? mesDe(hoje) : mes;
  // Mesma exclusão de `correntesMes`/`veiculoMes` acima: o espelho de fixa
  // (origem 'fixa') já está representado aqui por `fixasPagas`, que soma o
  // valor da fixa pelos meses efetivamente pagos — contar o espelho também
  // subtraía a mesma fixa duas vezes do saldo.
  const saldoAtual =
    (cfg.saldosIniciais?.[conta] ?? 0) +
    dados.receitas.filter((r) => r.conta === conta).reduce((s, r) => s + r.valor, 0) +
    dados.transferencias.filter((t) => t.para === conta).reduce((s, t) => s + t.valor, 0) -
    dados.despesasCorrentes
      .filter((d) => d.contaCartao === conta && d.origem !== "fixa")
      .reduce((s, d) => s + d.valor, 0) -
    dados.transferencias.filter((t) => t.de === conta).reduce((s, t) => s + t.valor, 0) -
    fixasPagas(dados.despesasFixas, conta, mesReferenciaPagas, hoje) -
    fixasPagas(dados.despesasFixasVeiculo, conta, mesReferenciaPagas, hoje) -
    cargasProprias(dados.cargas ?? [])
      .filter((c) => c.contaCartao === conta)
      .reduce((s, c) => s + c.custo, 0) -
    (dados.despesasVeiculo ?? [])
      .filter((d) => d.contaCartao === conta && d.origem !== "fixa")
      .reduce((s, d) => s + d.valor, 0);

  return {
    conta,
    tipo: cfg.tipoCartao?.[conta] === "credit" ? "credit" : "debit",
    gastoMes,
    transacoesMes: despesasMes + receitasMes,
    despesasMes,
    receitasMes,
    saldoAtual,
  };
}

/** Saldo inicial necessário para que o saldo atual calculado bata com `alvo`,
 *  mantendo os mesmos movimentos já lançados.
 *
 *  É assim que o usuário acerta a conta pelo extrato do banco: ele diz quanto
 *  tem AGORA e o app descobre de onde tinha de ter partido. Editar o saldo
 *  inicial à mão obrigava-o a fazer esta subtração de cabeça. */
export function saldoInicialParaAlvo(
  resumo: ResumoConta,
  saldoInicialAtual: Cents,
  alvo: Cents,
): Cents {
  const movimentos = resumo.saldoAtual - saldoInicialAtual;
  return alvo - movimentos;
}

export function resumosDasContas(
  dados: DadosContas,
  cfg: ConfigConta,
  mes: YearMonth,
  hoje?: IsoDate,
): ResumoConta[] {
  return cfg.contasCartoes.map((c) => resumoDaConta(c, dados, cfg, mes, hoje));
}
