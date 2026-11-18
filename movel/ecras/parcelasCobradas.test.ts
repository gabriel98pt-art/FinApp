import type { DespesaCorrente, Parcela } from "@partilhado/types";
import { veiculoExemplo } from "@partilhado/testes/contaExemplo";
import { kpisDeDespesas } from "@partilhado/utils/lancamentos/kpisDeLista";
import { parcelasCobradasComoLinhas } from "./parcelasCobradas";

const tv: Parcela = {
  id: "p1",
  descricao: "TV",
  total: 30000,
  numParcelas: 3,
  primeiroMes: "2026-11",
  categoria: "Compras",
  cartao: "visa",
  autoDebit: true,
  diaVencimento: 18,
  pagoPorMes: {},
};
const base = { despesas: [] as DespesaCorrente[], parcelas: [tv], veiculo: veiculoExemplo };
const nov = { ...base, mes: "2026-11", mesReal: "2026-11", hoje: "2026-11-18" } as const;

function totalDoMes(d: typeof nov | (typeof nov & { parcelas: Parcela[] })) {
  return kpisDeDespesas({
    despesas: d.despesas,
    despesasFixas: [],
    parcelas: d.parcelas,
    veiculo: d.veiculo,
    orcamentos: {},
    mes: d.mes,
    mesReal: d.mesReal,
    hoje: d.hoje,
  }).totalKpi;
}

describe("parcelasCobradasComoLinhas", () => {
  it("débito direto com o dia de hoje: 1.ª parcela vira linha e o total já a conta uma vez", () => {
    const linhas = parcelasCobradasComoLinhas(nov);
    expect(linhas).toHaveLength(1);
    expect(linhas[0]).toMatchObject({
      descricao: "TV (1/3)",
      valor: 10000,
      data: "2026-11-18",
      foraDoTotal: true,
      somenteLeitura: true,
    });
    expect(totalDoMes(nov)).toBe(10000);
  });

  it("dia ainda por chegar: sem linha e sem valor no total", () => {
    const futuro = { ...nov, parcelas: [{ ...tv, diaVencimento: 25 }] };
    expect(parcelasCobradasComoLinhas(futuro)).toEqual([]);
    expect(totalDoMes(futuro)).toBe(0);
  });

  it("débito desligado: sem linha", () => {
    expect(parcelasCobradasComoLinhas({ ...nov, parcelas: [{ ...tv, autoDebit: false }] })).toEqual(
      [],
    );
  });

  it("mês pago com espelho gravado: não duplica a linha", () => {
    const espelho: DespesaCorrente = {
      id: "e1",
      descricao: "TV (1/3)",
      valor: 10000,
      data: "2026-11-18",
      categoria: "Compras",
      origem: "parc",
      parcelaId: "p1",
      parcelaMes: "2026-11",
    };
    const pago = {
      ...nov,
      despesas: [espelho],
      parcelas: [{ ...tv, pagoPorMes: { "2026-11": true as const } }],
    };
    expect(parcelasCobradasComoLinhas(pago)).toEqual([]);
    // Pago pela fatura: a parcela fica em «fatura», o espelho existe, continua uma só.
    const fatura = { ...pago, parcelas: [{ ...tv, pagoPorMes: { "2026-11": "fatura" as const } }] };
    expect(parcelasCobradasComoLinhas(fatura)).toEqual([]);
  });

  it("virada de ano: a 3.ª parcela cai em janeiro com a data certa", () => {
    const p = { ...tv, primeiroMes: "2026-11", diaVencimento: 31 } as Parcela;
    const jan: Parameters<typeof parcelasCobradasComoLinhas>[0] = {
      ...base,
      parcelas: [p],
      mes: "2027-01",
      mesReal: "2027-01",
      hoje: "2027-01-31",
    };
    const linhas = parcelasCobradasComoLinhas(jan);
    expect(linhas.map((l) => [l.descricao, l.data])).toEqual([["TV (3/3)", "2027-01-31"]]);
  });

  it("mês passado: débito direto sem espelho aparece como cobrada no mês certo; fora do intervalo não", () => {
    const passado = (mes: string) => ({ ...base, mes, mesReal: "2026-11", hoje: "2026-11-18" });
    // 2.ª parcela (dezembro não, outubro sim): primeiroMes recuado dá um mês já passado.
    const antiga = { ...tv, primeiroMes: "2026-09", diaVencimento: 10 } as Parcela;
    const linhas = parcelasCobradasComoLinhas({ ...passado("2026-10"), parcelas: [antiga] });
    expect(linhas.map((l) => [l.descricao, l.data])).toEqual([["TV (2/3)", "2026-10-10"]]);
    // Antes da 1.ª parcela e depois da última (3.ª em novembro): sem linha.
    expect(parcelasCobradasComoLinhas({ ...passado("2026-08"), parcelas: [antiga] })).toEqual([]);
    expect(parcelasCobradasComoLinhas({ ...passado("2026-12"), parcelas: [antiga] })).toEqual([]);
  });
});
