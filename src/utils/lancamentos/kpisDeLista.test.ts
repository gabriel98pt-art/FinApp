import { describe, expect, test } from "vitest";
import {
  cfgExemplo,
  despesasExemplo,
  fixasExemplo,
  HOJE_EXEMPLO,
  MES_EXEMPLO,
  parcelasExemplo,
  receitasExemplo,
  veiculoExemplo,
} from "../../testes/contaExemplo";
import { semanasDoMes, indiceDaSemana } from "../datas-e-semanas/semanas";
import { doMes, total } from "./calculos";
import { despesaRegistradaMes } from "./resumoMensal";
import { kpisDeDespesas, kpisDeReceitas } from "./kpisDeLista";

describe("kpisDeReceitas", () => {
  test("os números do mês de julho (o ajuste de reconciliação não conta)", () => {
    const k = kpisDeReceitas(receitasExemplo, MES_EXEMPLO);
    expect(k.totalMes).toBe(245000);
    expect(k.totalPeriodo).toBe(245000);
    expect(k.mesAnterior).toBe("2026-06");
    expect(k.totalMesAnterior).toBe(230000);
    expect(k.variacao).toBe(7);
    // Os três meses anteriores a julho, só desde o primeiro com receita (maio): 2 meses.
    expect(k.media).toEqual({ media: 210000, meses: 2 });
    expect(k.maiorFonte).toEqual({ nome: "Salário", valor: 200000, pct: 82 });
    // A lista mostra tudo, também o ajuste.
    expect(k.doPeriodo).toHaveLength(3);
  });

  test("com a semana escolhida, só o período muda; os quadros ficam mensais", () => {
    const semanas = semanasDoMes(MES_EXEMPLO, 1);
    const semana = semanas[indiceDaSemana(semanas, HOJE_EXEMPLO)];
    const k = kpisDeReceitas(receitasExemplo, MES_EXEMPLO, semana);
    expect(semana).toEqual({ inicio: "2026-07-13", fim: "2026-07-19" });
    expect(k.totalPeriodo).toBe(0);
    expect(k.doPeriodo).toHaveLength(0);
    expect(k.totalMes).toBe(245000);
  });

  test("mês anterior sem receitas: sem variação", () => {
    const k = kpisDeReceitas(receitasExemplo, "2026-04");
    expect(k.totalMes).toBe(0);
    expect(k.variacao).toBeNull();
    expect(k.maiorFonte).toBeNull();
    expect(k.media).toBeNull();
  });
});

describe("kpisDeDespesas", () => {
  const base = {
    despesas: despesasExemplo,
    despesasFixas: fixasExemplo,
    parcelas: parcelasExemplo,
    veiculo: veiculoExemplo,
    orcamentos: cfgExemplo.orcamentos,
    mes: MES_EXEMPLO,
    mesReal: MES_EXEMPLO,
    hoje: HOJE_EXEMPLO,
  };

  test("o total do mês é o de `despesaRegistradaMes` (o do Início), sem pagamentos de fatura", () => {
    const k = kpisDeDespesas(base);
    expect(k.totalDoMes).toBe(
      despesaRegistradaMes(
        despesasExemplo,
        fixasExemplo,
        veiculoExemplo,
        MES_EXEMPLO,
        MES_EXEMPLO,
        HOJE_EXEMPLO,
        parcelasExemplo,
      ),
    );
    expect(k.totalKpi).toBe(k.totalDoMes);
    // A lista tem o pagamento da fatura (d7), mas ele não conta nos totais.
    expect(k.doPeriodo).toHaveLength(doMes(despesasExemplo, MES_EXEMPLO).length);
    expect(k.contamNosTotais.has("d7")).toBe(false);
    expect(k.totalLista).toBe(k.totalKpi);
    const correntes = k.doPeriodo.filter((x) => k.contamNosTotais.has(x.id));
    expect(total(correntes)).toBeLessThanOrEqual(k.totalLista);
  });

  test("mês anterior, variação, média e maior categoria", () => {
    const k = kpisDeDespesas(base);
    expect(k.mesAnterior).toBe("2026-06");
    expect(k.totalMesAnterior).toBe(
      despesaRegistradaMes(
        despesasExemplo,
        fixasExemplo,
        veiculoExemplo,
        "2026-06",
        MES_EXEMPLO,
        HOJE_EXEMPLO,
        parcelasExemplo,
      ),
    );
    expect(k.variacao).not.toBeNull();
    expect(k.media?.meses).toBe(3);
    expect(k.maiorCategoria?.categoria).toBe("Alimentação");
    // Alimentação já gastou 36000 de um teto de 30000.
    expect(k.tetoMaiorCategoria).toBe("estourou");
  });

  test("sem teto para a maior categoria, não há aviso", () => {
    const k = kpisDeDespesas({ ...base, orcamentos: {} });
    expect(k.tetoMaiorCategoria).toBeNull();
  });

  test("com a semana escolhida, o primeiro número passa a ser o da semana", () => {
    const semanas = semanasDoMes(MES_EXEMPLO, 1);
    const semana = semanas[indiceDaSemana(semanas, HOJE_EXEMPLO)];
    const k = kpisDeDespesas({ ...base, semana });
    // Semana de 13 a 19 de julho: só o jantar de dia 14.
    expect(k.totalKpi).toBe(8000);
    expect(k.totalLista).toBe(8000);
    expect(k.totalDoMes).not.toBe(k.totalKpi);
  });
});
