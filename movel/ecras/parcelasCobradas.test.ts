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
});
