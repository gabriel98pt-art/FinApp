// "Despesa realizada do mês" combinando despesas correntes + veículo — fonte
// única usada em Início, Despesas, Metas, Resumo Anual e Copiloto, pra nunca
// divergir entre telas (seção 3 / 4.8).

import type {
  Cents,
  DadosVeiculo,
  DespesaCorrente,
  DespesaFixa,
  Id,
  IsoDate,
  Parcela,
  Receita,
  YearMonth,
} from "../../types";
import {
  despesasNosTotais,
  diaDoMes,
  mesDe,
  mesesRecentes,
  receitasNosTotais,
  totalDoMes,
} from "./calculos";
import { contribuicaoFixasMes } from "./despesasFixas";
import { fixaAtivaNoMes, fixaEfetivamentePaga } from "../cartoes-e-parcelas/fatura";
import {
  chaveDivisao,
  chavesDivididas,
  contribuicaoParcelasMes,
  estaEfetivamentePaga,
  mesesDaParcela,
  valorDaParcela,
} from "../cartoes-e-parcelas/parcelas";
import { cargasProprias } from "../tvde-e-veiculo/cargasProprias";
import {
  contaPelaFatura,
  ehCredito,
  faturasEmAbertoNoMes,
  pagamentosDeFaturaNoMes,
  parcelaNaFatura,
  type Cartoes,
} from "./contagemCartoes";
import { totalVeiculoMes } from "../tvde-e-veiculo/veiculo";

export interface ResumoMesCompleto {
  receitas: Cents;
  despesas: Cents;
  saldo: Cents;
}

/** Despesa do mês = despesas correntes reais (sem pagamento de fatura, sem
 *  espelho de parcela) + despesas fixas gerais + parcelas + total do veículo
 *  (cargas + despesas + fixas — seção "Parte A").
 *
 *  Fixas, parcelas e veículo seguem todos a MESMA regra: mês corrente conta só
 *  o que foi marcado pago, mês fechado conta o valor cheio de tudo que está no
 *  prazo, pago ou não. */
export function despesaRealizadaMes(
  despesasCorrentes: DespesaCorrente[],
  despesasFixas: DespesaFixa[],
  parcelas: Parcela[],
  veiculo: DadosVeiculo,
  ym: YearMonth,
  mesReal: YearMonth,
  /** Dia de hoje — dá precisão de dia ao mês corrente (ver `estaEfetivamentePaga`/
   *  `fixaEfetivamentePaga`): uma cobrança do dia 27 não conta como despesa
   *  realizada no dia 8. Opcional, mesmo mês inteiro de sempre sem ele. */
  hoje?: IsoDate,
): Cents {
  return (
    totalDoMes(despesasNosTotais(despesasCorrentes), ym) +
    contribuicaoFixasMes(despesasFixas, ym, mesReal, hoje) +
    contribuicaoParcelasMes(parcelas, ym, mesReal, hoje) +
    totalVeiculoMes(veiculo, ym, mesReal, hoje)
  );
}

/** "Desde sempre": mês menor que qualquer mês real, para as comparações de
 *  string ordenarem certo. Uma fixa sem `inicio` vale em QUALQUER mês, também
 *  nos anteriores ao dia em que foi criada — é assim que ela já entra no "vs
 *  mês passado" e no Resumo Anual (ver `fixaAtivaNoMes`), e a média de meses
 *  tem de concordar com o resto da tela. */
const DESDE_SEMPRE: YearMonth = "0000-01";

/** Primeiro mês em que já havia despesa de alguma espécie — o começo da
 *  história da pessoa no app, do lado do gasto.
 *
 *  Serve a `mediaDeMeses`, que precisa separar "mês em que não se gastou nada"
 *  (zero verdadeiro, entra na média) de "mês antes de a pessoa existir aqui"
 *  (ausência de dados, fica de fora). Olha as quatro fontes que
 *  `despesaRealizadaMes` soma, cada uma pela data que a faz começar: a data do
 *  lançamento nas correntes e nos registos do veículo, `inicio` nas fixas e
 *  `primeiroMes` nas parcelas.
 *
 *  `null` só quando não há despesa nenhuma em lado nenhum. */
export function primeiroMesComDespesa(
  despesasCorrentes: DespesaCorrente[],
  despesasFixas: DespesaFixa[],
  parcelas: Parcela[],
  veiculo: DadosVeiculo,
): YearMonth | null {
  const meses: YearMonth[] = [
    ...despesasNosTotais(despesasCorrentes).map((d) => mesDe(d.data)),
    ...veiculo.cargas.map((c) => mesDe(c.data)),
    ...veiculo.despesas.map((d) => mesDe(d.data)),
    ...parcelas.map((p) => p.primeiroMes),
    ...[...despesasFixas, ...veiculo.despesasFixas].map((f) => f.inicio ?? DESDE_SEMPRE),
  ];
  return meses.length === 0 ? null : meses.reduce((min, m) => (m < min ? m : min));
}

export function resumoMesCompleto(
  receitas: Receita[],
  despesasCorrentes: DespesaCorrente[],
  despesasFixas: DespesaFixa[],
  parcelas: Parcela[],
  veiculo: DadosVeiculo,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): ResumoMesCompleto {
  const r = totalDoMes(receitasNosTotais(receitas), ym);
  const d = despesaRealizadaMes(
    despesasCorrentes,
    despesasFixas,
    parcelas,
    veiculo,
    ym,
    mesReal,
    hoje,
  );
  return { receitas: r, despesas: d, saldo: r - d };
}

/** Uma célula da grade do Resumo Anual: o mês e se ele ainda não chegou. */
export interface CelulaJanela {
  ym: YearMonth;
  /** Mês depois de HOJE — sem despesa realizada, e fora dos totais. */
  futuro: boolean;
}

/** Os `n` meses que a grade mostra, terminando em `ate`.
 *
 *  `ate` e `mesReal` são coisas diferentes de propósito: `ate` é só onde a
 *  janela termina (o Início ancora-a no mês do seletor; Metas deixa em hoje),
 *  enquanto `mesReal` é hoje de verdade e é o único que decide o que é
 *  "futuro". Olhar um mês passado não torna os meses seguintes futuros, e
 *  olhar um mês adiante não torna passado o que ainda não aconteceu. */
export function janelaResumoAnual(n: number, ate: YearMonth, mesReal: YearMonth): CelulaJanela[] {
  return mesesRecentes(n, ate).map((ym) => ({ ym, futuro: ym > mesReal }));
}

/** Despesas fixas "pagas" em `ym` que ainda não têm o lançamento-espelho de
 *  data real (origem 'fixa') — dois casos, os dois sem espelho de propósito:
 *
 *  1. Dado antigo: marcada paga antes de 01/09/2026, quando isso só gravava
 *     `pagoPorMes`, sem lançamento nenhum.
 *  2. Débito automático: `fixaEfetivamentePaga` calcula "paga" pelo dia de
 *     vencimento (cartão + `autoDebit` + dia já passado) — SEM NUNCA gravar
 *     `pagoPorMes`. `alternarPagoDespesaFixa` nem chega a ser chamada pra
 *     essas (o selo delas é só leitura, sem botão) — não é "dado antigo",
 *     é estrutural: uma fixa em débito automático nunca vai ter espelho,
 *     porque ninguém nunca clica em nada pra ela. Sem este caso, ela NUNCA
 *     entrava no fluxo de caixa (achado do Gabriel, 02/09/2026 — "Seguro
 *     Saúde" pago sozinho no cartão sumia do donut do Início).
 *
 *  Os dois contam pelo valor cheio, no MÊS QUE `fixaEfetivamentePaga` disser
 *  — vencimento, com a mesma precisão de dia do resto do app. Não é
 *  aproximação nova: é o comportamento de sempre, preservado pra quem não
 *  tem (ou nunca vai ter) um lançamento com data real. Uma fixa MARCADA À
 *  MÃO depois desta mudança sempre ganha espelho, então cai fora deste
 *  filtro e entra pela via normal, com a data real de quando saiu. */
type Espelho = { origem?: string; fixaId?: Id; fixaMes?: YearMonth };

const temEspelhoDeFixa = (lista: Espelho[], id: Id, ym: YearMonth) =>
  lista.some((d) => d.origem === "fixa" && d.fixaId === id && d.fixaMes === ym);

export function fixasSemEspelho(
  fixas: DespesaFixa[],
  comEspelho: { origem?: string; fixaId?: Id; fixaMes?: YearMonth }[],
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): DespesaFixa[] {
  return fixas
    .filter((f) => fixaEfetivamentePaga(f, ym, mesReal, hoje))
    .filter((f) => !temEspelhoDeFixa(comEspelho, f.id, ym));
}

/** O que é cada linha de `saidasDoMes`. `corrente` é um lançamento gravado em despesas
 *  correntes (também os espelhos de parcela e de fixa); `fixa` e `parcela` são cobranças pagas
 *  sem lançamento gravado; os outros três são do veículo. */
export type TipoSaida =
  "corrente" | "fixa" | "parcela" | "carga" | "veiculo" | "fixaVeiculo" | "fatura";

export interface SaidaDeCaixa {
  tipo: TipoSaida;
  /** Id do lançamento, da carga, da fixa ou da parcela. */
  refId: Id;
  titulo: string;
  data: IsoDate;
  categoria: string;
  valor: Cents;
  /** Saiu sozinho (débito automático): a marca «automático» da linha. */
  debitoDireto?: boolean;
  /** Numa linha de fatura: o cartão e o mês em que ela vence. */
  cartao?: string;
  faturaMes?: YearMonth;
}

export interface DadosDeCaixa {
  despesasCorrentes: DespesaCorrente[];
  despesasFixas: DespesaFixa[];
  veiculo: DadosVeiculo;
  /** Sem as parcelas (a web), não entram as parcelas sem lançamento. */
  parcelas?: Parcela[];
  /** Só a web (congelada) liga: a parcela em débito automático sem lançamento fica de fora, como
   *  sempre ficou lá. */
  soParcelasLancadas?: boolean;
  /** Com os cartões, o que se cobra no crédito conta pela fatura (ver `contagemCartoes`). */
  cartoes?: Cartoes;
}

// Os lançamentos 'fat' ficam de fora: os pagamentos de fatura entram por `cfg.faturasPagas`, já
// repartidos por categoria. 'recon' é ajuste de saldo, não gasto. 'parc', 'fixa' e 'reemb' entram.
const eSaida = (d: { origem?: string }) => d.origem !== "fat" && d.origem !== "recon";

/** As parcelas do mês que não são uma fatia já contada noutra (mês dividido no cartão), com o que
 *  já tem lançamento. `resolvida`: não há mais nada a somar nem a prever para ela. */
function parcelasDoMes(d: DadosDeCaixa, ym: YearMonth) {
  const parcelas = d.parcelas ?? [];
  const div = chavesDivididas(parcelas);
  return parcelas
    .filter((p) => mesesDaParcela(p).includes(ym) && !div.has(chaveDivisao(p.id, ym)))
    .map((p) => {
      const espelhos = d.despesasCorrentes.filter(
        (x) => x.origem === "parc" && x.parcelaId === p.id,
      );
      const doMes = espelhos.filter((x) => x.parcelaMes === ym);
      // Liquidação antecipada: sem `mesesQuitados` (antiga), só cobre os meses marcados pagos.
      const liquidada = espelhos.some(
        (x) =>
          x.parcelaMes === "quit" &&
          (x.mesesQuitados ? x.mesesQuitados.includes(ym) : Boolean(p.pagoPorMes[ym])),
      );
      const comLancamento = doMes.reduce((s, x) => s + x.valor, 0);
      const resolvida = liquidada || (doMes.length > 0 && Boolean(p.pagoPorMes[ym]));
      return { p, comLancamento, resolvida };
    });
}

/** O dinheiro que saiu no mês, linha a linha, pela data em que saiu: a ÚNICA conta do Início, do
 *  Extrato, do donut e da Análise.
 *
 *  - Lançamentos gravados (correntes e veículo) contam pela data real; pagar em dezembro a conta
 *    de novembro conta em dezembro.
 *  - SEM lançamento contam, no dia do vencimento do próprio mês: a fixa paga (débito automático já
 *    vencido, ou marca antiga) e a parcela em débito automático já vencida. Com lançamento, conta
 *    só o lançamento (nunca as duas).
 *  - Parcela com pagamento parcial da fatura: conta só o que já saiu; o resto é previsto.
 *  - O que não foi pago não entra (ver `previstoDoMes`).
 *
 *  `mesReal`/`hoje` só decidem se um débito automático já venceu. */
export function saidasDoMes(
  d: DadosDeCaixa,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): SaidaDeCaixa[] {
  const div = chavesDivididas(d.parcelas ?? []);
  const gravadas = (lista: DespesaCorrente[] | DadosVeiculo["despesas"], tipo: TipoSaida) =>
    (lista as (DespesaCorrente & { nota?: string })[])
      .filter(
        (x) =>
          eSaida(x) &&
          mesDe(x.data) === ym &&
          !contaPelaFatura(x, d.parcelas ?? [], d.cartoes) &&
          !(
            x.origem === "parc" &&
            x.parcelaId &&
            x.parcelaMes &&
            div.has(chaveDivisao(x.parcelaId, x.parcelaMes))
          ),
      )
      .map((x): SaidaDeCaixa => ({
        tipo,
        refId: x.id,
        titulo: x.descricao || x.nota || x.categoria || "",
        data: x.data,
        categoria: x.categoria,
        valor: x.valor,
      }));
  const fixas = (lista: DespesaFixa[], espelhos: Espelho[], tipo: TipoSaida) =>
    fixasSemEspelho(foraDoCredito(lista, d.cartoes), espelhos, ym, mesReal, hoje).map(
      (f): SaidaDeCaixa => ({
        tipo,
        refId: f.id,
        titulo: f.descricao,
        data: diaDoMes(ym, f.diaVencimento),
        categoria: f.categoria,
        valor: f.valor,
        debitoDireto: Boolean(f.autoDebit && f.contaCartao),
      }),
    );
  const parcelas = parcelasDoMes(d, ym)
    .filter(
      (x) =>
        !d.soParcelasLancadas &&
        !parcelaNaFatura(x.p, ym, d.cartoes) &&
        !x.resolvida &&
        x.comLancamento === 0 &&
        // Sem lançamento, só o débito automático prova que o dinheiro saiu: marcar à mão grava
        // sempre o lançamento.
        Boolean(x.p.autoDebit && x.p.cartao) &&
        estaEfetivamentePaga(x.p, ym, mesReal, hoje),
    )
    .map(({ p }): SaidaDeCaixa => ({
      tipo: "parcela",
      refId: p.id,
      titulo: `${p.descricao} (${mesesDaParcela(p).indexOf(ym) + 1}/${p.numParcelas})`,
      data: diaDoMes(ym, p.diaVencimento),
      categoria: p.categoria ?? "Parcelas",
      valor: valorDaParcela(p, ym),
      debitoDireto: true,
    }));
  return [
    ...gravadas(d.despesasCorrentes, "corrente"),
    ...fixas(d.despesasFixas, d.despesasCorrentes, "fixa"),
    ...parcelas,
    ...cargasProprias(d.veiculo.cargas)
      .filter((c) => mesDe(c.data) === ym && !ehCredito(d.cartoes, c.contaCartao))
      .map((c): SaidaDeCaixa => ({
        tipo: "carga",
        refId: c.id,
        titulo: c.local,
        data: c.data,
        categoria: "Veículo",
        valor: c.custo,
      })),
    ...gravadas(d.veiculo.despesas, "veiculo"),
    ...fixas(d.veiculo.despesasFixas, d.veiculo.despesas, "fixaVeiculo"),
    ...pagamentosDeFaturaNoMes(d, ym),
  ];
}

const foraDoCredito = (lista: DespesaFixa[], cartoes?: Cartoes) =>
  lista.filter((f) => !ehCredito(cartoes, f.contaCartao));

/** O dia em que uma parcela fora da fatura fica em atraso: o dela; sem dia próprio, o do cartão de
 *  crédito; sem nenhum, o fim do mês (antes disso não há como dizer que atrasou). */
const diaDaParcelaAPagar = (p: Parcela, cartoes?: Cartoes): number =>
  p.diaVencimento ??
  (ehCredito(cartoes, p.cartao) ? cartoes?.cfg.diaVencimentoFatura?.[p.cartao ?? ""] : undefined) ??
  31;

/** O que vence no mês e falta pagar, linha a linha: fixas (gerais e do veículo) e parcelas fora do
 *  cartão de crédito e, com os cartões, o saldo em aberto das faturas desse vencimento. */
export function aPagarLinhas(
  d: DadosDeCaixa,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): SaidaDeCaixa[] {
  const fixas = (lista: DespesaFixa[], espelhos: Espelho[], tipo: TipoSaida) =>
    foraDoCredito(lista, d.cartoes)
      .filter((f) => fixaAtivaNoMes(f, ym) && !fixaEfetivamentePaga(f, ym, mesReal, hoje))
      .filter((f) => !temEspelhoDeFixa(espelhos, f.id, ym))
      .map((f): SaidaDeCaixa => ({
        tipo,
        refId: f.id,
        titulo: f.descricao,
        // Sem dia próprio, só atrasa depois do fim do mês.
        data: diaDoMes(ym, f.diaVencimento ?? 31),
        categoria: tipo === "fixaVeiculo" ? "Veículo" : f.categoria,
        valor: f.valor,
      }));
  const parcelas = parcelasDoMes(d, ym)
    .filter(
      (x) =>
        !x.resolvida &&
        !parcelaNaFatura(x.p, ym, d.cartoes) &&
        !estaPagaAsParcela(x, ym, mesReal, hoje),
    )
    .map((x): SaidaDeCaixa => ({
      tipo: "parcela",
      refId: x.p.id,
      titulo: `${x.p.descricao} (${mesesDaParcela(x.p).indexOf(ym) + 1}/${x.p.numParcelas})`,
      data: diaDoMes(ym, diaDaParcelaAPagar(x.p, d.cartoes)),
      categoria: x.p.categoria ?? "Parcelas",
      valor: Math.max(0, valorDaParcela(x.p, ym) - x.comLancamento),
    }))
    .filter((l) => l.valor > 0);
  return [
    ...fixas(d.despesasFixas, d.despesasCorrentes, "fixa"),
    ...fixas(d.veiculo.despesasFixas, d.veiculo.despesas, "fixaVeiculo"),
    ...parcelas,
    ...faturasEmAbertoNoMes(d, ym),
  ];
}

/** A soma de `aPagarLinhas`. Fica à parte do «Pago»: não é dinheiro que saiu. */
export function previstoDoMes(
  d: DadosDeCaixa,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): Cents {
  return aPagarLinhas(d, ym, mesReal, hoje).reduce((s, x) => s + x.valor, 0);
}

export interface PrevistoDaCategoria {
  pago: Cents;
  aPagar: Cents;
}

/** «Previsto para o mês», por categoria: o que já foi pago no mês mais o que vence nele e falta
 *  pagar. O veículo inteiro é uma categoria só. */
export function previstoPorCategoria(
  d: DadosDeCaixa,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): Map<string, PrevistoDaCategoria> {
  const mapa = new Map<string, PrevistoDaCategoria>();
  const somar = (linhas: SaidaDeCaixa[], campo: keyof PrevistoDaCategoria) => {
    for (const x of linhas) {
      const categoria = categoriaDaSaida(x);
      const atual = mapa.get(categoria) ?? { pago: 0, aPagar: 0 };
      atual[campo] += x.valor;
      mapa.set(categoria, atual);
    }
  };
  somar(saidasDoMes(d, ym, mesReal, hoje), "pago");
  somar(aPagarLinhas(d, ym, mesReal, hoje), "aPagar");
  return mapa;
}

/** O total previsto do mês, também das categorias sem limite. */
export function totalPrevistoDoMes(
  d: DadosDeCaixa,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): Cents {
  return (
    saidasDoMes(d, ym, mesReal, hoje).reduce((s, x) => s + x.valor, 0) +
    previstoDoMes(d, ym, mesReal, hoje)
  );
}

export const categoriaDaSaida = (x: SaidaDeCaixa): string =>
  x.tipo === "carga" || x.tipo === "veiculo" || x.tipo === "fixaVeiculo" ? "Veículo" : x.categoria;

// Com pagamento parcial (lançamento sem a marca de pago), o resto continua por pagar mesmo com o
// débito automático vencido.
function estaPagaAsParcela(
  x: { p: Parcela; comLancamento: number },
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
): boolean {
  if (x.p.pagoPorMes[ym]) return true;
  return x.comLancamento === 0 && estaEfetivamentePaga(x.p, ym, mesReal, hoje);
}

/** Despesa do mês em FLUXO DE CAIXA: a soma de `saidasDoMes`, pela data real de cada saída e não
 *  pelo mês de vencimento do cronograma (`despesaRealizadaMes`, que Metas, Resumo Anual, Parcelas
 *  e Copiloto continuam a usar).
 *
 *  Pedido do Gabriel (01/09/2026): pagar uma parcela ou fixa atrasada, já no mês seguinte, deve
 *  aparecer no mês em que o dinheiro saiu. (18/12/2026): Início e Extrato usam esta mesma conta.
 *
 *  Receita não precisa do par: `totalDoMes(receitasNosTotais(receitas), ym)` já soma por data. */
export function despesaRegistradaMes(
  despesasCorrentes: DespesaCorrente[],
  despesasFixas: DespesaFixa[],
  veiculo: DadosVeiculo,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
  /** Opcional: com as parcelas, entram as pagas sem lançamento e sai o espelho de um mês
   *  dividido no cartão (esse dinheiro já conta nas fatias). */
  parcelas?: Parcela[],
  /** Ver `DadosDeCaixa`. */
  soParcelasLancadas?: boolean,
  cartoes?: Cartoes,
): Cents {
  return saidasDoMes(
    { despesasCorrentes, despesasFixas, veiculo, parcelas, soParcelasLancadas, cartoes },
    ym,
    mesReal,
    hoje,
  ).reduce((s, x) => s + x.valor, 0);
}

export interface ResultadoDoMes {
  receitas: Cents;
  despesas: Cents;
  /** receitas − despesas: o número grande do "Resultado do mês". */
  saldo: Cents;
}

/** Receitas, despesas e saldo de um mês em FLUXO DE CAIXA — a conta do quadro
 *  "Resultado do mês" da Início, extraída para a Análise a usar exatamente a
 *  mesma e os dois nunca divergirem. Receita pela data real
 *  (`receitasNosTotais`), despesa por `despesaRegistradaMes`. */
export function resultadoDoMes(
  receitas: Receita[],
  despesasCorrentes: DespesaCorrente[],
  despesasFixas: DespesaFixa[],
  veiculo: DadosVeiculo,
  ym: YearMonth,
  mesReal: YearMonth,
  hoje?: IsoDate,
  /** Ver `despesaRegistradaMes`: opcional, tira o espelho de um mês dividido. */
  parcelas?: Parcela[],
  soParcelasLancadas?: boolean,
  cartoes?: Cartoes,
): ResultadoDoMes {
  const r = totalDoMes(receitasNosTotais(receitas), ym);
  const d = despesaRegistradaMes(
    despesasCorrentes,
    despesasFixas,
    veiculo,
    ym,
    mesReal,
    hoje,
    parcelas,
    soParcelasLancadas,
    cartoes,
  );
  return { receitas: r, despesas: d, saldo: r - d };
}
